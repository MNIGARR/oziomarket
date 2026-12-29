import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

/** Qovluqdakı şəkillər, əvvəlindəki nömrəyə görə düzülmüş */
export const filesOf = (dir) =>
  fs.readdirSync(dir).filter((f) => /\.(jpe?g|png|webp|avif|gif)$/i.test(f)).map((f) => ({ name: f, no: parseInt(f), path: path.join(dir, f) }))
    .sort((a, b) => (a.no || 0) - (b.no || 0) || a.name.localeCompare(b.name));

const esc = (s) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);

/** Bütün şəkilləri adları ilə bir cədvəldə göstərir */
export async function sheet(list, out, { w = 220, h = 150, cols = 8 } = {}) {
  const rowH = h + 24;
  const parts = await Promise.all(list.map(async ({ name, path: file }, i) => {
    const left = (i % cols) * (w + 8), top = Math.floor(i / cols) * rowH;
    const label = `<svg width="${w}" height="22"><text x="2" y="15" font-size="12" font-family="Arial">${esc(name.slice(0, Math.floor(w / 6.5)))}</text></svg>`;
    return [
      { input: await sharp(file).resize(w, h, { fit: "contain", background: "#ccc" }).png().toBuffer(), left, top },
      { input: Buffer.from(label), left, top: top + h },
    ];
  }));
  await sharp({ create: { width: cols * (w + 8), height: Math.ceil(list.length / cols) * rowH, channels: 3, background: "#fff" } })
    .composite(parts.flat()).png().toFile(out);
}
