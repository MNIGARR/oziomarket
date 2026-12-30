"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { openLogin } from "@/lib/accountStore";
import { advanceJob, joinCouriers, nextJob, setCourierMode, skipJob, useCourier, type Courier } from "@/lib/courierStore";
import { MIN_AGE, PAY, kmText, monthly, payFor, vehicleOf, vehicles, type Job, type VehicleId } from "@/lib/courierWork";
import { money } from "@/lib/format";
import { DEMO } from "@/lib/heroes";
import { dateText } from "@/lib/order";
import { venueOf } from "@/lib/venues";
import Icon from "./Icon";
import css from "./Courier.module.css";
import ui from "./ui.module.css";

const payRule = `Hər çatdırılma üçün ${money(PAY.order)}, üstəgəl hər kilometr üçün ${money(PAY.km)}.`;

const perks = [
  { icon: "coins", text: "Sabit qazanc" },
  { icon: "calendar", text: "Elastik iş qrafiki" },
  { icon: "bolt", text: "Sürətli ödəniş" },
  { icon: "headset", text: "Daimi dəstək" },
];

const steps = [
  { icon: "phone-check", title: "Qeydiyyatdan keçin", text: "Sadə və sürətli qeydiyyat" },
  { icon: "document", title: "Sənədlərinizi təsdiqləyin", text: "Qısa müddətdə aktiv edin" },
  { icon: "moped", title: "Sifarişləri çatdırın", text: "İstədiyiniz vaxt işləyin" },
  { icon: "wallet", title: "Qazanc əldə edin", text: "Hər çatdırılmadan gəlir qazanın" },
];

function VehiclePick({ name, value, onChange }: { name: string; value: VehicleId; onChange: (v: VehicleId) => void }) {
  return (
    <fieldset className={css.vehicles}>
      <legend>Necə çatdıracaqsınız?</legend>
      {vehicles.map((v) => (
        <label key={v.id}><input type="radio" name={name} checked={value === v.id} onChange={() => onChange(v.id)} /><span><Icon name={v.icon} />{v.name}</span></label>
      ))}
    </fieldset>
  );
}

function Range({ id, label, unit, value, max, onChange }: { id: string; label: string; unit: string; value: number; max: number; onChange: (n: number) => void }) {
  return (
    <div className={css.range}>
      <label htmlFor={id}>{label}</label>
      <output htmlFor={id}>{value} {unit}</output>
      <input id={id} type="range" min={1} max={max} value={value} aria-valuetext={`${value} ${unit}`} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

/** /kuryer: iş, qazanc, tələblər və qeydiyyat. Hamıya açıqdır, kuryer olan buradan öz səhifəsinə keçir. */
export default function CourierPage() {
  const { ready, user, courier } = useCourier();
  const router = useRouter();
  const [vehicle, setVehicle] = useState<VehicleId>("moped");
  const [hours, setHours] = useState(4);
  const [days, setDays] = useState(5);
  const [licence, setLicence] = useState(false);
  const [error, setError] = useState("");
  const v = vehicleOf(vehicle)!;
  const young = !!user && user.age < MIN_AGE;

  const pickVehicle = (id: VehicleId) => { setVehicle(id); setError(""); };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (v.licence && !licence) {
      setError("Bu nəqliyyat vasitəsi üçün sürücülük vəsiqəsi lazımdır. Vəsiqəniz varsa, bunu qeyd edin.");
      return document.getElementById("kuryer-vesiqe")?.focus();
    }
    joinCouriers(vehicle);
    router.push("/kuryer/rejim");
  };

  return (
    <main>
      <section className={css.hero}>
        <img className={css.photo} src="/images/kuryer-hero.webp" alt="Mopeddə gülümsəyən ozio kuryeri, arxada Bakı teleqülləsi və Alov qüllələri" width={1600} height={573} fetchPriority="high" />
        <div className={css.intro}>
          <h1>
            Ozio kuryeri <strong>olun!</strong>
            <svg viewBox="0 0 330 110" aria-hidden="true"><path d="M20 101C80 88 150 87 228 92" /><path d="M256 52l18-24M266 70l30-15M270 88l28 2" /></svg>
          </h1>
          <p>Sifarişləri çatdırın, hər çatdırılmadan qazanın. Kuryer rejimini istədiyiniz vaxt aktivləşdirib söndürə bilərsiniz.</p>
          {courier
            ? <Link className={css.cta} href="/kuryer/rejim">Kuryer səhifəm<Icon name="arrow" /></Link>
            : <a className={css.cta} href="#qeydiyyat">Qeydiyyatdan keç<Icon name="arrow" /></a>}
        </div>
        <ul className={css.perks}>
          {perks.map((p) => <li key={p.text}><span><Icon name={p.icon} /></span>{p.text}</li>)}
        </ul>
      </section>

      <section className={css.how} aria-labelledby="nece-basliq">
        <h2 id="nece-basliq">Kuryer necə&nbsp;işləyir?<svg viewBox="0 0 170 18" aria-hidden="true"><path d="M3 15C50 4 110 2 167 6" /></svg></h2>
        <ol>
          {steps.map((s) => <li key={s.title}><Icon name={s.icon} /><h3>{s.title}</h3><p>{s.text}</p></li>)}
        </ol>
      </section>

      <div className={`v-page ${css.cols}`}>
        <section className={`${ui.panel} ${css.stack}`} aria-labelledby="qazanc-basliq">
          <h2 id="qazanc-basliq">Nə qədər qazanmaq olar?</h2>
          <VehiclePick name="hesab-neqliyyat" value={vehicle} onChange={pickVehicle} />
          <Range id="kuryer-saat" label="Gündə" unit="saat" value={hours} max={10} onChange={setHours} />
          <Range id="kuryer-gun" label="Həftədə" unit="gün" value={days} max={7} onChange={setDays} />
          <p className={css.sum} aria-live="polite">Ayda təxminən <b>{money(monthly(v, hours, days))}</b></p>
          <p className={css.note}>
            {payRule} Hesablama belə aparılıb: saatda {v.perHour} sifariş, orta məsafə {kmText(v.km)} (bir çatdırılma {money(payFor(v.km))}), ayda 4 həftə.
            {DEMO && " Tariflər nümunədir."}
          </p>
        </section>

        <section className={`${ui.panel} ${css.stack}`} id="qeydiyyat" aria-labelledby="qeyd-basliq">
          <h2 id="qeyd-basliq">Kuryer kimi qeydiyyat</h2>
          <ul className={css.needs}>
            <li><Icon name="check" />Ən azı {MIN_AGE} yaş</li>
            <li><Icon name="check" />Ozio hesabı və internetə qoşulan telefon</li>
            <li><Icon name="check" />Moped və avtomobil üçün sürücülük vəsiqəsi</li>
          </ul>
          {!ready ? null : courier ? (
            <>
              <p><b>Siz artıq kuryersiniz.</b> Kuryer rejimi {courier.on ? "aktivdir" : "söndürülüb"}. Sifarişlər və qazancınız öz səhifənizdədir.</p>
              <Link className={ui.btn} href="/kuryer/rejim">Kuryer səhifəmə keç</Link>
            </>
          ) : !user ? (
            <>
              <p>Əvvəlcə hesabınıza daxil olun. Hesabınız yoxdursa, elə orada yarada bilərsiniz.</p>
              <button type="button" className={ui.btn} onClick={() => openLogin("/kuryer")}>Daxil ol və davam et</button>
            </>
          ) : young ? (
            <p className={ui.error}>Hesabınızda yaşınız {user.age} göstərilib. Kuryer olmaq üçün ən azı {MIN_AGE} yaşınız olmalıdır.</p>
          ) : (
            <form className={css.stack} onSubmit={submit} noValidate>
              <p className={css.me}><Icon name="user" /><span><b>{user.name}</b>{user.phone}</span></p>
              <VehiclePick name="qeyd-neqliyyat" value={vehicle} onChange={pickVehicle} />
              {v.licence && (
                <div>
                  <label className={css.check}>
                    <input id="kuryer-vesiqe" type="checkbox" checked={licence} aria-invalid={error ? true : undefined} aria-describedby={error ? "kuryer-xeta" : undefined} onChange={(e) => { setLicence(e.target.checked); setError(""); }} />
                    Sürücülük vəsiqəm var
                  </label>
                  {error && <p id="kuryer-xeta" className={ui.error} role="alert">{error}</p>}
                </div>
              )}
              <button type="submit" className={ui.btn}>Kuryer rejimini aktivləşdir</button>
              {DEMO && <p className={css.note}>Nümunə rejimi: sənədlər yoxlanmır, qeydiyyat yalnız bu brauzerdə saxlanır.</p>}
            </form>
          )}
        </section>
      </div>
    </main>
  );
}

const jobText: Record<Job["step"], { title: string; button: string }> = {
  teklif: { title: "Yeni sifariş", button: "Qəbul et" },
  goturulur: { title: "Sifarişi məkandan götürün", button: "Sifarişi götürdüm" },
  yolda: { title: "Sifarişi müştəriyə çatdırın", button: "Çatdırdım" },
};

function JobCard({ job }: { job: Job }) {
  const v = venueOf(job.venue)!;
  const { title, button } = jobText[job.step];
  return (
    <section className={`${ui.panel} ${css.job}`} aria-labelledby="is-adi">
      <h2 id="is-adi" aria-live="polite">{title}</h2>
      <ol className={css.route}>
        <li data-now={job.step === "goturulur" || undefined}><Icon name={v.kind === "restoran" ? "fork" : "bag"} /><span><small>Haradan</small><b>{v.name}</b></span></li>
        <li data-now={job.step === "yolda" || undefined}><Icon name="pin" /><span><small>Hara</small><b>{job.street}</b></span></li>
      </ol>
      <p className={css.pay}><b>{money(job.pay)}</b>{kmText(job.km)}</p>
      <div className={css.buttons}>
        <button type="button" className={ui.btn} onClick={() => advanceJob(job.id)}>{button}</button>
        {job.step === "teklif" && <button type="button" className={ui.ghost} onClick={skipJob}>Ötür</button>}
      </div>
    </section>
  );
}

const DAY = 864e5;
/** Bakı vaxtı ilə günün nömrəsi */
const dayOf = (at: number) => Math.floor((at + 4 * 3600e3) / DAY);

/** Kuryerin öz səhifəsi: rejim, sifarişlər və qazanc */
function Work({ courier: { on, job, done, vehicle } }: { courier: Courier }) {
  const v = vehicleOf(vehicle)!;
  // Növbəti təklif bir az sonra gəlir
  useEffect(() => {
    if (!on || job) return;
    const timer = setTimeout(nextJob, 2500);
    return () => clearTimeout(timer);
  }, [on, job]);

  const today = done.filter((d) => dayOf(d.at) === dayOf(Date.now()));
  const sum = (list: typeof done) => money(list.reduce((n, d) => n + d.pay, 0));
  const busy = !!job && job.step !== "teklif";

  return (
    <main className={`v-page ${css.own}`}>
      <h1>Kuryer səhifəsi</h1>
      <div className={css.mode} data-on={on || undefined}>
        <Icon name={v.icon} />
        <p><b>{on ? "Kuryer rejimi aktivdir" : "Kuryer rejimi söndürülüb"}</b>{on ? "Yaxınlıqdakı sifarişlər sizə təklif olunur." : busy ? "Başladığınız sifarişi tamamlayın, yenisi gəlməyəcək." : "Sifariş almaq üçün rejimi aktivləşdirin."}</p>
        <button type="button" role="switch" aria-checked={on} aria-label="Kuryer rejimi" onClick={() => setCourierMode(!on)}><i /></button>
      </div>

      <dl className={css.stats}>
        <div><dt>Bu gün</dt><dd>{sum(today)}</dd><dd>{today.length} çatdırılma</dd></div>
        <div><dt>Ümumi qazanc</dt><dd>{sum(done)}</dd><dd>{done.length} çatdırılma</dd></div>
      </dl>

      {job ? <JobCard key={job.id} job={job} /> : on && <p className={css.wait} role="status"><Icon name="moped" />{DEMO ? "Sifariş axtarılır…" : "Hələ sifariş yoxdur."}</p>}

      <section className={css.block} aria-labelledby="tarixce-basliq">
        <h2 id="tarixce-basliq">Çatdırdığınız sifarişlər</h2>
        {done.length ? (
          <ul className={css.done}>
            {done.slice(0, 20).map((d) => (
              <li key={d.id}><span><b>{venueOf(d.venue)!.name}</b>{d.street} · {kmText(d.km)}<small>{dateText(d.at)}</small></span><b>+{money(d.pay)}</b></li>
            ))}
          </ul>
        ) : <p className={css.note}>Hələ sifariş çatdırmamısınız. {payRule}</p>}
      </section>
      {DEMO && <p className={css.note}>Nümunə rejimi: sifarişlər və qazanc real deyil, yalnız bu brauzerdə saxlanır.</p>}
    </main>
  );
}

/** /kuryer/rejim: qeydiyyatdan keçməyən tanıtım səhifəsinə qayıdır */
export function CourierWork() {
  const { ready, courier } = useCourier();
  const router = useRouter();
  const stranger = ready && !courier;
  useEffect(() => { if (stranger) router.replace("/kuryer"); }, [stranger, router]);
  return courier ? <Work courier={courier} /> : <main className="v-page" />;
}
