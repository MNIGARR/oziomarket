"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, type FormEvent } from "react";
import { suggest } from "@/lib/suggest";
import { useDismiss } from "@/lib/useDismiss";
import Icon from "./Icon";
import SmartLink from "./SmartLink";

export default function SearchForm({ defaultValue = "" }: { defaultValue?: string }) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(defaultValue);
  const [open, setOpen] = useState(false);

  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const results = suggest(query);
  const showPanel = open && query.trim() !== "";

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) {
      inputRef.current?.focus();
    } else {
      setOpen(false);
      router.push(`/axtar?q=${encodeURIComponent(query.trim())}`);
    }
  };

  return (
    <form className="search" role="search" autoComplete="off" ref={ref} onSubmit={onSubmit}>
      <Icon name="search" />
      <input
        ref={inputRef}
        type="search"
        name="q"
        enterKeyHint="search"
        aria-label="Axtarış"
        placeholder="Məhsul, restoran və ya kateqoriya axtarın..."
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
      />
      {showPanel && (
        <ul className="dropdown-panel suggest">
          {results.map((r) => (
            <li key={r.href + r.name}>
              <SmartLink href={r.href} onClick={close}>{r.name}<small>{r.note}</small></SmartLink>
            </li>
          ))}
          <li>
            <SmartLink href={`/axtar?q=${encodeURIComponent(query.trim())}&ai=1`} onClick={close}><Icon name="sparkle" />Süni intellektlə axtar</SmartLink>
          </li>
          <li>
            <button type="submit">“{query.trim()}” məhsullarda axtar</button>
          </li>
        </ul>
      )}
    </form>
  );
}
