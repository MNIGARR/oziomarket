"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { addLine, useCart } from "@/lib/cartStore";
import type { Item } from "@/lib/catalog";
import { minutesLeft } from "@/lib/courier";
import { supportPhone } from "@/lib/data";
import { flyToBasket } from "@/lib/fly";
import { money } from "@/lib/format";
import { MAX_TEXT, MAX_TURNS, readEvents, type HelperAsk, type HelperEvent, type HelperLink, type Offer, type Pick, type SupportAsk } from "@/lib/helper";
import { useTickets } from "@/lib/kinoStore";
import { dateName, dayName, pic, showOf } from "@/lib/kinozio";
import { bought, choicesOf, imageOf, unitPrice, venueIdOf } from "@/lib/order";
import { venueOf } from "@/lib/venues";
import Icon from "./Icon";
import ProductDialog from "./ProductDialog";
import Robot from "./Robot";
import css from "./Assistant.module.css";

type Mode = "komekci" | "destek";
type Part = { text: string } | { offer: Offer } | { title: string; shows: string[] } | { links: HelperLink[] } | { call: string };
type Message = { role: "user" | "assistant"; parts: Part[]; error?: string };

/** Pəncərənin iki bölməsi: hərəsinin öz söhbəti və öz qaydaları var */
const modes: Record<Mode, { name: string; icon: string; about: string; title: string; lead: string; hint: string; fine: string; api: string; examples: string[] }> = {
  destek: {
    name: "Müştəri xidmətləri", icon: "headset", about: "Sifariş, çatdırılma, ödəniş, ləğv və şikayət", api: "/api/destek",
    title: "Sualınızı yazın, həll edək.", lead: "Burada həll olunmasa, sizi operatora yönləndirəcəyəm.", hint: "Məsələn: sifarişim haradadır?",
    fine: "Cavabları süni intellekt yazır. Kart nömrəsi və SMS kodunu burada yazmayın.",
    examples: ["Sifarişim haradadır?", "Sifarişi necə ləğv edim?", "Kuponum niyə keçmir?", "Sifarişim səhv gəlib"],
  },
  komekci: {
    name: "Köməkçi", icon: "sparkle", about: "Nə yeyim, nə alım, hansı filmə baxım?", api: "/api/komekci",
    title: "Nə istədiyinizi yazın, səbətinizi yığım.", lead: "Neçə nəfərsiniz, büdcəniz nə qədərdir, nəyi xoşlayırsınız?", hint: "Məsələn: 2 nəfərlik suşi",
    fine: "Cavabları süni intellekt yazır. Allergiyanız varsa, tərkibi məkandan dəqiqləşdirin.",
    examples: ["4 nəfərik, 40 ₼-lıq nahar yığ, acı olmasın", "Ad gününə gül və tort seç", "Bu gün hansı kino seansları var?", "Uşaqlar üçün şam yeməyi təklif et"],
  },
};
/** Kinozio səhifələrində nümunə suallar kinoya aiddir */
const kinoExamples = ["Bu gün hansı seanslar var?", "Sabah axşam 2 nəfərlik komediya tap", "Ən ucuz bilet haradadır?", "Uşaqla hansı filmə baxmaq olar?"];
const order: Mode[] = ["destek", "komekci"];
const failed = "Köməkçi ilə əlaqə alınmadı. İnterneti yoxlayıb yenidən cəhd edin.";
/** Hədiyyəni açan qonaq, masa və kino yeri seçimi, ödəniş: düymə burada mane olur */
const quiet = /^\/(hediyye\/.|masa|odenis|kinozio\/bilet\/)/;

const textOf = (m: Message) => m.parts.map((p) => ("text" in p ? p.text : "")).join("").trim();
/** Axınla gələn mətn sonuncu mətnə birləşir */
const withText = (parts: Part[], text: string): Part[] => {
  const last = parts.at(-1);
  return last && "text" in last ? [...parts.slice(0, -1), { text: last.text + text }] : [...parts, { text }];
};

/** Müştəri xidmətlərində əvvəl cavab, sonra düymələr və operator kartı */
const textFirst = (parts: Part[]) => [...parts].sort((a, b) => Number("text" in b) - Number("text" in a));

/** Model səbəti dərhal düzəldib yenidən göstərəndə (büdcə, minimum) köhnə kartın yerinə yenisi keçir */
const withOffer = (parts: Part[], offer: Offer): Part[] => {
  const last = parts.at(-1);
  const fixed = offer.kind === "sebet" && last && "offer" in last && last.offer.kind === "sebet";
  return [...(fixed ? parts.slice(0, -1) : parts), { offer }];
};

/** Bütün səhifələrdə: sağ aşağıda robot, basanda əvvəl bölmə seçilir (müştəri xidmətləri və ya köməkçi), sonra söhbət açılır */
export default function Assistant() {
  const path = usePathname();
  const { lines, orders, user } = useCart();
  const { tickets } = useTickets();
  const [open, setOpen] = useState(false);
  /** null: hələ bölmə seçilməyib */
  const [mode, setMode] = useState<Mode | null>(null);
  const [chats, setChats] = useState<Record<Mode, Message[]>>({ komekci: [], destek: [] });
  const messages = mode ? chats[mode] : [];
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
  }, [chats, mode, status, open]);
  // Telefonda klaviatura özü açılmasın
  useEffect(() => {
    if (open && matchMedia("(hover: hover)").matches) input.current?.focus();
  }, [open, mode]);
  useEffect(() => () => run.current?.abort(), []);

  const close = () => {
    setOpen(false);
    requestAnimationFrame(() => launcher.current?.focus());
  };

  /** Söhbət başlamayıbsa, hər açılışda seçim yenidən göstərilir */
  const show = () => { if (!messages.length) setMode(null); setOpen(true); };
  const pick = (next: Mode) => {
    if (next === mode) return;
    run.current?.abort();
    stick.current = true;
    setDraft("");
    setMode(next);
  };

  async function ask(mode: Mode, history: Message[]) {
    const setMessages = (change: (all: Message[]) => Message[]) => setChats((all) => ({ ...all, [mode]: change(all[mode]) }));
    const stop = new AbortController();
    run.current = stop;
    stick.current = true;
    setBusy(true);
    setStatus("Fikirləşirəm…");
    setMessages(() => [...history, { role: "assistant", parts: [] }]);
    const edit = (change: (m: Message) => Message) => setMessages((all) => [...all.slice(0, -1), change(all.at(-1)!)]);
    const on = (e: HelperEvent) => {
      if (e.type === "status") setStatus(e.text);
      if (e.type === "text") { setStatus(""); edit((m) => ({ ...m, parts: withText(m.parts, e.text) })); }
      if (e.type === "offer") edit((m) => ({ ...m, parts: withOffer(m.parts, e.offer) }));
      if (e.type === "shows") edit((m) => ({ ...m, parts: [...m.parts, { title: e.title, shows: e.shows }] }));
      if (e.type === "links") edit((m) => ({ ...m, parts: [...m.parts, { links: e.links }] }));
      if (e.type === "call") edit((m) => ({ ...m, parts: [...m.parts, { call: e.topic }] }));
      if (e.type === "error") edit((m) => ({ ...m, error: e.text }));
    };
    const lastOffer = history.flatMap((m) => m.parts).findLast((p) => "offer" in p);
    const lastShows = history.flatMap((m) => m.parts).findLast((p) => "shows" in p);
    const mine = tickets.slice(0, 10).map(({ no, show, spots, people, sum }) => ({ no, show, spots, people, sum }));
    const turns = history.map((m) => ({ role: m.role, text: textOf(m) })).filter((t) => t.text).slice(-MAX_TURNS);
    // Ad, telefon və ünvan göndərilmir
    const body: HelperAsk | SupportAsk = mode === "destek" ? {
      turns, user: !!user, tickets: mine,
      orders: orders.slice(0, 5).map((o) => ({ no: o.no, venues: o.venues, status: o.status, at: o.at, when: o.when, pay: o.pay, paid: o.paid, pickup: !!o.pickup, total: o.totals.total, left: o.status === "yolda" && !o.pickup ? minutesLeft(o, Date.now()) : undefined, items: o.lines.map((l) => ({ id: l.item.id, qty: l.qty })) })),
    } : {
      turns,
      cart: bought(lines).map((l) => ({ id: l.item.id, qty: l.qty })),
      shown: lastOffer && "offer" in lastOffer ? lastOffer.offer.picks.map((p) => ({ id: p.item.id, qty: p.qty })) : [],
      shows: lastShows && "shows" in lastShows ? lastShows.shows : [],
      tickets: mine,
      path,
    };
    try {
      const res = await fetch(modes[mode].api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: stop.signal });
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
    if (!said || busy || !mode) return;
    setDraft("");
    ask(mode, [...messages, { role: "user", parts: [{ text: said }] }]);
  };
  const reset = () => {
    run.current?.abort();
    run.current = null;
    setBusy(false);
    setStatus("");
    if (mode) setChats((all) => ({ ...all, [mode]: [] }));
    input.current?.focus();
  };
  const submit = (e: FormEvent) => { e.preventDefault(); send(draft); };

  if (quiet.test(path)) return null;
  const last = messages.at(-1), now = mode && modes[mode];
  return (
    <>
      {!open && (
        <div className={css.corner}>
          <Robot ref={launcher} onOpen={show} />
        </div>
      )}
      {open && (
        <section className={css.chat} role="dialog" aria-label={now?.name ?? "Kömək"} onKeyDown={(e) => { if (e.key === "Escape") close(); }}>
          <header>
            <Icon name={now?.icon ?? "sparkle"} />
            <h2>{now?.name ?? "Kömək"}</h2>
            {messages.length > 0 && <button type="button" className={css.reset} onClick={reset}>Yeni söhbət</button>}
            <button type="button" className={css.close} aria-label="Pəncərəni bağla" onClick={close}><Icon name="close" /></button>
          </header>
          {mode && (
            <div className={css.tabs} role="group" aria-label="Bölmə">
              {order.map((m) => <button key={m} type="button" aria-pressed={m === mode} onClick={() => pick(m)}><Icon name={modes[m].icon} />{modes[m].name}</button>)}
            </div>
          )}
          <div ref={feed} className={css.feed} tabIndex={0} role="group" aria-label="Söhbət" onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}>
            {!mode && (
              <div className={css.choose}>
                <p><b>Sizə necə kömək edək?</b></p>
                {order.map((m) => <button key={m} type="button" onClick={() => pick(m)}><Icon name={modes[m].icon} /><span><b>{modes[m].name}</b>{modes[m].about}</span><Icon name="arrow" /></button>)}
              </div>
            )}
            {now && !messages.length && (
              <div className={css.hello}>
                <p><b>{now.title}</b></p>
                <p>{now.lead}</p>
                <ul>{(mode === "komekci" && path.startsWith("/kinozio") ? kinoExamples : now.examples).map((x) => <li key={x}><button type="button" onClick={() => send(x)}>{x}</button></li>)}</ul>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? css.mine : css.reply}>
                <span className="sr">{m.role === "user" ? "Siz:" : `${now?.name}:`}</span>
                {(mode === "destek" ? textFirst(m.parts) : m.parts).map((p, j) => ("text" in p ? p.text.trim() && <p key={j}>{p.text.trim()}</p>
                  : "offer" in p ? <OfferCard key={j} offer={p.offer} onOpen={setShown} />
                  : "shows" in p ? <ShowsCard key={j} title={p.title} ids={p.shows} onGo={() => { if (matchMedia("(max-width: 560px)").matches) setOpen(false); }} />
                  : "call" in p ? <CallCard key={j} topic={p.call} />
                  : <p key={j} className={css.links}>{p.links.map((l) => (l.href === "#komekci" ? <button key={l.href} type="button" onClick={() => pick("komekci")}>{l.name}</button> : <Link key={l.href} href={l.href}>{l.name}</Link>))}</p>))}
                {m.error && (
                  <div className={css.error}>
                    <p>{m.error}</p>
                    {!busy && i === messages.length - 1 && <button type="button" onClick={() => mode && ask(mode, messages.slice(0, -1))}>Yenidən cəhd et</button>}
                  </div>
                )}
                {/* Süni intellekt cavab verə bilmirsə, müştəri çıxışsız qalmasın */}
                {m.error && mode === "destek" && <CallCard topic="" />}
              </div>
            ))}
            {busy && status && <p className={css.status}><Icon name="sparkle" />{status}</p>}
          </div>
          <p className="sr" role="status">{busy ? status : last?.role === "assistant" ? last.error ?? textOf(last) : ""}</p>
          {now && <form onSubmit={submit}>
            <textarea
              ref={input} rows={1} value={draft} maxLength={MAX_TEXT} aria-label={`${now.name}: sualınızı yazın`} placeholder={now.hint}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(draft); } }}
            />
            {busy
              ? <button type="button" className={css.send} aria-label="Dayandır" onClick={() => run.current?.abort()}><i /></button>
              : <button type="submit" className={css.send} aria-label="Göndər" disabled={!draft.trim()}><Icon name="arrow" /></button>}
          </form>}
          {now && <p className={css.fine}>{now.fine}</p>}
        </section>
      )}
      {shown && <ProductDialog item={shown} onClose={() => setShown(null)} />}
    </>
  );
}

/** Call center: zəng düyməsi və operatora nə demək lazım olduğu */
function CallCard({ topic }: { topic: string }) {
  return (
    <div className={css.call}>
      <h3><Icon name="headset" />Operatorla danışın</h3>
      <p>24/7 işləyir</p>
      {topic && <p>Belə deyə bilərsiniz: “{topic}”</p>}
      <a href={`tel:${supportPhone.replace(/ /g, "")}`} className={css.all}>Zəng et: {supportPhone}</a>
    </div>
  );
}

/** Kino seansları: afişa filmin səhifəsini, "Bilet al" 3D zalı açır */
function ShowsCard({ title, ids, onGo }: { title: string; ids: string[]; onGo: () => void }) {
  const now = Date.now();
  return (
    <div className={css.offer}>
      <h3>{title}</h3>
      <ul>
        {ids.flatMap((id) => showOf(id) ?? []).map((s) => (
          <li key={s.id}>
            <Link className={css.open} href={`/kinozio/film/${s.film.id}?mekan=${s.place.id}`} onClick={onGo}>
              <img src={pic(s.film.id, "afisa")} alt="" width={600} height={900} data-poster />
              <span>
                <b>{s.film.title}</b>
                <span>{dayName(s.day, now)}, {dateName(s.day)}, <b>{s.time}</b></span>
                <small>{s.place.name}, {money(s.place.price)}-dan</small>
              </span>
            </Link>
            {s.at > now
              ? <Link className={css.ticket} href={`/kinozio/bilet/${s.id}`} onClick={onGo} aria-label={`${s.film.title}, ${s.place.name}, ${s.time}: bilet al`}>Bilet al</Link>
              : <small className={css.gone}>Başlayıb</small>}
          </li>
        ))}
      </ul>
    </div>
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
