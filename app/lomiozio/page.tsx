import Lomiozio from "@/components/Lomiozio";
import css from "@/components/Lomiozio.module.css";

export const metadata = { title: "Lomiozio – ozio" };

export default function Page() {
  return (
    <main className="v-page">
      <h1>Lomiozio</h1>
      <p className={css.lead}>Limon və kartof yetişdirin, hər yığımdan 1 kq pulsuz səbətinizə düşsün.</p>
      <Lomiozio />
    </main>
  );
}
