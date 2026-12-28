import type { ReactNode } from "react";
import Icon from "./Icon";
import css from "./Toast.module.css";

/** Ekranın yuxarısından düşən bildiriş */
export default function Toast({ title, icon = "bell", children }: { title: string; icon?: string; children: ReactNode }) {
  return <div className={css.toast} role="alert"><i><Icon name={icon} /></i><p><small>{title}</small>{children}</p></div>;
}
