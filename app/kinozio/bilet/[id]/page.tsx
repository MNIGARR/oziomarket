import Link from "next/link";
import { notFound } from "next/navigation";
import HallPicker from "@/components/HallPicker";
import Icon from "@/components/Icon";
import css from "@/components/Kinozio.module.css";
import { showOf } from "@/lib/kinozio";

export const metadata = { title: "Yer seçimi – Kinozio" };

export default async function Page({ params }: PageProps<"/kinozio/bilet/[id]">) {
  const show = showOf((await params).id);
  if (!show) notFound();
  return (
    <main className={`v-page ${css.page}`}>
      <Link className="m-back" href={`/kinozio/film/${show.film.id}?mekan=${show.place.id}`}><Icon name="arrow" />{show.film.title}</Link>
      <HallPicker id={show.id} />
    </main>
  );
}
