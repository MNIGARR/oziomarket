import Banner from "@/components/Banner";
import Benefits from "@/components/Benefits";
import Categories from "@/components/Categories";
import Discovery from "@/components/Discovery";
import GiftBand from "@/components/GiftBand";
import Hero from "@/components/Hero";
import HeroesHead from "@/components/HeroesHead";
import IdleAd from "@/components/IdleAd";
import KinoBand from "@/components/KinoBand";
import LomiozioCard from "@/components/LomiozioCard";
import Services from "@/components/Services";
import heroes from "@/components/Heroes.module.css";
import lomiozio from "@/components/Lomiozio.module.css";

export default function Home() {
  return (
    <main>
      <Hero />
      <Services />
      <div className="middle">
        <Categories />
        <Banner />
      </div>
      <section className={`${heroes.home} ${lomiozio.row}`} aria-label="Qəhrəmanlar, Lomiozio və hədiyyələr">
        <HeroesHead home />
        <LomiozioCard />
        <GiftBand />
      </section>
      <KinoBand />
      <Discovery />
      <Benefits />
      <IdleAd />
    </main>
  );
}
