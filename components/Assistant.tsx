"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { addLine, useCart } from "@/lib/cartStore";
import type { Item } from "@/lib/catalog";
import { flyToBasket } from "@/lib/fly";
import { money } from "@/lib/format";
import { MAX_TEXT, MAX_TURNS, readEvents, type HelperAsk, type HelperEvent, type Offer, type Pick } from "@/lib/helper";
import { bought, choicesOf, imageOf, unitPrice, venueIdOf } from "@/lib/order";
import { venueOf } from "@/lib/venues";
import Icon from "./Icon";
import ProductDialog from "./ProductDialog";
import Robot from "./Robot";
import css from "./Assistant.module.css";

type Part = { text: string } | { offer: Offer };
type Message = { role: "user" | "assistant"; parts: Part[]; error?: string };

const examples = ["4 nəfərik, 40 ₼-lıq nahar yığ, acı olmasın", "Ad gününə gül və tort seç", "Film axşamı üçün qəlyanaltı, 15 ₼-a qədər", "Uşaqlar üçün şam yeməyi təklif et"];
const failed = "Köməkçi ilə əlaqə alınmadı. İnterneti yoxlayıb yenidən cəhd edin.";
/** Hədiyyəni açan qonaq, masa və kino yeri seçimi, ödəniş: düymə burada mane olur */
const quiet = /^\/(hediyye\/.|masa|odenis|kinozio\/bilet\/)/;

const textOf = (m: Message) => m.parts.map((p) => ("text" in p ? p.text : "")).join("").trim();
/** Axınla gələn mətn sonuncu mətnə birləşir */
const withText = (parts: Part[], text: string): Part[] => {
  const last = parts.at(-1);
  return last && "text" in last ? [...parts.slice(0, -1), { text: last.text + text }] : [...parts, { text }];
};

/** Model səbəti dərhal düzəldib yenidən göstərəndə (büdcə, minimum) köhnə kartın yerinə yenisi keçir */
const withOffer = (parts: Part[], offer: Offer): Part[] => {
  const last = parts.at(-1);
  const fixed = offer.kind === "sebet" && last && "offer" in last && last.offer.kind === "sebet";
  return [...(fixed ? parts.slice(0, -1) : parts), { offer }];
};

/** Bütün səhifələrdə: sağ aşağıda robot, basanda Sİ köməkçi ilə söhbət açılır */
export default function Assistant() {
  const path = usePathname();
  const { lines } = useCart();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState<Item | null>(null);
  const run = useRef<AbortController | null>(null);
  const feed = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);

  // Yeni cavab görünsün, amma müştəri yuxarını oxuyursa, yeri tərpənməsin
  const stick = useRef(true);
  useEffect(() => {
    if (stick.current) feed.current?.scrollTo({ top: feed.current.scrollHeight });
  }, [messages, status, open]);
  // Telefonda klaviatura özü açılmasın
  useEffect(() => {
    if (open && matchMedia("(hover: hover)").matches) input.current?.focus();
  }, [open]);
  useEffect(() => () => run.current?.abort(), []);

  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => launcher.current?.focus());
  };

  async function ask(history: Message[]) {
    const stop = new AbortController();
    run.current = stop;
    stick.current = true;
    setBusy(true);
    setStatus("Fikirləşirəm…");
    setMessages([...history, { role: "assistant", parts: [] }]);
    const edit = (change: (m: Message) => Message) => setMessages((all) => [...all.slice(0, -1), change(all.at(-1)!)]);
    const on = (e: HelperEvent) => {
      if (e.type === "status") setStatus(e.text);
      if (e.type === "text") { setStatus(""); edit((m) => ({ ...m, parts: withText(m.parts, e.text) })); }
      if (e.type === "offer") edit((m) => ({ ...m, parts: withOffer(m.parts, e.offer) }));
      if (e.type === "error") edit((m) => ({ ...m, error: e.text }));
    };
    const lastOffer = history.flatMap((m) => m.parts).findLast((p) => "offer" in p);
    const body: HelperAsk = {
      turns: history.map((m) => ({ role: m.role, text: textOf(m) })).filter((t) => t.text).slice(-MAX_TURNS),
      cart: bought(lines).map((l) => ({ id: l.item.id, qty: l.qty })),
      shown: lastOffer && "offer" in lastOffer ? lastOffer.offer.picks.map((p) => ({ id: p.item.id, qty: p.qty })) : [],
      path,
    };
    try {
      const res = await fetch("/api/komekci", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: stop.signal });
      const problem = await readEvents(res, on);
      if (problem) on({ type: "error", text: problem });
    } catch {
      if (!stop.signal.aborted) on({ type: "error", text: failed });
    } finally {
      // "Yeni söhbət"dən sonra köhnə sorğu yeninin vəziyyətini pozmasın
      if (run.current === stop) {
        run.current = null;
        setBusy(false);
        setStatus("");
        // Dayandırılıb və heç nə gəlməyib: boş cavab qalmasın
        setMessages((all) => { const last = all.at(-1); return last?.role === "assistant" && !last.parts.length && !last.error ? all.slice(0, -1) : all; });
      }
    }
  }

  const send = (text: string) => {
    const said = text.trim().slice(0, MAX_TEXT);
    if (!said || busy) return;
    setDraft("");
    ask([...messages, { role: "user", parts: [{ text: said }] }]);
  };
  const reset = () => {
    run.current?.abort();
    run.current = null;
    setBusy(false);
    setStatus("");
    setMessages([]);
    input.current?.focus();
  };
  const submit = (e: FormEvent) => { e.preventDefault(); send(draft); };

  if (quiet.test(path)) return null;
  const last = messages.at(-1);
  return (
    <>
      {!open && (
        <div className={css.corner}>
          <Robot ref={launcher} onOpen={() => setOpen(true)} />
        </div>
      )}
      {open && (
        <section className={css.chat} role="dialog" aria-label="Sİ köməkçi" onKeyDown={(e) => { if (e.key === "Escape") close(); }}>
          <header>
            <Icon name="sparkle" />
            <h2>Köməkçi</h2>
            {messages.length > 0 && <button type="button" className={css.reset} onClick={reset}>Yeni söhbət</button>}
            <button type="button" className={css.close} aria-label="Köməkçini bağla" onClick={close}><Icon name="close" /></button>
          </header>
          <div ref={feed} className={css.feed} tabIndex={0} role="group" aria-label="Söhbət" onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}>
            {!messages.length && (
              <div className={css.hello}>
                <p><b>Nə istədiyinizi yazın, səbətinizi yığım.</b></p>
                <p>Neçə nəfərsiniz, büdcəniz nə qədərdir, nəyi xoşlayırsınız?</p>
                <ul>{examples.map((x) => <li key={x}><button type="button" onClick={() => send(x)}>{x}</button></li>)}</ul>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? css.mine : css.reply}>
                <span className="sr">{m.role === "user" ? "Siz:" : "Köməkçi:"}</span>
                {m.parts.map((p, j) => ("text" in p ? p.text.trim() && <p key={j}>{p.text.trim()}</p> : <OfferCard key={j} offer={p.offer} onOpen={setShown} />))}
                {m.error && (
                  <div className={css.error}>
                    <p>{m.error}</p>
                    {!busy && i === messages.length - 1 && <button type="button" onClick={() => ask(messages.slice(0, -1))}>Yenidən cəhd et</button>}
                  </div>
                )}
              </div>
            ))}
            {busy && status && <p className={css.status}><Icon name="sparkle" />{status}</p>}
          </div>
          <p className="sr" role="status">{busy ? status : last?.role === "assistant" ? last.error ?? textOf(last) : ""}</p>
          <form onSubmit={submit}>
            <textarea
              ref={input} rows={1} value={draft} maxLength={MAX_TEXT} aria-label="Köməkçiyə yazın" placeholder="Məsələn: 2 nəfərlik suşi"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(draft); } }}
            />
            {busy
              ? <button type="button" className={css.send} aria-label="Dayandır" onClick={() => run.current?.abort()}><i /></button>
              : <button type="submit" className={css.send} aria-label="Göndər" disabled={!draft.trim()}><Icon name="arrow" /></button>}
          </form>
          <p className={css.fine}>Cavabları süni intellekt yazır. Allergiyanız varsa, tərkibi məkandan dəqiqləşdirin.</p>
        </section>
      )}
      {shown && <ProductDialog item={shown} onClose={() => setShown(null)} />}
    </>
  );
}

function OfferCard({ offer, onOpen }: { offer: Offer; onOpen: (item: Item) => void }) {
  const [added, setAdded] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const many = new Set(offer.picks.map((p) => venueIdOf(p.item))).size > 1;
  const addAll = () => {
    const images = list.current?.querySelectorAll("img") ?? [];
    offer.picks.forEach((p, i) => { flyToBasket(images[i], { delay: i * 90 }); addLine(p.item, p.choices, p.qty); });
    setAdded(true);
  };
  return (
    <div className={css.offer}>
      <h3>{offer.title}</h3>
      <ul ref={list}>
        {offer.picks.map((p, i) => <Row key={i} pick={p} venue={many || offer.kind === "siyahi"} single={offer.kind === "siyahi"} onOpen={onOpen} />)}
      </ul>
      {offer.kind === "sebet" && (
        <div className={css.sum}>
          {!many && <p>{venueOf(venueIdOf(offer.picks[0].item))?.name}</p>}
          <p><span>Çatdırılma</span><span>{offer.delivery ? money(offer.delivery) : "Pulsuz"}</span></p>
          <p><b>Cəmi</b><b>{money(offer.total)}</b></p>
        </div>
      )}
      {offer.notes.map((n) => <p key={n} className={css.note}>{n}</p>)}
      {offer.kind === "sebet" && (added
        ? <Link href="/sebet" className={css.all} data-added><Icon name="check" />Əlavə olundu. Səbətə keç</Link>
        : <button type="button" className={css.all} onClick={addAll}>Hamısını səbətə at</button>)}
    </div>
  );
}

function Row({ pick: { item, choices, qty }, venue, single, onOpen }: { pick: Pick; venue: boolean; single: boolean; onOpen: (item: Item) => void }) {
  const [added, setAdded] = useState(0);
  const detail = [choicesOf(item, choices).map((c) => c.name).join(", "), venue && venueOf(venueIdOf(item))?.name].filter(Boolean).join(", ");
  return (
    <li>
      <button type="button" className={css.open} onClick={() => onOpen(item)}>
        <img src={imageOf(item, choices)} alt="" width={480} height={360} />
        <span>
          <b>{qty > 1 && `${qty} × `}{item.name}</b>
          {detail && <small>{detail}</small>}
          <span>{money(unitPrice(item, choices) * qty)}</span>
        </span>
      </button>
      {single && (
        <button
          type="button" className={css.plus} data-on={added > 0 || undefined} aria-label={`${item.name}: səbətə at${added ? `. ${added} ədəd əlavə olundu` : ""}`}
          onClick={(e) => { flyToBasket(e.currentTarget.closest("li")?.querySelector("img")); addLine(item, choices); setAdded(added + 1); }}
        >
          {added || "+"}
        </button>
      )}
    </li>
  );
}
