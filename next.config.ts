import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Şəkillər artıq optimallaşdırılmış webp-dir, təkrar sıxılmasın
  images: { unoptimized: true },
};

export default nextConfig;
