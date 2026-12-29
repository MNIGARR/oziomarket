import Image from "next/image";
import photos from "@/lib/photos.json";

export const metadata = { title: "Şəkillərin müəllifləri – ozio" };

type Photo = { title: string; author: string; license: string; licenseUrl?: string; page: string };

/** Wikimedia və Flickr şəkillərinin lisenziyası müəllifin göstərilməsini tələb edir. Öz şəkillərinizi qoyanda siyahı da qısalır. */
export default function Page() {
  return (
    <main className="v-page">
      <h1>Şəkillərin müəllifləri</h1>
      <p className="c-lead">
        Aşağıdakı şəkillər Wikimedia Commons və Flickr-dandır, krossovkanın 3D modeli isə Khronos kitabxanasındandır. Onlar kəsilib, ölçüsü, bəzilərinin fonu, işığı və xırda detalları dəyişdirilib. Marka adları, loqolar və
        markaların öz məhsul şəkilləri sahiblərinə məxsusdur. Kateqoriya ikonlarının bir hissəsi Microsoft Fluent Emoji
        dəstindəndir, <a href="/icons/LICENSE.txt">MIT lisenziyası</a> ilə.
      </p>
      <ul className="c-list">
        {Object.entries(photos as Record<string, Photo>).map(([id, p]) => (
          <li key={id}>
            <Image src={id.includes("/") ? `/${id}.webp` : `/foods/${id}.webp`} alt="" width={96} height={72} />
            <p>
              <a href={p.page} target="_blank" rel="noreferrer">{p.title.replace(/\.\w+$/, "")}</a>
              <span>{p.author}, {p.licenseUrl ? <a href={p.licenseUrl} target="_blank" rel="noreferrer">{p.license}</a> : p.license}</span>
            </p>
          </li>
        ))}
      </ul>
    </main>
  );
}
