import { OrderView } from "@/components/Orders";

export const metadata = { title: "Sifariş – ozio" };

export default async function Page({ params }: PageProps<"/sifaris/[no]">) {
  return <OrderView no={(await params).no} />;
}
