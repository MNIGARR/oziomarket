"use client";

import type { Map as LeafletMap, Marker } from "leaflet";
import { useEffect, useRef } from "react";
import { BAKU, pathOf, placeOn, pointOf, rideOf } from "@/lib/courier";
import type { Order, Point } from "@/lib/order";
import type { Venue } from "@/lib/venues";
import "leaflet/dist/leaflet.css";
import css from "./Maps.module.css";

type L = typeof import("leaflet");

/** Xəritə yalnız brauzerdə və yalnız lazım olanda yüklənir. setup təmizləmə funksiyası qaytarır. */
function useMap(setup: (L: L, map: LeafletMap) => () => void) {
  const box = useRef<HTMLDivElement>(null);
  const first = useRef(setup);
  useEffect(() => {
    let stop: (() => void) | undefined;
    let dead = false;
    import("leaflet").then((module) => {
      if (dead || !box.current) return;
      const L = ((module as { default?: L }).default ?? module) as L;
      const map = L.map(box.current, { zoomControl: false, scrollWheelZoom: false });
      map.attributionControl.setPrefix(false);
      L.control.zoom({ zoomInTitle: "Yaxınlaşdır", zoomOutTitle: "Uzaqlaşdır" }).addTo(map);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>' }).addTo(map);
      const clean = first.current(L, map);
      const watch = new ResizeObserver(() => map.invalidateSize());
      watch.observe(box.current);
      stop = () => { watch.disconnect(); clean(); map.remove(); };
    });
    return () => { dead = true; stop?.(); };
  }, []);
  return box;
}

const icon = (L: L, kind: string, html: string) => L.divIcon({ className: `${css.mark} ${css[kind]}`, html, iconSize: [44, 44] });
const svg = (name: string) => `<svg class="icon" aria-hidden="true"><use href="/icons.svg#${name}"/></svg>`;

/** Məkan, ünvan və yolda olan kuryer. to yoxdursa, ünvan təxmini nöqtədə görünür. */
export function CourierMap({ order, venue }: { order: Order; venue: Venue }) {
  const live = useRef(order);
  useEffect(() => { live.current = order; });

  const box = useMap((L, map) => {
    const from = pointOf(venue);
    const to = order.to ?? BAKU;
    // Telefonda barmaq səhifəni sürüşdürsün, xəritəni yox: böyütmək iki barmaqla və ya düymə ilədir
    if (L.Browser.mobile) map.dragging.disable();
    map.fitBounds(L.latLngBounds([from, to]), { padding: [48, 48], maxZoom: 16 });
    L.marker(from, { icon: icon(L, "venue", venue.logo ? `<img src="/brands/${venue.id}.webp" alt="">` : svg(venue.kind === "restoran" ? "fork" : "bag")), alt: venue.name, keyboard: false, interactive: false }).addTo(map);
    L.marker(to, { icon: icon(L, "home", svg("pin")), alt: "Ünvanınız", keyboard: false, interactive: false }).addTo(map);
    let courier: Marker | undefined;
    let place: ReturnType<typeof placeOn> | undefined;
    let dead = false;
    pathOf(from, to).then((path) => {
      if (dead) return;
      const road = L.polyline(path, { className: css.road, interactive: false }).addTo(map);
      map.fitBounds(road.getBounds(), { padding: [48, 48], maxZoom: 16 });
      place = placeOn(path);
      move();
    });
    const move = () => {
      const o = live.current;
      if (o.status !== "yolda" || !place) return;
      const at = place(rideOf(o, Date.now()));
      if (courier) courier.setLatLng(at);
      else courier = L.marker(at, { icon: icon(L, "courier", svg("moped")), alt: "Kuryer", keyboard: false, interactive: false, zIndexOffset: 1000 }).addTo(map);
    };
    const timer = setInterval(move, 100);
    return () => { dead = true; clearInterval(timer); };
  });
  return <div ref={box} className={css.map} role="region" aria-label="Sifarişin xəritəsi" />;
}

/** Ünvanı xəritədə göstərmək: toxunulan yerə nişan qoyulur, nişanı sürüşdürmək də olur */
export function PinMap({ value, onChange }: { value?: Point; onChange: (at: Point) => void }) {
  const change = useRef(onChange);
  useEffect(() => { change.current = onChange; });

  const box = useMap((L, map) => {
    map.scrollWheelZoom.enable();
    map.setView(value ?? BAKU, value ? 16 : 12);
    let pin: Marker | undefined;
    const put = (at: Point) => {
      if (pin) pin.setLatLng(at);
      else {
        pin = L.marker(at, { icon: icon(L, "home", svg("pin")), alt: "Ünvanınız", draggable: true }).addTo(map);
        pin.on("dragend", () => { const p = pin!.getLatLng().wrap(); change.current([p.lat, p.lng]); });
      }
    };
    if (value) put(value);
    map.on("click", (e) => { const p = e.latlng.wrap(); put([p.lat, p.lng]); change.current([p.lat, p.lng]); });
    return () => {};
  });
  return <div ref={box} className={`${css.map} ${css.small}`} role="region" aria-label="Ünvanın xəritədə yeri" />;
}
