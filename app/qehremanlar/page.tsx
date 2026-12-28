import Heroes from "@/components/Heroes";
import HeroesHead from "@/components/HeroesHead";

export const metadata = { title: "Qəhrəmanlar – ozio" };

export default function Page() {
  return (
    <main className="v-page">
      <HeroesHead />
      <Heroes />
    </main>
  );
}
