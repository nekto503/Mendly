// Оптимизация загруженных фото для веба: ресайз + mozjpeg
import sharp from "sharp";
import { mkdirSync } from "fs";

mkdirSync("public/images", { recursive: true });

const jobs = [
  // Розовые шипы — hero главной страницы
  { src: "upload/pexels-shubhamdhage-37911479.jpg", out: "public/images/hero-spike.jpg", width: 1600 },
  // Цветное стекло — панель в ленте возможностей
  { src: "upload/eren-yildiz-4nOEURFLTcw-unsplash.jpg", out: "public/images/glass.jpg", width: 1400 },
  // Цветочный холм — баннер финала
  { src: "upload/894782.jfif", out: "public/images/flowers.jpg", width: 1600 },
  // Второй ракурс цветов — боковая панель модалки входа
  { src: "upload/pexels-shubhamdhage-37911398.jpg", out: "public/images/flowers-side.jpg", width: 900 },
];

for (const j of jobs) {
  await sharp(j.src)
    .resize({ width: j.width, withoutEnlargement: true })
    .jpeg({ quality: 72, progressive: true, mozjpeg: true })
    .toFile(j.out);
  console.log("готово:", j.out);
}
