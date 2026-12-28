import CardPayment from "@/components/CardPayment";

export const metadata = { title: "Kartla ödəniş – ozio" };

export default async function Page({ searchParams }: PageProps<"/odenis/kart">) {
  const { no } = await searchParams;
  return <CardPayment nos={typeof no === "string" ? no.split(",") : []} />;
}
