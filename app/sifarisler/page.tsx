import { OrderList } from "@/components/Orders";

export const metadata = { title: "Sifarişlərim – ozio" };

export default async function Page({ searchParams }: PageProps<"/sifarisler">) {
  const { yeni } = await searchParams;
  return <OrderList fresh={typeof yeni === "string" ? yeni.split(",") : []} />;
}
