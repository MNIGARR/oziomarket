import { MODEL, bodyOf, streamed } from "@/lib/ai";
import { COMPARE_FORMAT, COMPARE_RULES, compareAskFrom, comparePrompt, verdictFrom } from "@/lib/compareServer";

/** {ids, wish} → süni intellektin rəyi (lib/helper.ts, HelperEvent) */
export async function POST(request: Request) {
  const ask = compareAskFrom(await bodyOf(request));
  if (!ask) return Response.json({ error: "yanlis" }, { status: 400 });
  return streamed(async (client, send, signal) => {
    const reply = await client.responses.create(
      { model: MODEL, max_output_tokens: 6_000, reasoning: { effort: "low" }, instructions: COMPARE_RULES, input: comparePrompt(ask), text: { format: COMPARE_FORMAT }, store: false },
      { signal },
    );
    if (reply.status !== "completed") throw new Error(`model: ${reply.status} ${reply.incomplete_details?.reason ?? reply.error?.message}`);
    let answer: unknown = null;
    try {
      answer = JSON.parse(reply.output_text);
    } catch {
      // Model imtina edib: aşağıda ümumi səbəb göstərilir
    }
    const verdict = verdictFrom(answer, ask.items);
    send(verdict ? { type: "verdict", verdict } : { type: "error", text: "Rəy yarımçıq qaldı. Yenidən cəhd edin." });
  });
}
