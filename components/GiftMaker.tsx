"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from "react";
import { useAccount } from "@/lib/accountStore";
import { BOX_PAGE } from "@/lib/box";
import { MAX_BLOOMS, MAX_GREENS, bloomsOf, bouquetText, flowers, greensOf, papers, ready, type Picked } from "@/lib/bouquet";
import { money } from "@/lib/format";
import { LIMIT, MAX_AMOUNT, MAX_ITEMS, MIN_AMOUNT, amounts, designOf, designs, arrivalText, presentProblem, priceOf, shopsOf, type Delivery, type Good, type Postcard, type Present } from "@/lib/gifts";
import { addSent } from "@/lib/giftStore";
import { DEMO } from "@/lib/heroes";
import { shrinkPhoto } from "@/lib/photo";
import Bouquet from "./Bouquet";
import CardForm from "./CardForm";
import DeliveryFields, { useDelivery } from "./DeliveryFields";
import Dialog from "./Dialog";
import { Field, Radios, Stepper } from "./Form";
import GiftPicture from "./GiftPicture";
import { SentList } from "./GiftSent";
import Icon from "./Icon";
import LetterWriter from "./LetterWriter";
import { CardFront, CardInside } from "./Postcard";
import css from "./Gift.module.css";
import ui from "./ui.module.css";

const kinds: { id: Present["kind"]; name: string; text: string; icon: string }[] = [
  { id: "buket", name: "Buket yığ", text: "Gülləri tək-tək seçin", icon: "leaf" },
  { id: "bonus", name: "Bonus kart", text: "Məbləği siz seçin", icon: "percent" },
  { id: "mehsul", name: "Mağazadan", text: "Hazır hədiyyələr", icon: "bag" },
];

type Paid = { present: Present; card: Postcard; what: string; delivery?: Delivery };
/** Ünvanı kim yazır */
const WHO = ["Ünvanı özüm yazıram", "Ünvanı bilmirəm, alan şəxs özü yazsın"];

export default function GiftMaker({ goods }: { goods: Good[] }) {
  const { user } = useAccount();
  const router = useRouter();
  const [kind, setKind] = useState<Present["kind"]>("buket");
  const [picked, setPicked] = useState<Picked>({});
  const [paper, setPaper] = useState(papers[0].id);
  const [amount, setAmount] = useState(50);
  const [items, setItems] = useState<string[]>([]);
  const [card, setCard] = useState<Postcard>({ design: designs[0].id, title: designs[0].title, text: "", to: "", from: "", at: [50, 50] });
  /** "Kimdən" xanasına toxunulmayıb: hesabdakı ad görünür. Toxunulubsa, boş da qala bilər. */
  const [signed, setSigned] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [photoNote, setPhotoNote] = useState("");
  /** Hazır mətnlərdən növbətisi */
  const [hint, setHint] = useState(0);
  /** Məktubu süni intellekt yazır */
  const [writing, setWriting] = useState(false);
  /** odenis: kart pəncərəsi, gedir: serverə yazılır, alinmadi: ödənilib, amma serverə çatmayıb, yazilmadi: server cavab verib, amma saxlaya bilməyib */
  const [step, setStep] = useState<"" | "odenis" | "gedir" | "alinmadi" | "yazilmadi">("");
  /** Ödənilmiş, amma hələ yazılmamış hədiyyə: forma sonradan dəyişsə də, ödənilən göndərilir */
  const [paid, setPaid] = useState<Paid | null>(null);
  /** Ödənişdən sonra pəncərə bağlanıb. Göndərmə itmir, "Ödə" düyməsi pəncərəni yenidən açır. */
  const [hidden, setHidden] = useState(false);
  const [who, setWho] = useState(WHO[0]);
  const form = useRef<HTMLFormElement>(null);
  const photo = useRef<HTMLImageElement>(null);
  const drag = useRef<{ x: number; y: number; at: [number, number] } | null>(null);

  const design = designOf(card.design);
  const from = signed ? card.from : (user?.name ?? "");
  const shown = { ...card, from };
  const present: Present = kind === "buket" ? { kind, flowers: picked, paper } : kind === "bonus" ? { kind, amount } : { kind, items };
  const d = useDelivery(shopsOf(present), { name: card.to });
  /** Ünvanı göndərən yazır */
  const mine = kind !== "bonus" && who === WHO[0];
  const chosen = goods.filter((g) => items.includes(g.id));
  const price = priceOf(present, chosen);
  const blooms = bloomsOf(picked), greens = greensOf(picked);
  const what = kind === "buket" ? "Gül buketi" : kind === "bonus" ? `Bonus kart, ${money(amount || 0)}` : chosen.map((g) => g.name).join(", ");

  const put = (next: Partial<Postcard>) => {
    setCard((old) => ({ ...old, ...next }));
    setErrors((old) => Object.fromEntries(Object.entries(old).filter(([k]) => !(k in next))));
  };
  const drop = (key: string) => setErrors(({ [key]: _, ...rest }) => rest);
  // Başlığı və mətni müştəri özü dəyişibsə, toxunmuruq
  const pickDesign = (id: string) => {
    const next = designOf(id);
    put({ design: id, ...(card.title === design.title || !card.title.trim() ? { title: next.title } : {}), ...(design.texts.includes(card.text) ? { text: next.texts[0] } : {}) });
    setHint(1);
  };
  const suggest = () => {
    put({ text: design.texts[hint % design.texts.length] });
    setHint(hint + 1);
  };
  const addPhoto = async (file?: File) => {
    if (!file) return;
    setPhotoNote("Şəkil hazırlanır…");
    const data = await shrinkPhoto(file);
    setPhotoNote(data ? "" : "Bu şəkil açılmadı. JPG və ya PNG seçin.");
    if (data) put({ photo: data, at: [50, 50] });
  };
  /** Şəkli barmaqla çərçivədə sürüşdürmək */
  const slide = (e: PointerEvent) => {
    if (e.type === "pointerdown") {
      if (e.target !== photo.current) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current = { x: e.clientX, y: e.clientY, at: card.at };
    } else if (e.type === "pointermove" && drag.current && photo.current) {
      const { x, y, at } = drag.current, size = photo.current.clientWidth;
      const move = (from: number, by: number) => Math.round(Math.min(100, Math.max(0, from - (by / size) * 100)));
      put({ at: [move(at[0], e.clientX - x), move(at[1], e.clientY - y)] });
    } else if (e.type !== "pointermove") drag.current = null;
  };

  const check = (e: FormEvent) => {
    e.preventDefault();
    // Əvvəlki hədiyyə ödənilib, amma göndərilməyib: ikinci dəfə ödəniş istənmir
    if (step) return setHidden(false);
    const bad: Record<string, string> = {};
    const problem = presentProblem(present);
    if (problem) bad.hediyye = problem;
    if (!card.text.trim()) bad.text = "Ürək sözlərinizi yazın və ya hazır mətn seçin.";
    if (!card.to.trim()) bad.to = "Hədiyyənin kimə olduğunu yazın.";
    if (!from.trim()) bad.from = design.id === "korporativ" ? "Şirkətin və ya komandanın adını yazın." : "Adınızı yazın.";
    setErrors(bad);
    const wrong = mine ? d.check() : undefined;
    const first = Object.keys(bad)[0] ?? wrong;
    if (!first) return setStep("odenis");
    const box = form.current?.querySelector<HTMLElement>(`[data-part="${first}"]`);
    box?.scrollIntoView({ block: "center" });
    box?.querySelector<HTMLElement>("input:enabled, textarea, button")?.focus({ preventScroll: true });
  };

  const send = async (gift: Paid) => {
    setPaid(gift);
    setStep("gedir");
    let failed: "alinmadi" | "yazilmadi" = "alinmadi";
    try {
      const res = await fetch("/api/hediyye", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ present: gift.present, card: gift.card, delivery: gift.delivery }) });
      if (!res.ok) {
        failed = "yazilmadi";
        throw new Error(String(res.status));
      }
      const { id, at, total } = await res.json();
      addSent({ id, at, total, to: gift.card.to.trim(), what: gift.what, when: gift.delivery && arrivalText(gift.delivery.when, at), address: gift.delivery?.address });
      // Pəncərə nəticə səhifəsi açılana qədər qalır
      router.push(`/hediyye/netice?id=${id}`);
    } catch {
      setStep(failed);
    }
    setHidden(false);
  };
  const close = () => (step === "odenis" ? setStep("") : setHidden(true));

  return (
    <>
      <Link href={BOX_PAGE} className={css.own}>
        <img src="/hediyye/qutu/bagli-orta.webp" alt="" width={560} height={383} />
        <span><b>Öz hədiyyə qutunuzu yığın</b><small>Alsovve ilə qutunun ölçüsünü, içindəkiləri və lentini özünüz seçin, kartına mesajınızı yazın.</small></span>
        <i>Qutunu yığ</i>
      </Link>
      <div className={css.maker}>
        <form id="hediyye" ref={form} className={css.steps} onSubmit={check} noValidate>
          <section className={ui.panel} data-part="hediyye">
            <h2>1. Hədiyyəni seçin</h2>
            <div className={css.kinds} role="radiogroup" aria-label="Hədiyyənin növü">
              {kinds.map((k) => (
                <label key={k.id}>
                  <input type="radio" name="nov" checked={kind === k.id} onChange={() => { setKind(k.id); drop("hediyye"); }} />
                  <span><Icon name={k.icon} /><b>{k.name}</b><small>{k.text}</small></span>
                </label>
              ))}
            </div>

            {kind === "buket" && (
              <>
                <p className={css.ready}><span>Hazır buketlər:</span>{ready.map((r) => <button key={r.name} type="button" onClick={() => { setPicked(r.picked); setPaper(r.paper); drop("hediyye"); }}>{r.name}</button>)}</p>
                {/* Dar ekranda ümumi görünüş aşağıdadır: buket burada, güllərin üstündə yığılır */}
                <div className={css.near} aria-hidden="true"><Bouquet picked={picked} paper={paper} /></div>
                <ul className={css.flowers}>
                  {flowers.map((f) => {
                    const n = picked[f.id] ?? 0;
                    const full = f.green ? greens >= MAX_GREENS : blooms >= MAX_BLOOMS;
                    const set = (next: number) => { if (next < n || !full) { setPicked({ ...picked, [f.id]: next }); drop("hediyye"); } };
                    return (
                      <li key={f.id} data-on={n || undefined}>
                        <img src={`/hediyye/gul/${f.id}.webp`} alt="" width={420} height={420} loading="lazy" />
                        <b>{f.name}</b>
                        <small>{money(f.price)}</small>
                        {n ? <Stepper name={f.name} qty={n} onChange={set} /> : <button type="button" className={css.plus} disabled={full} onClick={() => set(1)} aria-label={`${f.name}: buketə əlavə et`}><Icon name="plus" /></button>}
                      </li>
                    );
                  })}
                </ul>
                <div className={css.under}>
                  <p role="status">{blooms ? `${blooms} gül${greens ? `, ${greens} budaq` : ""}` : "Gülləri seçin, buket özü yığılacaq."}{blooms >= MAX_BLOOMS && ` Bir buketə ən çox ${MAX_BLOOMS} gül sığır.`}{greens >= MAX_GREENS && ` Budaq ən çox ${MAX_GREENS} ədəd ola bilər.`}</p>
                  {blooms + greens > 0 && <button type="button" className={ui.link} onClick={() => setPicked({})}>Təmizlə</button>}
                </div>
                <fieldset className={css.papers}>
                  <legend>Bağlama kağızı</legend>
                  {papers.map((p) => <label key={p.id} title={p.name}><input type="radio" name="kagiz" checked={paper === p.id} onChange={() => setPaper(p.id)} aria-label={p.name} /><span style={{ background: p.color }} /></label>)}
                </fieldset>
              </>
            )}

            {kind === "bonus" && (
              <div className={css.sum}>
                <div className={css.amounts}>{amounts.map((a) => <button key={a} type="button" aria-pressed={amount === a} onClick={() => { setAmount(a); drop("hediyye"); }}>{money(a)}</button>)}</div>
                <Field id="mebleg" label="Başqa məbləğ, ₼" inputMode="numeric" value={amount || ""} onChange={(e) => { setAmount(Number(e.target.value.replace(/\D/g, "").slice(0, 4))); drop("hediyye"); }} hint={`${MIN_AMOUNT}–${MAX_AMOUNT} ₼. Alan şəxs onu istənilən mağaza və restoranda xərcləyir.`} />
              </div>
            )}

            {kind === "mehsul" && (
              <>
                <ul className={css.shop}>
                  {goods.map((g) => {
                    const on = items.includes(g.id);
                    return (
                      <li key={g.id}>
                        <label>
                          <input type="checkbox" checked={on} disabled={!on && items.length >= MAX_ITEMS} onChange={() => { setItems(on ? items.filter((x) => x !== g.id) : [...items, g.id]); drop("hediyye"); }} />
                          <img src={g.image} alt="" width={480} height={360} loading="lazy" /><b>{g.name}</b><small>{money(g.price)}</small><i><Icon name="check" /></i>
                        </label>
                      </li>
                    );
                  })}
                </ul>
                <p className={css.hint}>Bir hədiyyəyə ən çox {MAX_ITEMS} məhsul seçmək olar.</p>
              </>
            )}
            {errors.hediyye && <p className={ui.error} role="alert">{errors.hediyye}</p>}
          </section>

          <section className={ui.panel}>
            <h2>2. Açıqcanı seçin</h2>
            <div className={css.designs} role="radiogroup" aria-label="Açıqcanın növü">
              {designs.map((d) => (
                <label key={d.id}>
                  <input type="radio" name="aciqca" checked={card.design === d.id} onChange={() => pickDesign(d.id)} />
                  <span><CardFront small card={{ ...card, design: d.id, title: d.title, photo: undefined }} /></span><b>{d.name}</b>
                </label>
              ))}
            </div>
            <Field id="basliq" label="Üstündəki yazı" value={card.title} maxLength={LIMIT.title} onChange={(e) => put({ title: e.target.value })} />
            <div className={css.photo}>
              <label className={ui.ghost}><input type="file" accept="image/*" className="sr" onChange={(e) => { addPhoto(e.target.files?.[0]); e.target.value = ""; }} />{card.photo ? "Şəkli dəyiş" : "Şəkil əlavə et"}</label>
              {card.photo && <button type="button" className={ui.link} onClick={() => put({ photo: undefined })}>Şəkli sil</button>}
              <p role="status">{photoNote || (card.photo ? "Şəkli açıqcanın üstündə sürüşdürüb yerini düzəldin." : "Məsələn, birlikdə çəkilmiş şəkliniz.")}</p>
            </div>
          </section>

          <section className={ui.panel}>
            <h2>3. Ürək sözlərinizi yazın</h2>
            <div className={ui.pair}>
              <div data-part="to"><Field id="kime" label="Kimə" value={card.to} maxLength={LIMIT.name} onChange={(e) => put({ to: e.target.value })} error={errors.to} placeholder="Əziz Aysel" autoComplete="off" /></div>
              <div data-part="from"><Field id="kimden" label={design.id === "korporativ" ? "Şirkət və ya komanda" : "Kimdən"} value={from} maxLength={LIMIT.name} onChange={(e) => { setSigned(true); put({ from: e.target.value }); }} error={from ? undefined : errors.from} autoComplete="off" /></div>
            </div>
            <LetterWriter card={card} gift={kind === "buket" ? `Gül buketi${blooms ? `: ${bouquetText(picked)}` : ""}` : kind === "bonus" ? "Bonus kart" : what} onText={(text) => put({ text })} onBusy={setWriting} />
            <div className={ui.field} data-part="text">
              <label htmlFor="mektub">Məktub</label>
              <textarea id="mektub" className={ui.area} rows={5} maxLength={LIMIT.text} readOnly={writing} value={card.text} onChange={(e) => put({ text: e.target.value })} aria-invalid={errors.text ? true : undefined} aria-describedby="mektub-izah" />
              <small id="mektub-izah" data-error={errors.text ? "" : undefined}>{errors.text ?? `${card.text.length} / ${LIMIT.text}`}</small>
            </div>
            <button type="button" className={ui.link} disabled={writing} onClick={suggest}>{card.text ? "Başqa hazır mətn" : "Hazır mətn əlavə et"}</button>
          </section>

          {kind !== "bonus" && (
            <section className={ui.panel}>
              <h2>4. Haraya çatdıraq?</h2>
              <Radios legend="Çatdırılma ünvanını kim yazır?" name="unvani-yazan" options={WHO} value={who} onChange={setWho} />
              {mine ? <DeliveryFields d={d} /> : <p className={css.hint}>Alan şəxs linki açanda ünvanını və çatdırılma vaxtını özü yazacaq. Ünvanı sizə göstərilməyəcək.</p>}
            </section>
          )}
        </form>

        <aside className={`${ui.panel} ${css.view}`} aria-label="Hədiyyənin görünüşü">
          <div className={css.stage} data-kind={kind}><GiftPicture present={present} goods={chosen} to={card.to} /></div>
          <div className={css.pages} onPointerDown={slide} onPointerMove={slide} onPointerUp={slide} onPointerCancel={slide}>
            <CardFront card={shown} photoRef={photo} />
            <CardInside card={shown} hint="Məktubunuz burada görünəcək." />
          </div>
          <dl className={css.sums}>
            {price.items > 0 && <div><dt>{kind === "buket" ? bouquetText(picked) ? "Buket, bağlama daxil" : "Bağlama" : kind === "bonus" ? "Bonus kart" : "Məhsullar"}</dt><dd>{money(price.items)}</dd></div>}
            {kind !== "bonus" && price.items > 0 && <div><dt>Çatdırılma</dt><dd>{price.delivery ? money(price.delivery) : "Pulsuz"}</dd></div>}
            <div><dt>Açıqca</dt><dd>Pulsuz</dd></div>
            {mine && d.value.when && <div><dt>Vaxt</dt><dd>{d.value.when}</dd></div>}
          </dl>
          <button type="submit" form="hediyye" className={ui.btn} disabled={!DEMO}>{step && hidden ? "Ödənilmiş hədiyyəni göndər" : DEMO ? <><Icon name="lock" />Ödə <span>{money(price.total)}</span></> : "Onlayn ödəniş tezliklə"}</button>
          <p className={css.hint}>{kind === "bonus" ? "Ödənişdən sonra link alacaqsınız. Onu istədiyiniz yolla göndərin." : mine ? "Ödənişdən sonra açıqcanın linkini alacaqsınız. Hədiyyəni yazdığınız ünvana çatdıracağıq." : "Ödənişdən sonra link alacaqsınız. Çatdırılma ünvanını hədiyyəni alan şəxs özü yazır."}</p>
        </aside>
      </div>
      <SentList />

      {step && !hidden && (
        <Dialog title="Hədiyyənin ödənişi" onClose={close} wide>
          <div className={css.pay}>
            <h2>{paid?.what ?? what}</h2>
            {step === "odenis" && <CardForm sum={money(price.total)} onPaid={() => send({ present, card: shown, what, delivery: mine ? d.value : undefined })} />}
            {step === "gedir" && <p role="status">Hədiyyəniz hazırlanır…</p>}
            {(step === "alinmadi" || step === "yazilmadi") && paid && <><p className={ui.error} role="alert">{step === "alinmadi" ? "Ödəniş keçdi, amma hədiyyə yadda saxlanmadı. İnterneti yoxlayıb yenidən cəhd edin, təkrar ödəniş olmayacaq." : "Ödəniş keçdi, amma xidmətimiz hazırda hədiyyəni yadda saxlaya bilmir. Problem internetinizdə deyil. Sonra yenidən cəhd edin, təkrar ödəniş olmayacaq."}</p><button type="button" className={ui.btn} onClick={() => send(paid)}>Yenidən cəhd et</button></>}
          </div>
        </Dialog>
      )}
    </>
  );
}
