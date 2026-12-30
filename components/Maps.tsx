"use client";

import type { Map as LeafletMap, Marker } from "leaflet";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BAKU, areaBetween, branchesOf, kmBetween, rideOf, stopsOf, trackOf } from "@/lib/courier";
import type { MapScene } from "@/lib/mapScene";
import type { Order, Point } from "@/lib/order";
import type { Venue } from "@/lib/venues";
import "leaflet/dist/leaflet.css";
import Icon from "./Icon";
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

export const away = (km: number) => (km < 1 ? `${Math.max(50, Math.round(km * 20) * 50)} m` : `${km.toFixed(1).replace(".", ",")} km`);

/**
 * Sifarişin izometrik xəritəsi: məkanlar, ünvan və yolda olan Ozio motosikleti. to yoxdursa, ünvan təxmini nöqtədə görünür.
 * Bir neçə məkandan sifarişdə kuryer hamısına girir.
 */
export function CourierMap({ order, now, children }: { order: Order; now: number; children: ReactNode }) {
  const stops = stopsOf(order);
  const canvas = useRef<HTMLCanvasElement>(null);
  const home = useRef<HTMLSpanElement>(null);
  const shops = useRef<(HTMLSpanElement | null)[]>([]);
  const scene = useRef<MapScene>(null);
  const live = useRef(order);
  useEffect(() => { live.current = order; });
  /** Yolun uzunluğu, km. Küçələrlə yol tapılmayıbsa, 0 */
  const [km, setKm] = useState(0);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState({ more: true, less: false });

  const key = [...stops.map((s) => s.at), order.to ?? BAKU].join(";");
  useEffect(() => {
    let dead = false;
    const points = key.split(";").map((p) => p.split(",").map(Number) as Point);
    Promise.all([areaBetween(points.slice(0, -1), points.at(-1)!), import("@/lib/mapScene")])
      .then(([got, { createMapScene }]) => {
        if (dead) return;
        if (!got) return setFailed(true);
        setKm(got.found ? trackOf(got.area.path).length / 1000 : 0);
        scene.current = createMapScene(canvas.current!, {
          area: got.area,
          marks: { home: home.current!, venues: shops.current.filter((el) => el !== null) },
          ride: () => rideOf(live.current, Date.now()),
          onZoom: (more, less) => setZoom((z) => (z.more === more && z.less === less ? z : { more, less })),
          calm: matchMedia("(prefers-reduced-motion: reduce)").matches,
        });
      })
      .catch((e) => {
        console.error(e);
        if (!dead) setFailed(true);
      });
    return () => {
      dead = true;
      scene.current?.dispose();
      scene.current = null;
    };
  }, [key]);

  return (
    <div className={css.scene} role="region" aria-label="Sifarişin xəritəsi">
      <canvas ref={canvas} aria-hidden="true" />
      {stops.map(({ venues: [v, ...others] }, i) => (
        <span key={v.id} ref={(el) => { shops.current[i] = el; }} className={css.shop}><b>{v.logo ? <img src={`/brands/${v.id}.webp`} alt="" /> : <Icon name={v.kind === "restoran" ? "fork" : "bag"} />}{[v, ...others].map((x) => x.name).join(", ")}</b></span>
      ))}
      <span ref={home} className={css.goal}><Icon name="pin" /></span>
      <div className={css.head}>{children}</div>
      {failed && <p className={css.failed}>Xəritə açılmadı. Səhifəni yeniləyin.</p>}
      {km > 0 && <p className={css.chip}><Icon name="moped" />{order.status === "yolda" ? `Ünvana ${away(km * (1 - rideOf(order, now)))} qalıb` : `Yolun uzunluğu ${away(km)}`}</p>}
      {!failed && (
        <div className={css.zoom}>
          <button type="button" aria-label="Yaxınlaşdır" disabled={!zoom.more} onClick={() => scene.current?.zoom(1)}>+</button>
          <button type="button" aria-label="Uzaqlaşdır" disabled={!zoom.less} onClick={() => scene.current?.zoom(-1)}>−</button>
        </div>
      )}
      <a className={css.osm} href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
    </div>
  );
}

const samePoint = (a: Point, b?: Point) => !!b && a[0] === b[0] && a[1] === b[1];

/**
 * Gəl-al filialları. onPick varsa, bütün filiallar görünür və nişana toxunanda seçilir, yoxdursa, yalnız seçilmişlər.
 * Məkanlar və ünvan yalnız ilk açılışda oxunur: dəyişəndə komponentə başqa key verin.
 */
export function PickupMap({ venues, chosen, home, onPick }: { venues: Venue[]; chosen: Record<string, Point>; home?: Point; onPick?: (venue: string, at: Point) => void }) {
  const pick = useRef(onPick);
  useEffect(() => { pick.current = onPick; });
  const pins = useRef<{ id: string; at: Point; pin: Marker }[]>([]);
  const mark = (now: Record<string, Point>) => pins.current.forEach(({ id, at, pin }) => {
    const on = samePoint(at, now[id]);
    pin.getElement()?.toggleAttribute("data-on", on);
    pin.setZIndexOffset(on ? 1000 : 0);
  });
  useEffect(() => mark(chosen), [chosen]);

  const box = useMap((L, map) => {
    const points = Object.values(chosen);
    map.fitBounds(L.latLngBounds(home ? [...points, home] : points), { paddingTopLeft: [56, onPick ? 48 : 100], paddingBottomRight: [56, 48], maxZoom: 15 });
    if (home) L.marker(home, { icon: L.divIcon({ className: css.mark, html: '<svg class="icon" aria-hidden="true"><use href="/icons.svg#home"/></svg>', iconSize: [40, 40] }), alt: "Ünvanınız", interactive: false, keyboard: false }).addTo(map);
    pins.current = venues.flatMap((v) => (onPick ? branchesOf(v) : [chosen[v.id]]).map((at, i) => {
      const face = document.createElement("span");
      face.innerHTML = v.logo ? `<img src="/brands/${v.id}.webp" alt="">` : `<svg class="icon" aria-hidden="true"><use href="/icons.svg#${v.kind === "restoran" ? "fork" : "bag"}"/></svg>`;
      const name = `${v.name}, filial ${i + 1}${home ? `, ${away(kmBetween(home, at))}` : ""}`;
      const pin = L.marker(at, { icon: L.divIcon({ className: css.branch, html: face, iconSize: [34, 34] }), title: name, interactive: !!onPick, keyboard: !!onPick }).addTo(map);
      pin.getElement()?.setAttribute("aria-label", name);
      // Leaflet klaviaturada Enter-i klikə çevirmir
      if (onPick) pin.on("click", () => pick.current?.(v.id, at)).on("keypress", (e) => { if (e.originalEvent.key === "Enter") { e.originalEvent.preventDefault(); pick.current?.(v.id, at); } });
      return { id: v.id, at, pin };
    }));
    mark(chosen);
    return () => { pins.current = []; };
  });
  return <div ref={box} className={onPick ? `${css.map} ${css.tall}` : css.map} role="region" aria-label="Götürmə yeri xəritədə" />;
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
        pin = L.marker(at, { icon: L.divIcon({ className: css.mark, html: '<svg class="icon" aria-hidden="true"><use href="/icons.svg#pin"/></svg>', iconSize: [44, 44] }), alt: "Ünvanınız", draggable: true }).addTo(map);
        pin.on("dragend", () => { const p = pin!.getLatLng().wrap(); change.current([p.lat, p.lng]); });
      }
    };
    if (value) put(value);
    map.on("click", (e) => { const p = e.latlng.wrap(); put([p.lat, p.lng]); change.current([p.lat, p.lng]); });
    return () => {};
  });
  return <div ref={box} className={css.map} role="region" aria-label="Ünvanın xəritədə yeri" />;
}
