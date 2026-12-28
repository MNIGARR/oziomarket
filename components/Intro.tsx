"use client";

import { useEffect, useRef } from "react";
import { playIntro } from "@/lib/introScene";

/** Sayt açılanda loqo motor kimi gəlib-gedir və səhifəni tüstü ilə açır. Klik və ya istənilən düymə onu keçir. */
export default function Intro() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const root = document.documentElement.dataset;
    if (!canvas || !root.intro) return;

    let fade: Animation | undefined;
    const close = () => {
      stop();
      drop();
      delete root.intro;
      canvas.width = canvas.height = 0; // yaddaşı boşaldır
    };
    const skip = () => {
      if (fade) return;
      root.intro = "open";
      fade = canvas.animate({ opacity: [1, 0] }, { duration: 220, fill: "forwards" });
      fade.onfinish = close;
    };
    const drop = () => {
      removeEventListener("pointerdown", skip);
      removeEventListener("keydown", skip);
    };

    const stop = playIntro(canvas, {
      onStart: () => {
        root.intro = "run";
        try {
          sessionStorage.setItem("giris", "1");
        } catch {
          // yaddaş bağlıdır: giriş növbəti açılışda yenə görünəcək
        }
      },
      onOpen: () => (root.intro = "open"),
      onEnd: close,
    });
    addEventListener("pointerdown", skip);
    addEventListener("keydown", skip);
    return () => {
      stop();
      drop();
      fade?.cancel();
    };
  }, []);

  return <canvas ref={ref} className="intro" aria-hidden="true" />;
}
