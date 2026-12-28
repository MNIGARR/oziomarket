import Image from "next/image";

export default function Banner() {
  return (
    <aside className="banner">
      <Image src="/images/banner.webp" alt="" fill />
      <p>
        Hər evə <br />
        isti ovqat, <br />
        hər sifarişdə <br />
        qayğı!
      </p>
      <svg className="banner-heart" viewBox="0 0 84 58" aria-hidden="true">
        <path d="M5 45c14 0 34-14 38-30C46 3 34 1 26 14 22 4 6 4 5 18c-1 13 12 20 22 24 6 10 16 14 28 10 10-4 16-14 27-13" />
      </svg>
    </aside>
  );
}
