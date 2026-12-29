import { persist } from "./persist";

/** Lomiozio: müştərinin dibçəyin arxasına qoyduğu şəkil (data URL, boşdursa, Bakı mənzərəsi). Serverə getmir, bu brauzerdə saxlanır. */
const KEY = "ozio-lomiozio-fon";
const { set, use } = persist<{ photo: string }>(KEY, { photo: "" }, ({ photo }) => ({
  photo: typeof photo === "string" && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(photo) ? photo : "",
}));

export const useBackdrop = use;
export const clearBackdrop = () => set({ photo: "" });

/** failed: şəkil açılmadı, köhnə fon qalır. unsaved: yaddaş doludur və ya bağlıdır, şəkil səhifə bağlananda itəcək. */
export async function setBackdrop(file: File): Promise<"saved" | "unsaved" | "failed"> {
  const photo = await import("./photo").then((m) => m.shrinkPhoto(file)).catch(() => null);
  if (!photo) return "failed";
  set({ photo });
  try {
    return localStorage.getItem(KEY)?.includes(photo) ? "saved" : "unsaved";
  } catch {
    return "unsaved";
  }
}
