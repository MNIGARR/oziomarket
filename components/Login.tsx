"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { closeLogin, currentUser, logIn, newCode, openLogin, useLoginAsk } from "@/lib/accountStore";
import { keepGuestAddress, signUp, useCart } from "@/lib/cartStore";
import { shouldAsk } from "@/lib/courierStore";
import { keepGuestFavorites } from "@/lib/favStore";
import { phoneOf } from "@/lib/order";
import CourierOffer from "./CourierOffer";
import Dialog from "./Dialog";
import { Field } from "./Form";
import Icon from "./Icon";
import Toast from "./Toast";
import css from "./Login.module.css";
import ui from "./ui.module.css";

type Step = "nomre" | "kod" | "melumat" | "hazir";

/** Nömrə → kod → (hesab yoxdursa) məlumatlar. Giriş və qeydiyyat eyni yolla başlayır. onIn: daxil olub pəncərə bağlananda, fresh yeni hesabdır */
function LoginDialog({ next, onIn }: { next?: string; onIn: (name: string, fresh: boolean) => void }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("nomre");
  const [joining, setJoining] = useState(false);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [typed, setTyped] = useState("");
  // Qonaq ünvanını artıq yazıbsa, qeydiyyatda hazır gəlir
  const { addresses, address } = useCart();
  const [me, setMe] = useState({ name: "", age: "", street: addresses.find((a) => a.id === address)?.street ?? "" });
  const [errors, setErrors] = useState<Record<string, string>>({});

  // Hər addımda ilk xana (sonuncuda düymə) fokus alır
  useEffect(() => document.getElementById(`hesab-${step}`)?.focus(), [step]);

  const go = (to: Step) => { setErrors({}); setStep(to); };
  const leave = (href?: string) => {
    closeLogin();
    const user = currentUser();
    if (user) onIn(user.name, step === "hazir");
    if (href) router.push(href);
  };

  const sendCode = () => {
    setTyped("");
    setErrors({});
    // Eyni kod təkrar düşsə, bildiriş yenidən görünməzdi
    setCode((old) => { let fresh = newCode(); while (fresh === old) fresh = newCode(); return fresh; });
  };
  const askCode = () => {
    const tel = phoneOf(phone);
    if (!tel) return setErrors({ nomre: "Nömrəni belə yazın: 050 123 45 67." });
    setPhone(tel);
    sendCode();
    setStep("kod");
  };
  const checkCode = (value: string) => {
    if (value !== code) return setErrors({ kod: "Kod düzgün deyil. Bildirişdəki 4 rəqəmi yazın." });
    const user = logIn(phone);
    if (!user) return go("melumat");
    keepGuestFavorites();
    keepGuestAddress();
    leave(next);
  };
  const finish = () => {
    const name = me.name.trim();
    const street = me.street.trim();
    const age = Number(me.age);
    const bad: Record<string, string> = {};
    if (name.length < 2) bad.melumat = "Adınızı yazın.";
    if (!Number.isInteger(age) || age < 1 || age > 120) bad.yas = "Yaşınızı düzgün yazın, məsələn: 28.";
    if (street.length < 4) bad.unvan = "Küçəni və binanı yazın, məsələn: Nizami küçəsi 12.";
    setErrors(bad);
    const first = Object.keys(bad)[0];
    if (first) return document.getElementById(`hesab-${first}`)?.focus();
    signUp({ phone, name, age }, street);
    keepGuestFavorites();
    go("hazir");
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (step === "nomre") askCode();
    if (step === "kod") checkCode(typed);
    if (step === "melumat") finish();
  };
  const put = (key: keyof typeof me) => (e: { target: { value: string } }) => setMe({ ...me, [key]: e.target.value });

  return (
    <Dialog title={joining || step === "melumat" || step === "hazir" ? "Qeydiyyat" : "Giriş"} onClose={() => leave()}>
      {step === "kod" && <Toast key={code} title="SMS, ozio">Təsdiq kodunuz: <b>{code}</b></Toast>}
      <form className={css.form} onSubmit={submit} noValidate>
        {step === "nomre" && (
          <>
            <h2>{joining ? "Qeydiyyatdan keçin" : "Hesabınıza daxil olun"}</h2>
            <p>Mobil nömrənizi yazın, təsdiq kodu göndərək.</p>
            <Field id="hesab-nomre" label="Mobil nömrə" type="tel" inputMode="tel" autoComplete="tel" placeholder="050 123 45 67" value={phone} onChange={(e) => setPhone(e.target.value)} error={errors.nomre} />
            <button type="submit" className={ui.btn}>Kod göndər</button>
            <div className={css.row}>
              <p>{joining ? "Hesabınız var?" : "Hesabınız yoxdur?"}</p>
              <button type="button" className={ui.link} onClick={() => { setJoining(!joining); setErrors({}); }}>{joining ? "Daxil ol" : "Qeydiyyatdan keç"}</button>
            </div>
          </>
        )}
        {step === "kod" && (
          <>
            <h2>Kodu yazın</h2>
            <p>{phone} nömrəsinə 4 rəqəmli kod göndərildi.</p>
            <Field
              id="hesab-kod" label="Təsdiq kodu" inputMode="numeric" autoComplete="one-time-code" maxLength={4} value={typed} error={errors.kod}
              onChange={(e) => {
                const value = e.target.value.replace(/\D/g, "");
                setTyped(value);
                setErrors({});
                if (value.length === 4) checkCode(value);
              }}
            />
            <button type="submit" className={ui.btn}>Təsdiqlə</button>
            <div className={css.row}>
              <button type="button" className={ui.link} onClick={sendCode}>Kodu yenidən göndər</button>
              <button type="button" className={ui.link} onClick={() => go("nomre")}>Nömrəni dəyiş</button>
            </div>
            <p className={css.note}>Nümunə rejimi: real SMS göndərilmir, kod ekranın yuxarısındakı bildirişdə görünür.</p>
          </>
        )}
        {step === "melumat" && (
          <>
            <h2>Qeydiyyatı tamamlayın</h2>
            <p>{joining ? "Nömrəniz təsdiqləndi." : "Nömrəniz təsdiqləndi, amma bu nömrə ilə hesab yoxdur."} Adınızı, yaşınızı və ünvanınızı yazın.</p>
            <Field id="hesab-melumat" label="Ad" autoComplete="name" value={me.name} onChange={put("name")} error={errors.melumat} />
            <Field id="hesab-yas" label="Yaş" inputMode="numeric" maxLength={3} value={me.age} onChange={put("age")} error={errors.yas} />
            <Field id="hesab-unvan" label="Çatdırılma ünvanı" autoComplete="street-address" placeholder="Nizami küçəsi 12, mənzil 5" value={me.street} onChange={put("street")} error={errors.unvan} />
            <button type="submit" className={ui.btn}>Qeydiyyatı tamamla</button>
          </>
        )}
        {step === "hazir" && (
          <>
            <span className={css.done}><Icon name="check" /></span>
            <h2>Qeydiyyat uğurla tamamlandı</h2>
            <p>Xoş gəldiniz, {me.name.trim()}! Verdiyiniz sifarişlər “Sifarişlərim” bölməsində görünəcək.</p>
            <button type="button" id="hesab-hazir" className={ui.btn} onClick={() => leave(next)}>{next === "/odenis" ? "Sifarişə davam et" : "Davam et"}</button>
          </>
        )}
      </form>
    </Dialog>
  );
}

/** Başlıqda bir dəfə qoyulur, openLogin() ilə açılır */
export default function Login() {
  const ask = useLoginAsk();
  const [hello, setHello] = useState("");
  /** Kuryerlik təklifi göstərilən istifadəçinin adı */
  const [offer, setOffer] = useState("");
  useEffect(() => {
    if (!hello) return;
    const timer = setTimeout(() => setHello(""), 4000);
    return () => clearTimeout(timer);
  }, [hello]);
  const greet = (name: string, fresh: boolean) => {
    // Sifarişi yarımçıq qoyub gələnə təklif mane olmasın, növbəti girişdə görəcək
    const path = location.pathname;
    if (!ask?.next && path !== "/kuryer" && !path.startsWith("/odenis") && shouldAsk()) setOffer(name);
    else if (!fresh) setHello(name);
  };
  return (
    <>
      {ask && <LoginDialog next={ask.next} onIn={greet} />}
      {offer && <CourierOffer name={offer} onClose={() => setOffer("")} />}
      {hello && createPortal(<Toast title="Daxil oldunuz">Xoş gəldiniz, <b>{hello}</b>!</Toast>, document.body)}
    </>
  );
}

/** Giriş tələb edən səhifələrdə məzmunun yerinə */
export const LoginGate = ({ text }: { text: string }) => (
  <div className={ui.empty}>
    <p>{text}</p>
    <button type="button" className={ui.btn} onClick={() => openLogin()}>Daxil ol və ya qeydiyyatdan keç</button>
  </div>
);
