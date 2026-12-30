"use client";

import { useEffect, useRef } from "react";

/** Manqalda bişən kabab: real foto və real alov çəkilişi bir videoda birləşdirilib, 6 saniyəlik fasiləsiz dövrdür. near: növbəsi çatır, video (2,4 MB) qabaqcadan yüklənir */
export default function KababFire({ name, near, on }: { name: string; near: boolean; on: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (on && !matchMedia("(prefers-reduced-motion: reduce)").matches) video.current?.play().catch(() => {}); // qənaət rejimi buraxmasa, şəkil qalır
    else video.current?.pause();
  }, [on]);
  return <video ref={video} src="/products/kabab.mp4" poster={near ? "/products/kabab.webp" : undefined} aria-label={name} muted loop playsInline preload={near ? "auto" : "none"} width={1200} height={800} />;
}
