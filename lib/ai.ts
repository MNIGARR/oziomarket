import OpenAI from "openai";
import { bedrock } from "openai/providers/bedrock";
import type { HelperEvent } from "./helper";

/*
 * Süni intellektin ortaq hissəsi: köməkçi (app/api/komekci) və açıqcanın məktubu (app/api/mektub). Yalnız serverdə import et.
 * Amazon Bedrock-dakı OpenAI modeli. Açar: AWS_BEARER_TOKEN_BEDROCK (Bedrock API key).
 * Adi ad (openai.…) "mantle" ünvanında, us. və global. ilə başlayan ad "runtime" ünvanında işləyir.
 */
export const MODEL = process.env.BEDROCK_MODEL || "openai.gpt-6.1-terra";
const REGION = process.env.AWS_REGION || "us-east-1";
const ENDPOINT = /^(us|global)\./.test(MODEL) ? "runtime" : "mantle";

/* Xərc nəzarətdən çıxmasın: bu server üçün 10 dəqiqədə ən çox 60 sorğu. Bir neçə server işləyəndə ortaq sayğac (məsələn, Redis) lazımdır. */
const WINDOW = 10 * 60_000, MOST = 60;
let asked: number[] = [];
function tooMany(now: number) {
  asked = asked.filter((t) => t > now - WINDOW);
  if (asked.length >= MOST) return true;
  asked.push(now);
  return false;
}

/** İstifadəçiyə görünən səbəb. Əsl xəta yalnız serverin jurnalındadır. */
function reasonOf(e: unknown) {
  if (e instanceof Error && /region.*is invalid/i.test(e.message)) return "Süni intellekt hələ qoşulmayıb: serverdə AWS_REGION yanlış yazılıb.";
  if (e instanceof OpenAI.AuthenticationError) return "Süni intellekt hələ qoşulmayıb: API açarı yanlışdır və ya vaxtı bitib.";
  if (e instanceof OpenAI.PermissionDeniedError) return "Süni intellekt hələ qoşulmayıb: açarın bu modelə icazəsi yoxdur.";
  if (e instanceof OpenAI.NotFoundError) return "Süni intellekt hələ qoşulmayıb: model bu regionda tapılmadı.";
  if (e instanceof OpenAI.RateLimitError) return "Süni intellekt hazırda çox məşğuldur. Bir dəqiqədən sonra yenidən cəhd edin.";
  if (e instanceof OpenAI.APIConnectionError) return "Süni intellektlə əlaqə alınmadı. İnterneti yoxlayıb yenidən cəhd edin.";
  return "Süni intellekt cavab verə bilmədi. Yenidən cəhd edin.";
}

/** Sorğunun JSON-u. Böyük və ya pozuqdursa null. */
export async function bodyOf(request: Request): Promise<unknown> {
  const text = await request.text();
  try {
    return text.length < 60_000 ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

type Send = (e: HelperEvent) => void;
/** work-ün göndərdikləri NDJSON axını kimi gedir (lib/helper.ts, HelperEvent). Brauzer sorğunu kəsəndə signal modeli də dayandırır. */
export function streamed(work: (client: OpenAI, send: Send, signal: AbortSignal) => Promise<void>): Response {
  if (!process.env.AWS_BEARER_TOKEN_BEDROCK) return Response.json({ error: "Süni intellekt hələ qoşulmayıb: serverdə AWS_BEARER_TOKEN_BEDROCK yazılmayıb." }, { status: 503 });
  if (tooMany(Date.now())) return Response.json({ error: "Süni intellekt hazırda çox məşğuldur. Bir az sonra yenidən cəhd edin." }, { status: 429 });
  const encoder = new TextEncoder();
  const stop = new AbortController();
  const stream = new ReadableStream<Uint8Array>({
    async start(out) {
      const send: Send = (e) => { if (!stop.signal.aborted) out.enqueue(encoder.encode(`${JSON.stringify(e)}\n`)); };
      try {
        // Region yanlış yazılıbsa, xəta elə burada çıxır
        const client = new OpenAI({ provider: bedrock({ region: REGION, endpoint: ENDPOINT }), timeout: 60_000, maxRetries: 1 });
        await work(client, send, stop.signal);
      } catch (e) {
        if (!stop.signal.aborted) {
          console.error("ai:", e instanceof OpenAI.APIError ? `${e.status} ${e.message}` : e);
          send({ type: "error", text: reasonOf(e) });
        }
      }
      if (!stop.signal.aborted) out.close();
    },
    cancel: () => stop.abort(),
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
