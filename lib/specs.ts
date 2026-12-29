/**
 * Müqayisə cədvəlindəki texniki göstəricilər (components/Compare.tsx, lib/compareServer.ts). Uydurma deyil:
 * istehsalçının səhifəsindən və Vikipediyadan götürülüb. Mənbədə tapılmayan göstərici yazılmır, cədvəldə "göstərilməyib" çıxır.
 */
export const specRows = ["Ekran", "Prosessor", "Operativ yaddaş", "Daxili yaddaş", "Əsas kamera", "Ön kamera", "Batareya", "Şarj", "Suya davamlılıq", "Çəki", "Qalınlıq", "USB sürəti", "Yenilənmə"] as const;
type Specs = Partial<Record<(typeof specRows)[number], string>>;

export const specs: Record<string, Specs> = {
  "ispace.iphone-17": {
    "Ekran": "6,3 düym OLED, 120 Hz, 3000 nit", "Prosessor": "Apple A19", "Operativ yaddaş": "8 GB", "Daxili yaddaş": "256 GB",
    "Əsas kamera": "48 MP əsas + 48 MP ultrageniş bucaq", "Ön kamera": "18 MP", "Batareya": "3692 mAh", "Şarj": "20 dəqiqəyə 50%",
    "Suya davamlılıq": "IP68", "Çəki": "177 q", "Qalınlıq": "7,95 mm", "USB sürəti": "USB 2",
  },
  "ispace.iphone-17-pro": {
    "Ekran": "6,3 düym OLED, 120 Hz, 3000 nit", "Prosessor": "Apple A19 Pro", "Operativ yaddaş": "12 GB", "Daxili yaddaş": "256 GB",
    "Əsas kamera": "48 MP əsas + 48 MP ultrageniş bucaq + 48 MP telefoto, 4x optik zum", "Ön kamera": "18 MP", "Batareya": "3988 mAh", "Şarj": "20 dəqiqəyə 50%",
    "Suya davamlılıq": "IP68", "Çəki": "206 q", "Qalınlıq": "8,75 mm", "USB sürəti": "10 Gbit/s",
  },
  "ispace.iphone-air": {
    "Ekran": "6,5 düym OLED, 120 Hz, 3000 nit", "Prosessor": "Apple A19 Pro", "Operativ yaddaş": "12 GB", "Daxili yaddaş": "256 GB",
    "Əsas kamera": "Bir kamera: 48 MP", "Ön kamera": "18 MP", "Batareya": "3149 mAh", "Şarj": "30 dəqiqəyə 50%",
    "Suya davamlılıq": "IP68", "Çəki": "165 q", "Qalınlıq": "5,64 mm", "USB sürəti": "USB 2",
  },
  "ispace.galaxy-s26-ultra": {
    "Ekran": "6,9 düym, 120 Hz, 2600 nit", "Prosessor": "Snapdragon 8 Elite Gen 5", "Operativ yaddaş": "12 GB", "Daxili yaddaş": "256 GB",
    "Əsas kamera": "200 MP əsas + 50 MP ultrageniş bucaq + 10 MP (3x) + 50 MP (5x) telefoto", "Ön kamera": "12 MP", "Batareya": "5000 mAh", "Şarj": "60 Vt kabellə, 25 Vt simsiz",
    "Suya davamlılıq": "IP68", "Çəki": "214 q", "Qalınlıq": "7,9 mm", "Yenilənmə": "7 il",
  },
  "ispace.galaxy-a56": {
    "Ekran": "6,7 düym, 120 Hz, 1900 nit", "Prosessor": "Exynos 1580", "Operativ yaddaş": "8 GB", "Daxili yaddaş": "128 GB",
    "Əsas kamera": "50 MP əsas + 12 MP ultrageniş bucaq + 5 MP makro", "Ön kamera": "12 MP", "Batareya": "5000 mAh", "Şarj": "45 Vt kabellə",
    "Suya davamlılıq": "IP67", "Çəki": "198 q", "Qalınlıq": "7,4 mm", "Yenilənmə": "6 il",
  },
  "ispace.pixel-10": {
    "Ekran": "6,3 düym, 120 Hz, 3000 nit", "Prosessor": "Google Tensor G5", "Operativ yaddaş": "12 GB", "Daxili yaddaş": "128 GB",
    "Əsas kamera": "48 MP əsas + 13 MP ultrageniş bucaq + 10,8 MP telefoto, 5x optik zum", "Ön kamera": "10,5 MP", "Batareya": "4970 mAh", "Şarj": "29 Vt kabellə, 15 Vt simsiz",
    "Suya davamlılıq": "IP68", "Çəki": "204 q", "Qalınlıq": "8,6 mm", "Yenilənmə": "7 il",
  },
};
