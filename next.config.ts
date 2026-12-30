import type { NextConfig } from "next";

const keep = (dirs: string, seconds: number) => ({
  source: `/:dir(${dirs})/:file(.+\\.(?:webp|woff2|glb))`,
  headers: [{ key: "Cache-Control", value: `public, max-age=${seconds}, stale-while-revalidate=604800` }],
});

const nextConfig: NextConfig = {
  // Şəkillər artıq optimallaşdırılmış webp-dir, təkrar sıxılmasın
  images: { unoptimized: true },
  // public/ faylları standart olaraq max-age=0 ilə gedir: brauzer hər səhifədə hər şəkli yenidən soruşur.
  // Adlarında hash yoxdur, ona görə müddət qısadır: eyni adla dəyişən şəkil köhnə ziyarətçidə bir müddət əvvəlki kimi qala bilər.
  // İkinci sətirdəkilərin koordinatları koddadır (sprite, qatlar), şəkil koddan uzun müddət geri qalmasın.
  // Yerli serverdə keş yoxdur ki, dəyişdirilən şəkil dərhal görünsün.
  headers: async () => process.env.NODE_ENV !== "production" ? [] : [
    keep("foods|covers|recipes|brands|icons|fonts", 86400),
    keep("images|products|bits|heroes|qatlar|lomiozio|hediyye|reklam|oyun|modeller|kino", 3600),
  ],
};

export default nextConfig;
