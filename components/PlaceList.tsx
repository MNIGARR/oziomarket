"use client";

import { useEffect, useRef, useState } from "react";
import { pickAddress, useCart } from "@/lib/cartStore";
import { cities } from "@/lib/data";
import { addressText, labelIcon, labelOf, type Address } from "@/lib/order";
import Dialog from "./Dialog";
import Icon from "./Icon";
import css from "./PlaceList.module.css";

type Props = { onClose: () => void; onEdit: (a: Address) => void; /** city: yeni ünvanın şəhəri */ onAdd: (city?: string) => void };

/** Hesabın ünvanları: seçmək, redaktə etmək və yenisini əlavə etmək */
export default function PlaceList({ onClose, onEdit, onAdd }: Props) {
  const { addresses, address } = useCart();
  const [browsing, setBrowsing] = useState(false);
  const head = useRef<HTMLHeadingElement>(null);
  useEffect(() => head.current?.focus(), []);

  return (
    <Dialog title="Harada?" onClose={onClose} wide="place">
      <div className={css.list}>
        <h2 ref={head} tabIndex={-1}>Harada?</h2>
        <ul>
          {addresses.map((a) => {
            const on = a.id === address;
            const name = `${labelOf(a)}, ${addressText(a)}`;
            return (
              <li key={a.id} className={css.place} data-on={on ? "" : undefined}>
                <i><Icon name={labelIcon(a)} /></i>
                <p><b>{labelOf(a)}{on && <Icon name="check" />}</b>{addressText(a)}</p>
                <div>
                  <button type="button" onClick={() => onEdit(a)} aria-label={`Redaktə et: ${name}`}>Redaktə et</button>
                  <button type="button" onClick={() => { pickAddress(a.id); onClose(); }} aria-label={`Seçin: ${name}`} aria-pressed={on}>Seçin</button>
                </div>
              </li>
            );
          })}
        </ul>
        <button type="button" className={css.row} onClick={() => onAdd()}><Icon name="plus" />Yeni ünvan əlavə edin</button>
        <button type="button" className={css.row} aria-expanded={browsing} aria-controls="ozio-seherler" onClick={() => setBrowsing(!browsing)}><Icon name="list" />Bütün ozio şəhərlərini nəzərdən keçirin</button>
        {browsing && (
          <ul id="ozio-seherler" className={css.cities}>
            {cities.map((c) => <li key={c}><button type="button" onClick={() => onAdd(c)} aria-label={`${c}: yeni ünvan əlavə edin`}>{c}</button></li>)}
          </ul>
        )}
      </div>
    </Dialog>
  );
}
