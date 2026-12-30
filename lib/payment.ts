import { DEMO } from "./heroes";

/**
 * Onlayn ödəniş hələ banka qoşulmayıb: /odenis/kart nümunə səhifəsidir, pul çıxılmır.
 * Real qoşulmada server məbləği özü hesablayır, bankdan ödəniş keçidi alır və müştəri ora yönəlir (payUrl əvəzinə).
 * Kart forması (components/CardForm.tsx) yalnız test kartlarını qəbul edir. Real kart məlumatı heç vaxt bu saytda
 * soruşulmamalı və saxlanmamalıdır: bank qoşulanda formanı bankın öz səhifəsi və ya xanaları əvəz edir.
 */
export const ONLINE = "Onlayn kartla";
/** pickup: gəl-al sifarişi məkanda ödənilir */
export const doorPays = (pickup: boolean) => (pickup ? ["Məkanda nağd", "Məkanda kartla"] : ["Qapıda nağd", "Qapıda kartla"]);
/** Nümunə rejimi söndürüləndə, bank qoşulana qədər onlayn ödəniş təklif olunmur */
export const pays = (pickup: boolean) => (DEMO ? [...doorPays(pickup), ONLINE] : doorPays(pickup));

export const payUrl = (no: string) => `/odenis/kart?no=${no}`;
/** Sifariş qəbul olunandan sonra açılan səhifə: siyahıda yeni sifariş birincidir */
export const doneUrl = (no: string) => `/sifarisler?yeni=${no}`;

/* Kart forması ------------------------------------------------------------- */

export type Card = { number: string; expiry: string; cvv: string; name: string };

export const testCards: Record<"ok" | "declined", Card> = {
  ok: { number: "4242 4242 4242 4242", expiry: "12/34", cvv: "123", name: "TEST KART" },
  declined: { number: "4000 0000 0000 0002", expiry: "12/34", cvv: "123", name: "TEST KART" },
};
/** Bankın rədd etdiyi kart */
export const declined = (card: Card) => card.number === testCards.declined.number;

const digits = (value: string, max: number) => value.replace(/\D/g, "").slice(0, max);
/** "42424242" → "4242 4242" */
export const numberText = (value: string) => digits(value, 16).replace(/(\d{4})(?=\d)/g, "$1 ");
/** "1234" → "12/34" */
export const expiryText = (value: string) => digits(value, 4).replace(/^(\d\d)(?=\d)/, "$1/");
export const cvvText = (value: string) => digits(value, 3);

/** Səhv xanalar və izahı. Hamısı düzdürsə, boşdur. */
export function cardProblems(card: Card, now: number): Partial<Card> {
  const bad: Partial<Card> = {};
  if (card.number.length < 19) bad.number = "Kartın 16 rəqəmli nömrəsini yazın.";
  else if (!Object.values(testCards).some((t) => t.number === card.number)) bad.number = "Hazırda yalnız test kartı keçir. Real kartınızı yazmayın.";
  const [month, year] = card.expiry.split("/").map(Number);
  if (card.expiry.length < 5 || month < 1 || month > 12) bad.expiry = "Ay və ili belə yazın: 08/29.";
  // Kart göstərilən ayın sonuna qədər keçərlidir
  else if (Date.UTC(2000 + year, month) <= now) bad.expiry = "Kartın vaxtı bitib.";
  if (card.cvv.length < 3) bad.cvv = "3 rəqəmi yazın.";
  if (card.name.trim().length < 3) bad.name = "Kartın üzərindəki adı yazın.";
  return bad;
}
