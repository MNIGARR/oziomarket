import { DEMO } from "./heroes";

/**
 * Onlayn ödəniş hələ banka qoşulmayıb: /odenis/kart nümunə səhifəsidir, pul çıxılmır.
 * Real qoşulmada server məbləği özü hesablayır, bankdan ödəniş keçidi alır və müştəri ora yönəlir (payUrl əvəzinə).
 * Kart məlumatı heç vaxt bu saytda soruşulmamalı və saxlanmamalıdır.
 */
export const ONLINE = "Onlayn kartla";
export const doorPays = ["Qapıda nağd", "Qapıda kartla"];
/** Nümunə rejimi söndürüləndə, bank qoşulana qədər onlayn ödəniş təklif olunmur */
export const pays = DEMO ? [...doorPays, ONLINE] : doorPays;

export const payUrl = (nos: string[]) => `/odenis/kart?no=${nos.join(",")}`;
/** Sifariş qəbul olunandan sonra açılan səhifə */
export const doneUrl = (nos: string[]) => (nos.length > 1 ? `/sifarisler?yeni=${nos.join(",")}` : `/sifaris/${nos[0]}`);
