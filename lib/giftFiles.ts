import { randomBytes } from "node:crypto";
import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Delivery, Gift, GiftState } from "./gifts";

/**
 * Yalnız serverdə. Hədiyyə başqa telefonda açılmalıdır, ona görə brauzerdə yox, burada saxlanır: hər hədiyyə bir fayldır.
 * Verilənlər bazası qoşulanda yalnız bu fayl dəyişir. Diski qalıcı olmayan hostinqdə (məsələn, Vercel) fayllar itir, orada baza mütləqdir.
 *   {id}.json    hədiyyə
 *   {id}.acildi  məktub açılıb
 *   {id}.alindi  hədiyyə götürülüb, içində çatdırılma məlumatı
 */
const DIR = process.env.GIFT_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), ".data", "hediyyeler");
const file = (id: string, kind: "json" | "acildi" | "alindi") => path.join(/* turbopackIgnore: true */ DIR, `${id}.${kind}`);

/** 96 bitlik təsadüfi ad: linki bilməyən hədiyyəni tapa bilməz */
export const goodId = (id: string) => /^[\w-]{16}$/.test(id);
const has = (id: string, kind: "json" | "acildi" | "alindi") => access(file(id, kind)).then(() => true, () => false);

/** Fayl artıq varsa, false: iki nəfər eyni anda basanda da yalnız biri keçir */
async function once(id: string, kind: "acildi" | "alindi", text: string) {
  try {
    await writeFile(file(id, kind), text, { flag: "wx" });
    return true;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EEXIST") return false;
    throw e;
  }
}

export async function saveGift(gift: Omit<Gift, "id" | "at">): Promise<Gift> {
  const made: Gift = { ...gift, id: randomBytes(12).toString("base64url"), at: Date.now() };
  await mkdir(DIR, { recursive: true });
  await writeFile(file(made.id, "json"), JSON.stringify(made), { flag: "wx" });
  return made;
}

export async function readGift(id: string): Promise<Gift | null> {
  if (!goodId(id)) return null;
  try {
    return JSON.parse(await readFile(file(id, "json"), "utf8"));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

export async function stateOf(id: string): Promise<GiftState | null> {
  if (!goodId(id) || !(await has(id, "json"))) return null;
  const [opened, taken] = await Promise.all([has(id, "acildi"), has(id, "alindi")]);
  return { id, opened: opened || taken, taken };
}
export const openGift = (id: string) => once(id, "acildi", String(Date.now()));
export const takeGift = (id: string, to: Delivery | null) => once(id, "alindi", JSON.stringify({ at: Date.now(), to }));
