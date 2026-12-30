import type { ResponseInputItem } from "openai/resources/responses/responses";
import { MODEL, bodyOf, streamed } from "@/lib/ai";
import { supportPhone } from "@/lib/data";
import { SUPPORT, SUPPORT_TOOLS, callOf, linksOf, supportContext, supportFrom } from "@/lib/support";

const STEPS = 4;
const digits = (s: string) => s.replace(/\D/g, "");

/** Müştəri xidmətləri: {turns, orders, user} → NDJSON axını (lib/helper.ts, HelperEvent). Cavab alınmasa, operator göstərilir. */
export async function POST(request: Request) {
  const ask = supportFrom(await bodyOf(request));
  if (!ask) return Response.json({ error: "yanlis" }, { status: 400 });
  return streamed(async (client, send, signal) => {
    const input: ResponseInputItem[] = ask.turns.map((t) => ({ role: t.role, content: t.text }));
    input.push({ role: "developer", content: supportContext(ask, Date.now()) });
    let said = "", called = false;
    const call = (topic?: unknown) => { if (!called) send(callOf(topic)); called = true; };
    const giveUp = () => { if (!said.trim()) send({ type: "text", text: "Bu sualı burada həll edə bilmirəm. Operatorumuz sizə kömək edəcək." }); call(); };
    for (let step = 1; step <= STEPS; step++) {
      const events = await client.responses.create(
        {
          model: MODEL, stream: true, max_output_tokens: 8_000, reasoning: { effort: "low" }, instructions: SUPPORT, tools: SUPPORT_TOOLS,
          tool_choice: step < STEPS ? "auto" : "none", input, store: false, include: ["reasoning.encrypted_content"],
        },
        { signal },
      );
      let output: ResponseInputItem[] | null = null;
      for await (const e of events) {
        if (e.type === "response.output_text.delta") { said += e.delta; send({ type: "text", text: e.delta }); }
        else if (e.type === "response.completed") output = e.response.output as ResponseInputItem[];
        else if (e.type === "error") throw new Error(`axın: ${e.code} ${e.message}`);
      }
      if (!output) return giveUp();
      const calls = output.filter((o) => o.type === "function_call");
      if (!calls.length) break;
      input.push(...output);
      for (const c of calls) {
        let args: any = null;
        try {
          args = JSON.parse(c.arguments);
        } catch {
          // Arqumentsiz də operator göstərilir, keçid isə xəta qaytarır
        }
        let result = "Göstərildi. İndi müştəriyə qısa cavab yaz.";
        if (c.name === "operator") call(args?.movzu);
        else {
          const links = linksOf(args, ask.orders);
          if (links.length) send({ type: "links", links });
          else result = "Xəta: belə səhifə və ya sifariş yoxdur.";
        }
        input.push({ type: "function_call_output", call_id: c.call_id, output: result });
      }
    }
    if (!said.trim()) return giveUp();
    // Mətndə operatoru məsləhət görüb, amma aləti çağırmayıb: zəng düyməsi yenə çıxsın
    if (/operator|call.?cent/i.test(said) || digits(said).includes(digits(supportPhone))) call();
  });
}
