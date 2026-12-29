"use client";

import { useEffect, useRef, useState } from "react";
import type { ShopModel as Kind, ShopScene } from "@/lib/shopScene";

/** Slayddakı canlı 3D model. near: növbəsi çatır, səhnə qabaqcadan yüklənir. WebGL və ya şəbəkə yoxdursa, yerində şəkil qalır */
export default function ShopModel({ kind, name, near, on, paused }: { kind: Kind; name: string; near: boolean; on: boolean; paused: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const [wanted, setWanted] = useState(false);
  const [scene, setScene] = useState<ShopScene | null>(null);
  if (near && !wanted) setWanted(true);

  useEffect(() => {
    if (!wanted) return;
    let off = false, made: ShopScene | undefined;
    const canvas = document.createElement("canvas");
    canvas.style.opacity = "0";
    box.current!.append(canvas);
    import("@/lib/shopScene")
      .then((m) => m.createShopScene(canvas, kind, matchMedia("(prefers-reduced-motion: reduce)").matches))
      .then((s) => {
        if (off) return s.dispose();
        made = s;
        canvas.style.opacity = "";
        setScene(s);
      })
      .catch(() => canvas.remove());
    return () => { off = true; made?.dispose(); canvas.remove(); setScene(null); };
  }, [wanted, kind]);

  useEffect(() => { if (on) scene?.restart(); }, [scene, on]);
  useEffect(() => {
    scene?.play(on && !paused);
    return () => scene?.play(false);
  }, [scene, on, paused]);

  return (
    <div ref={box} role="img" aria-label={name}>
      <img src={`/products/${kind}.webp`} alt="" draggable={false} style={scene ? { opacity: 0 } : undefined} />
    </div>
  );
}
