"use client";

import type { Map as LeafletMap, Marker } from "leaflet";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BAKU, areaBetween, pointOf, rideOf, trackOf } from "@/lib/courier";
import type { MapScene } from "@/lib/mapScene";
import { venuesOf, type Order, type Point } from "@/lib/order";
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

const away = (km: number) => (km < 1 ? `${Math.max(50, Math.round(km * 20) * 50)} m` : `${km.toFixed(1).replace(".", ",")} km`);

/**
 * Sifarişin izometrik xəritəsi: məkan, ünvan və yolda olan Ozio motosikleti. to yoxdursa, ünvan təxmini nöqtədə görünür.
 * Bir neçə məkandan sifarişdə yol birinci məkandan çəkilir, nişanda qalanlarının sayı yazılır.
 */
export function CourierMap({ order, now, children }: { order: Order; now: number; children: ReactNode }) {
  const [venue, ...others] = venuesOf(order);
  const canvas = useRef<HTMLCanvasElement>(null);
  const home = useRef<HTMLSpanElement>(null);
  const shop = useRef<HTMLSpanElement>(null);
  const scene = useRef<MapScene>(null);
  const live = useRef(order);
  useEffect(() => { live.current = order; });
  /** Yolun uzunluğu, km. Küçələrlə yol tapılmayıbsa, 0 */
  const [km, setKm] = useState(0);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState({ more: true, less: false });

  const from = pointOf(venue), to = order.to ?? BAKU;
  const key = [...from, ...to].join();
  useEffect(() => {
    let dead = false;
    const [a, b, c, d] = key.split(",").map(Number);
    Promise.all([areaBetween([a, b], [c, d]), import("@/lib/mapScene")])
      .then(([got, { createMapScene }]) => {
        if (dead) return;
        if (!got) return setFailed(true);
        setKm(got.found ? trackOf(got.area.path).length / 1000 : 0);
        scene.current = createMapScene(canvas.current!, {
          area: got.area,
          marks: { home: home.current!, venue: shop.current! },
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
      <span ref={shop} className={css.shop}><b>{venue.logo ? <img src={`/brands/${venue.id}.webp`} alt="" /> : <Icon name={venue.kind === "restoran" ? "fork" : "bag"} />}{venue.name}{others.length > 0 && ` +${others.length}`}</b></span>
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
