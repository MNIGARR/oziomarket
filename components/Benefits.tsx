import { benefits } from "@/lib/data";
import Icon from "./Icon";

export default function Benefits() {
  return (
    <section className="benefits" aria-label="Üstünlüklərimiz">
      <ul>
        {benefits.map((b) => (
          <li key={b.lines[0]}>
            <Icon name={b.icon} />
            <span>
              {b.lines[0]} <br />
              {b.lines[1]}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
