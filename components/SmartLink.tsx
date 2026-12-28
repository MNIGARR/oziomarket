import Link from "next/link";
import type { ComponentProps } from "react";

type Props = Omit<ComponentProps<"a">, "href"> & { href: string };

/** Səhifələr üçün Link, ana səhifədəki lövbərlər ("/#organic") üçün adi keçid: CSS :target yalnız onda işləyir */
export default function SmartLink({ href, ...rest }: Props) {
  return href.startsWith("/#") ? <a href={href} {...rest} /> : <Link href={href} {...rest} />;
}
