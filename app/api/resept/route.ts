import { MODEL, bodyOf, streamed } from "@/lib/ai";
import { CHEF_FORMAT, CHEF_RULES, chefAskFrom, chefPrompt, chefRecipeFrom } from "@/lib/chef";

/** {food, past} → hazır resept (lib/helper.ts, HelperEvent). Bedrock sxemli cavabı axınla vermir, ona görə resept bütöv gəlir. */
export async function POST(request: Request) {
  const ask = chefAskFrom(await bodyOf(request));
  if (!ask) return Response.json({ error: "yanlis" }, { status: 400 });
  return streamed(async (client, send, signal) => {
    const reply = await client.responses.create(
      { model: MODEL, max_output_tokens: 8_000, reasoning: { effort: "low" }, instructions: CHEF_RULES, input: chefPrompt(ask), text: { format: CHEF_FORMAT }, store: false },
      { signal },
    );
    if (reply.status !== "completed") throw new Error(`model: ${reply.status} ${reply.incomplete_details?.reason ?? reply.error?.message}`);
    let answer: unknown = null;
    try {
      answer = JSON.parse(reply.output_text);
    } catch {
      // Model imtina edib: aşağıda ümumi səbəb göstərilir
    }
    const recipe = chefRecipeFrom(answer);
    send(typeof recipe === "string" ? { type: "error", text: recipe } : { type: "recipe", recipe });
  });
}
