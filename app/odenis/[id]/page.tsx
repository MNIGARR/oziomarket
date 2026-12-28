import { redirect } from "next/navigation";

/** Köhnə keçidlər üçün: ödəniş artıq bütün məkanlar üçün bir səhifədədir */
export default function Page() {
  redirect("/odenis");
}
