"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { pickAddress, saveAddress, useCart } from "@/lib/cartStore";
import { cities } from "@/lib/data";
import type { Address, Point } from "@/lib/order";
import { useDismiss } from "@/lib/useDismiss";
import AddressDialog from "./AddressDialog";
import BakuScene from "./BakuScene";
import Dialog from "./Dialog";
import Icon from "./Icon";
import PlaceList from "./PlaceList";
import css from "./PlaceDialog.module.css";
import ui from "./ui.module.css";

/** Bundan kobud yer (metr) kuryerə göstərilmir: kompüter çox vaxt yalnız rayonu bilir */
const EXACT = 150;
const KEY = "unvan";

/** Giriş etməyən və ünvanı olmayan qonaqdan ünvanı bir dəfə (hər vərəqdə) özü soruşur, giriş animasiyası bitəndən sonra */
export function useFirstAsk(wanted: boolean, open: () => void) {
  const latest = useRef(open);
  useEffect(() => { latest.current = open; });
  useEffect(() => {
    if (!wanted) return;
    try {
      if (sessionStorage.getItem(KEY)) return;
    } catch {
      // yaddaş bağlıdır: pəncərə hər açılışda görünəcək
    }
    const root = document.documentElement;
    const show = () => {
      if (root.dataset.intro) return;
      watch.disconnect();
      latest.current();
    };
    const watch = new MutationObserver(show);
    watch.observe(root, { attributeFilter: ["data-intro"] });
    show();
    return () => watch.disconnect();
  }, [wanted]);
}

/** Şəhər, küçə və bina. Mənzil, giriş və xəritədəki yer sifariş rəsmiləşdiriləndə soruşulur. */
function PlaceForm({ start, onClose }: { /** Əvvəlcədən seçilmiş şəhər */ start?: string; onClose: () => void }) {
  const { user, addresses, address } = useCart();
  // Qonağın bir ünvanı var, burada onu dəyişir. Hesabı olan isə həmişə yenisini əlavə edir.
  const place = user ? undefined : addresses.find((a) => a.id === address);
  const [city, setCity] = useState(start ?? place?.city ?? cities[0]);
  const [street, setStreet] = useState(place?.street ?? "");
  const [at, setAt] = useState<Point>();
  const [picking, setPicking] = useState(false);
  const [finding, setFinding] = useState(false);
  const [note, setNote] = useState("");
  const head = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const select = useRef<HTMLDivElement>(null);
  useDismiss(select, picking, () => setPicking(false));

  // Fokus başlıqdadır: telefonda klaviatura özü açılıb səhifəni örtməsin
  useEffect(() => head.current?.focus(), []);

  const text = street.trim();
  const title = place ? "Çatdırılma ünvanı" : "Yeni ünvan əlavə edin";

  const close = () => {
    try {
      sessionStorage.setItem(KEY, "1");
    } catch {
      // yaddaş bağlıdır
    }
    onClose();
  };

  const locate = () => {
    const lost = () => {
      setFinding(false);
      setNote("Dəqiq yeriniz tapılmadı. Küçəni və binanı yazın.");
      field.current?.focus();
    };
    if (!navigator.geolocation) return lost();
    setFinding(true);
    setNote("Yeriniz axtarılır…");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (coords.accuracy > EXACT) return lost();
        setFinding(false);
        setAt([coords.latitude, coords.longitude]);
        setNote("Yeriniz xəritədə qeyd olundu. İndi küçəni və binanı yazın.");
        field.current?.focus();
      },
      lost,
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const save = (e: FormEvent) => {
    e.preventDefault();
    if (text.length < 4) return;
    // Eyni ünvan ikinci dəfə siyahıya düşmür, sadəcə seçilir
    const same = addresses.find((a) => a.street === text && (a.city ?? cities[0]) === city);
    saveAddress({ flat: "", entrance: "", note: "", ...same, id: same?.id ?? place?.id, city, street: text, at: at ?? same?.at });
    close();
  };

  return (
    <Dialog title={title} onClose={close} wide="place">
      <form className={css.form} onSubmit={save} noValidate>
        <h2 ref={head} tabIndex={-1}>{title}</h2>

        <div
          ref={select}
          className={css.select}
          // Esc əvvəlcə siyahını bağlayır, pəncərəni yox
          onKeyDown={(e) => { if (e.key === "Escape" && picking) e.preventDefault(); }}
        >
          <button type="button" className={css.box} aria-expanded={picking} aria-controls="unvan-seher" onClick={() => setPicking(!picking)}>
            <span><small>Şəhər</small>{city}</span>
            <Icon name="down" className="caret" />
          </button>
          {picking && (
            <ul className="dropdown-panel" id="unvan-seher">
              {cities.map((c) => (
                <li key={c}><button type="button" aria-current={c === city || undefined} onClick={() => { setCity(c); setPicking(false); }}>{c}</button></li>
              ))}
            </ul>
          )}
        </div>

        <div className={css.box}>
          <input ref={field} id="unvan-yeni" value={street} onChange={(e) => setStreet(e.target.value)} placeholder=" " autoComplete="address-line1" maxLength={120} aria-describedby="unvan-izah" />
          <label htmlFor="unvan-yeni">Küçənin adı və nömrəsi</label>
          <button type="button" className={css.locate} onClick={locate} disabled={finding} data-on={at ? "" : undefined} aria-label="Yerimi tap" title="Yerimi tap"><Icon name="locate" /></button>
        </div>
        <p id="unvan-izah" className={css.note} role="status">{note}</p>

        <button type="submit" className={`${ui.btn} ${css.next}`} disabled={text.length < 4}>Davam edin</button>
      </form>
      <BakuScene />
    </Dialog>
  );
}

/** Başlıqdakı ünvan düyməsi: hesabın ünvanları varsa, onların siyahısı, yoxdursa, yeni ünvan forması */
export default function PlaceDialog({ onClose }: { onClose: () => void }) {
  const { user, addresses, address } = useCart();
  const [adding, setAdding] = useState<{ city?: string } | null>(user && addresses.length ? null : {});
  const [editing, setEditing] = useState<{ place: Address; /** Redaktədən əvvəl seçilmiş ünvan */ chosen: string } | null>(null);

  // Redaktə etmək seçmək deyil: əvvəlki seçim qalır
  if (editing) return <AddressDialog start={editing.place} onClose={() => { pickAddress(editing.chosen); setEditing(null); }} />;
  if (adding) return <PlaceForm start={adding.city} onClose={onClose} />;
  return <PlaceList onClose={onClose} onEdit={(place) => setEditing({ place, chosen: address })} onAdd={(city) => setAdding({ city })} />;
}
