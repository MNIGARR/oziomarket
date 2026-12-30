import type { ResponseInputItem } from "openai/resources/responses/responses";
import { MODEL, bodyOf, streamed } from "@/lib/ai";
import { runTool } from "@/lib/helperServer";
import { SMART_RULES, SMART_TOOLS, queryFrom, smartFrom, smartPrompt } from "@/lib/smart";

/** Ən çox neçə dəfə modelə müraciət olunur. Sonuncuda yalnız "netice" qalır. */
const STEPS = 4;

/** {query} → uyğun məhsullar (lib/helper.ts, HelperEvent) */
export async function POST(request: Request) {
  const query = queryFrom(await bodyOf(request));
  if (!query) return Response.json({ error: "yanlis" }, { status: 400 });
  const now = Date.now();
  return streamed(async (client, send, signal) => {
    const input: ResponseInputItem[] = [{ role: "user", content: smartPrompt(query, now) }];
    for (let step = 1; step <= STEPS; step++) {
      const reply = await client.responses.create(
        {
          model: MODEL,
          max_output_tokens: 8_000,
          reasoning: { effort: "low" },
          instructions: SMART_RULES,
          tools: SMART_TOOLS,
          tool_choice: step < STEPS ? "auto" : { type: "function", name: "netice" },
          input,
          store: false,
          include: ["reasoning.encrypted_content"],
        },
        { signal },
      );
      if (reply.status !== "completed") throw new Error(`model: ${reply.status} ${reply.incomplete_details?.reason ?? reply.error?.message}`);
      const calls = reply.output.filter((o) => o.type === "function_call");
      // Model bəzən aləti çağırmayıb birbaşa yazır
      if (!calls.length) return send({ type: "found", text: reply.output_text.trim().slice(0, 400) || "Uyğun məhsul tapılmadı. Başqa sözlərlə yazın.", items: [] });
      input.push(...(reply.output as ResponseInputItem[]));
      for (const call of calls) {
        let args: unknown = null;
        try {
          args = JSON.parse(call.arguments);
        } catch {
          // Pozuq arqument: alət xəta qaytarır, model düzəldir
        }
        if (call.name === "netice") {
          const found = smartFrom(args);
          if (found) return send({ type: "found", ...found });
        }
        input.push({ type: "function_call_output", call_id: call.call_id, output: call.name === "axtar" ? runTool("axtar", args, now).text : "Xəta: metn və idler yaz." });
      }
    }
    send({ type: "found", text: "Uyğun məhsul tapılmadı. Başqa sözlərlə yazın.", items: [] });
  });
}
