import { MODEL, bodyOf, streamed } from "@/lib/ai";
import { LETTER_RULES, letterFrom, letterPrompt } from "@/lib/letter";

/** LetterAsk → məktubun mətni, NDJSON axını ilə. Məktub serverdə saxlanmır. */
export async function POST(request: Request) {
  const ask = letterFrom(await bodyOf(request));
  if (!ask) return Response.json({ error: "yanlis" }, { status: 400 });
  return streamed(async (client, send, signal) => {
    const events = await client.responses.create(
      { model: MODEL, stream: true, max_output_tokens: 4_000, reasoning: { effort: "low" }, instructions: LETTER_RULES, input: letterPrompt(ask), store: false },
      { signal },
    );
    let done = false;
    for await (const e of events) {
      if (e.type === "response.output_text.delta") send({ type: "text", text: e.delta });
      else if (e.type === "response.completed") done = true;
      else if (e.type === "error") throw new Error(`axın: ${e.code} ${e.message}`);
      else if (e.type === "response.failed") throw new Error(`model: ${e.response.error?.code} ${e.response.error?.message}`);
    }
    if (!done) send({ type: "error", text: "Məktub yarımçıq qaldı. Yenidən cəhd edin." });
  });
}
