"use client";

import { useEffect, useRef, useState } from "react";
import type { Item } from "@/lib/catalog";
import type { TableFood } from "@/lib/tableFood";
import type { ArStep, TableScene } from "@/lib/tableScene";
import css from "./TableView.module.css";
import ui from "./ui.module.css";

/** xr: Android, WebXR. ios: Quick Look. qr: kompüter, telefona keçid. yox: kamerada göstərə bilməyən telefon */
type Way = "xr" | "ios" | "qr" | "yox";

async function wayOf(): Promise<Way> {
  if (await navigator.xr?.isSessionSupported("immersive-ar").catch(() => false)) return "xr";
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  // iPhone-dakı digər brauzerlər Quick Look-u açır, amma bunu relList-də bildirmir
  if (apple && (document.createElement("a").relList.supports("ar") || /CriOS|EdgiOS|FxiOS|GSA/.test(navigator.userAgent))) return "ios";
  return matchMedia("(hover: none) and (pointer: coarse)").matches ? "yox" : "qr";
}

const hints: Record<ArStep, string> = {
  axtar: "Kameranı masaya tutun və telefonu yavaş-yavaş gəzdirin",
  qoy: "Boşqabı buraya qoymaq üçün ekrana toxunun",
  hazir: "Fırlatmaq üçün barmağınızı yana sürüşdürün",
};

/** Yemək 3D-də və telefonun kamerasında müştərinin öz masasında. three.js və modellər yalnız bu görünüş açılanda yüklənir. */
export default function TableView({ item, chosen, food }: { item: Item; chosen: string[]; food: TableFood }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const hud = useRef<HTMLDivElement>(null);
  const quick = useRef<HTMLAnchorElement>(null);
  const table = useRef<TableScene>(null);
  const [size, setSize] = useState<TableScene["size"]>();
  const [way, setWay] = useState<Way>();
  const [qr, setQr] = useState("");
  const [file, setFile] = useState("");
  const [step, setStep] = useState<ArStep>();
  const [error, setError] = useState("");

  useEffect(() => {
    let dead = false;
    let url = "";
    const failed = (text: string) => (e: unknown) => {
      console.error(e);
      if (!dead) setError(text);
    };
    const found = wayOf().then(async (w) => {
      if (w === "qr") {
        const { renderSVG } = await import("uqr");
        const link = `${location.origin}/masa/${item.id}?${new URLSearchParams({ sec: chosen.join(",") })}`;
        if (!dead) setQr(`data:image/svg+xml,${encodeURIComponent(renderSVG(link, { border: 2 }))}`);
      }
      if (!dead) setWay(w);
      return w;
    });
    import("@/lib/tableScene")
      .then((m) => m.createTable(canvas.current!, food))
      .then(async (made) => {
        if (dead) return made.dispose();
        table.current = made;
        setSize(made.size);
        if ((await found) !== "ios" || dead) return;
        // Quick Look yalnız toxunuşun içində açılır, ona görə fayl əvvəlcədən hazırlanır
        const blob = await made.usdz();
        if (!dead) setFile((url = URL.createObjectURL(blob)));
      })
      .catch(failed("3D görünüş açılmadı. Səhifəni yeniləyib yenidən yoxlayın."));
    return () => {
      dead = true;
      table.current?.dispose();
      table.current = null;
      if (url) URL.revokeObjectURL(url);
    };
    // Pəncərə açıq olanda seçim dəyişmir
  }, []);

  const open = () => {
    setError("");
    if (way === "ios") return quick.current!.click();
    table.current!.startAr(hud.current!, setStep, () => setStep(undefined)).catch((e) => {
      console.error(e);
      setStep(undefined);
      setError("Kamera açılmadı. Brauzerə kamera icazəsi verib yenidən yoxlayın.");
    });
  };
  const ready = size && (way === "xr" || (way === "ios" && file));

  return (
    <div className={css.view}>
      <div className={css.stage}>
        <canvas ref={canvas} role="img" aria-label={`${item.name}, 3D görünüş`} data-ready={!!size || undefined} />
        {!size && !error && <p role="status">3D model yüklənir…</p>}
        {size && <small>Fırlatmaq üçün sürüşdürün</small>}
      </div>
      <div className={css.info}>
        <div>
          <h2>{item.name}</h2>
          {size && <p>Təxmini ölçüsü: eni {size.wide} sm, hündürlüyü {size.high} sm</p>}
          {way === "yox" && <p>Bu telefon və ya brauzer yeməyi kamerada göstərə bilmir. Onu burada hər tərəfdən fırladıb baxa bilərsiniz.</p>}
          {way === "qr" && <p><b>Öz masanızda görmək üçün</b> kodu telefonun kamerası ilə oxudun.</p>}
          {error && <p className={ui.error} role="alert">{error}</p>}
        </div>
        {way === "qr" && qr && <img src={qr} alt="Yeməyi telefonda açan QR kod" width={132} height={132} />}
        {(way === "xr" || way === "ios") && <button type="button" className={ui.btn} disabled={!ready} onClick={open}>{ready || error ? "Kameranı aç" : "Hazırlanır…"}</button>}
      </div>
      {/* allowsContentScaling=0: yemək real ölçüdə qalır, barmaqla böyüdülmür. Safari üçün keçidin içində şəkil olmalıdır. */}
      {file && <a ref={quick} className={css.quick} rel="ar" href={`${file}#allowsContentScaling=0`} download="yemek.usdz" tabIndex={-1} aria-hidden="true"><img alt="" /></a>}
      <div ref={hud} className={css.hud}>
        {step && (
          <>
            <p role="status">{hints[step]}</p>
            <Tap className={ui.ghost} onTap={() => table.current?.stopAr()}>Bağla</Tap>
            {step === "hazir" && <Tap className={ui.btn} onTap={() => table.current?.move()}>Yerini dəyiş</Tap>}
          </>
        )}
      </div>
    </div>
  );
}

/** Kameranın üstündəki düymə: ona toxunmaq boşqabı masaya qoymur */
function Tap({ className, onTap, children }: { className: string; onTap: () => void; children: string }) {
  const el = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const stop = (e: Event) => e.preventDefault();
    const b = el.current!;
    b.addEventListener("beforexrselect", stop);
    return () => b.removeEventListener("beforexrselect", stop);
  }, []);
  return <button ref={el} type="button" className={className} onClick={onTap}>{children}</button>;
}
