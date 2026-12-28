import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import ClickFx from "@/components/ClickFx";
import Header from "@/components/Header";
import Intro from "@/components/Intro";
import { introScript } from "@/lib/introScript";
import "./globals.css";
import "./venues.css";
import "./discovery.css";
import "./fx.css";

export const metadata: Metadata = {
  title: "ozio – Nə axtarsan, ozio-da!",
  description:
    "Alış-veriş, yemək, orqanik məhsullar, sürətli çatdırılma və reseptlər — hamısı bir ünvanda, sevdiklərinizlə birlikdə!",
};

export const viewport: Viewport = { themeColor: "#1c1217" };

/* Seçilmiş temanı səhifə çəkilməmişdən əvvəl tətbiq edir ki, rəng "sıçramasın" */
const themeScript = `try{if(localStorage.getItem("theme")==="light")document.documentElement.dataset.theme="light"}catch(e){}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="az" data-theme="dark" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <script dangerouslySetInnerHTML={{ __html: introScript }} />
      </head>
      <body>
        <Intro />
        <ClickFx />
        <div className="page">
          <Header />
          {children}
          <footer className="footer"><Link href="/sekiller">Şəkillərin müəllifləri</Link></footer>
        </div>
      </body>
    </html>
  );
}
