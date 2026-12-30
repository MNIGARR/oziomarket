import GiftResult from "@/components/GiftSent";

/** Hədiyyə ödənildikdən sonra açılır (GiftMaker) */
export const metadata = { title: "Hədiyyəniz hazırdır – ozio", robots: { index: false, follow: false } };

export default async function Page({ searchParams }: PageProps<"/hediyye/netice">) {
  const { id } = await searchParams;
  return <GiftResult id={typeof id === "string" ? id : ""} />;
}
