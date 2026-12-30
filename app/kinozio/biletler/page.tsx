import KinoTickets from "@/components/KinoTickets";
import css from "@/components/Kinozio.module.css";

export const metadata = { title: "Kino biletlərim – ozio" };

/** ?yeni=: indicə alınmış bilet */
export default async function Page({ searchParams }: PageProps<"/kinozio/biletler">) {
  const { yeni } = await searchParams;
  return (
    <main className={`v-page ${css.page}`}>
      <h1>Kino biletlərim</h1>
      <KinoTickets fresh={typeof yeni === "string" ? yeni : ""} />
    </main>
  );
}
