"use client";

import dynamic from "next/dynamic";
import type { Item } from "@/lib/catalog";
import { tableOf } from "./ItemPhoto";
import css from "./TableView.module.css";

const TableView = dynamic(() => import("./TableView"), { ssr: false });

/** QR koddan açılan səhifənin 3D hissəsi */
export default function TablePage({ item, chosen }: { item: Item; chosen: string[] }) {
  const food = tableOf(item, chosen);
  return <div className={css.page}>{food ? <TableView item={item} chosen={chosen} food={food} /> : <p className={css.info}>Bu məhsulun 3D görünüşü hələ yoxdur.</p>}</div>;
}
