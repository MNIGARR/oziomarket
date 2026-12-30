"use client";

import { useEffect, useRef } from "react";

/**
 * Slaydın yeməyi video ilə: köz üstündə çevrilən kabab (fasiləsiz dövr) və daş sobada bişən pizza.
 * once: slayd hər açılanda əvvəldən başlayır, sonda isə bişmiş halda qalır. near: növbəsi çatır, video qabaqcadan yüklənir.
 */
export default function FoodVideo({ id, name, near, shown, play, once }: { id: string; name: string; near: boolean; shown: boolean; play: boolean; once?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = video.current;
    if (v && shown && once) v.currentTime = 0;
  }, [shown, once]);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      if (once) v.currentTime = 2.1; // hərəkətsiz də bişmiş görünsün
    } else if (shown && play) v.play().catch(() => {}); // qənaət rejimi buraxmasa, şəkil qalır
    else v.pause();
  }, [shown, play, once]);
  return <video ref={video} src={`/products/${id}.mp4`} poster={near ? `/products/${id}.webp` : undefined} aria-label={name} muted loop={!once} playsInline preload={near ? "auto" : "none"} width={1280} height={720} />;
}
