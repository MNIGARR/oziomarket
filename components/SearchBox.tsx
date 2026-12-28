import Icon from "./Icon";

/** Daxili səhifələrin sadə axtarışı: /axtar?q=... */
export default function SearchBox({ defaultValue }: { defaultValue?: string }) {
  return (
    <form className="v-search" action="/axtar" role="search">
      <Icon name="search" />
      <input type="search" name="q" defaultValue={defaultValue} required placeholder="Məhsul, restoran və ya market axtarın..." aria-label="Axtarış" />
      <button type="submit">Axtar</button>
    </form>
  );
}
