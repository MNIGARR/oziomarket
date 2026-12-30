import type { Response as Reply, ResponseInputItem } from "openai/resources/responses/responses";
import { MODEL, bodyOf, streamed } from "@/lib/ai";
import { SYSTEM, TOOLS, askFrom, contextOf, runTool, statusOf } from "@/lib/helperServer";

/** Bir suala ən çox neçə dəfə modelə müraciət olunur */
const STEPS = 8;

/** {turns, cart, shown, path} → NDJSON axını (lib/helper.ts, HelperEvent). Söhbət serverdə saxlanmır. */
export async function POST(request: Request) {
  const ask = askFrom(await bodyOf(request));
  if (!ask) return Response.json({ error: "yanlis" }, { status: 400 });
  const now = Date.now();
  return streamed(async (client, send, signal) => {
    const input: ResponseInputItem[] = ask.turns.map((t) => ({ role: t.role, content: t.text }));
    input.push({ role: "developer", content: contextOf(ask, now) });
    for (let step = 1; ; step++) {
      const events = await client.responses.create(
        {
          model: MODEL,
          stream: true,
          max_output_tokens: 16_000,
          // Çatda sürət vacibdir, tapşırıq isə sadədir
          reasoning: { effort: "low" },
          instructions: SYSTEM,
          tools: TOOLS,
          // Son addımda alət yoxdur: model tapdıqları ilə cavab versin
          tool_choice: step < STEPS ? "auto" : "none",
          input,
          // Söhbət AWS-də saxlanmır, ona görə modelin düşüncəsi növbəti addıma şifrəli qaytarılır
          store: false,
          include: ["reasoning.encrypted_content"],
        },
        { signal },
      );
      let reply: Reply | undefined;
      let refused = false;
      for await (const e of events) {
        if (e.type === "response.output_text.delta") send({ type: "text", text: e.delta });
        else if (e.type === "response.refusal.delta") refused = true;
        else if (e.type === "response.completed" || e.type === "response.incomplete" || e.type === "response.failed") reply = e.response;
        else if (e.type === "error") throw new Error(`axın: ${e.code} ${e.message}`);
      }
      if (refused || reply?.incomplete_details?.reason === "content_filter") {
        send({ type: "error", text: "Bu sualda kömək edə bilmirəm. Yemək, məhsul, hədiyyə və ya kino barədə soruşun." });
        break;
      }
      if (reply?.status === "failed") throw new Error(`model: ${reply.error?.code} ${reply.error?.message}`);
      // Yarımçıq cavabdakı alət çağırışı işlədilmir
      if (reply?.status !== "completed") {
        send({ type: "error", text: "Cavab yarımçıq qaldı. Yenidən cəhd edin." });
        break;
      }
      const calls = reply.output.filter((o) => o.type === "function_call");
      if (!calls.length) break;
      input.push(...(reply.output as ResponseInputItem[]));
      for (const call of calls) {
        let args: unknown = null;
        try {
          args = JSON.parse(call.arguments);
        } catch {
          // args null qalır: alət "Xəta: …" qaytarır, model yenidən cəhd edir
        }
        send({ type: "status", text: statusOf(call.name, args) });
        const done = runTool(call.name, args, now, ask.tickets);
        if (done.offer) send({ type: "offer", offer: done.offer });
        if (done.card) send({ type: "shows", ...done.card });
        input.push({ type: "function_call_output", call_id: call.call_id, output: done.text });
      }
    }
  });
}
