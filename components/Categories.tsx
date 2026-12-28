import Link from "next/link";
import { categories } from "@/lib/data";
import CategoryIcon from "./CategoryIcon";
import Icon from "./Icon";
import SmartLink from "./SmartLink";

export default function Categories() {
  return (
    <section className="categories" id="kateqoriyalar" aria-labelledby="cat-title">
      <div className="section-head">
        <h2 id="cat-title">Ən çox axtarılan kateqoriyalar</h2>
        <Link href="/marketplace">
          Hamısına bax <Icon name="arrow" />
        </Link>
      </div>
      <ul className="tiles">
        {categories.map((c) => (
          <li key={c.id}>
            <SmartLink className="tile" id={c.id} href={c.href}>
              <CategoryIcon name={c.icon} />
              <span>{c.name}</span>
            </SmartLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
