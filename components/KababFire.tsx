"use client";

import { useEffect, useRef } from "react";

/** Manqalda bişən kabab: real foto və real alov çəkilişi bir videoda birləşdirilib, 6 saniyəlik fasiləsiz dövrdür */
export default function KababFire({ name, on }: { name: string; on: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (on && !matchMedia("(prefers-reduced-motion: reduce)").matches) video.current?.play().catch(() => {}); // qənaət rejimi buraxmasa, şəkil qalır
    else video.current?.pause();
  }, [on]);
  return <video ref={video} src="/products/kabab.mp4" poster="/products/kabab.webp" aria-label={name} muted loop playsInline preload="auto" width={1200} height={800} />;
}
