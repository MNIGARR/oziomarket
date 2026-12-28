import type { Layer } from "@/lib/builder";

const sauces: Record<string, string> = {
  "sari-1": "#e7aa36", "baffalo-1": "#db5317", "cili-1": "#b22015",
  "pomidor-sousu-1": "#d93413", "ranc-1": "#fff2cf", "barbekyu-1": "#792913",
};

export function duration(layer: Layer) {
  if (!layer.src.startsWith("/qatlar/pizza/") || /^(nazik|klassik|qab|bagli|kruassan)-/.test(layer.key)) return 320;
  return sauces[layer.key] ? 1050 : 840;
}

type Brush = CanvasRenderingContext2D;

// Trace the sauce onto the exact rendered texture, then lift the stream away.
export function pour(ctx: Brush, t: number, layer: Layer & { particle?: HTMLImageElement }, draw: () => void) {
  const color = sauces[layer.key];
  const mask = new Path2D();
  ctx.save();
  ctx.translate(560, 378);
  ctx.scale(1, .5);
  if (color) {
    const end = Math.min(1, t / .88);
    let x = 0, y = 0;
    for (let i = 0; i <= 160 * end; i++) {
      const a = i * Math.PI / 24;
      x = 2.45 * i * Math.cos(a);
      y = 2.45 * i * Math.sin(a);
      const r = 68 + Math.max(0, t - .84) * 600;
      mask.moveTo(x + r, y);
      mask.arc(x, y, r, 0, 2 * Math.PI);
    }
    ctx.clip(mask);
    ctx.scale(1, 2);
    ctx.translate(-560, -378);
    draw();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 12, (1 - t) * 9);
    ctx.translate(560 + x, 378 + y / 2);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 0, 29, 12, 0, 0, 2 * Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(60, -650);
    ctx.quadraticCurveTo(-12, -200, 0, 0);
    ctx.strokeStyle = color;
    ctx.lineWidth = 19;
    ctx.stroke();
    ctx.translate(-4, 0);
    ctx.strokeStyle = "#ffffff60";
    ctx.lineWidth = 4;
    ctx.stroke();
  } else {
    // Stagger the impact points over the elliptical dough using the golden angle.
    for (let i = 0; i < 48; i++) {
      const u = (t - (i % 13) * .041) / .36;
      if (u <= 0) continue;
      const radius = Math.sqrt((i + .5) / 48) * 410;
      const x = radius * Math.cos(i * 2.4), y = radius * Math.sin(i * 2.4);
      if (u >= 1) {
        const r = Math.min(145, (u - 1) * 490);
        mask.moveTo(x + r, y);
        mask.arc(x, y, r, 0, 2 * Math.PI);
      } else {
        ctx.save();
        ctx.translate(x + (1 - u) * Math.sin(i) * 90, y - 1150 * (1 - u * u));
        ctx.scale(1, 2);
        ctx.rotate(i + u * 4);
        ctx.fillStyle = "#fff0ab";
        if (layer.particle) ctx.drawImage(layer.particle, -27, -27, 54, 54);
        else ctx.fillRect(-13, -4, 26, 8);
        ctx.restore();
      }
    }
    ctx.clip(mask);
    ctx.scale(1, 2);
    ctx.translate(-560, -378);
    draw();
  }
  ctx.restore();
}
