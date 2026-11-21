import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  // Фотографии пользователя показываются в высоком качестве — разрешаем уровни
  images: {
    qualities: [75, 85, 88, 90],
  },
};

export default nextConfig;
