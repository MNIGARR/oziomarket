import { MAX_PHOTO } from "./gifts";

/** Seçilmiş şəkli kiçildib JPEG edir. Çəkildiyi yer kimi gizli məlumatlar (EXIF) da silinir. Şəkil açılmırsa, null. */
export async function shrinkPhoto(file: File): Promise<string | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    for (const side of [1000, 800, 600, 400]) {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * k));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * k));
      const c = canvas.getContext("2d")!;
      // Şəffaf PNG-nin fonu qara olmasın
      c.fillStyle = "#fff";
      c.fillRect(0, 0, canvas.width, canvas.height);
      c.drawImage(img, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL("image/jpeg", 0.84);
      if (data.length <= MAX_PHOTO) return data;
    }
    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}
