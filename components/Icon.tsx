type Props = { name: string; className?: string };

/** public/icons.svg sprite-ından ikon */
export default function Icon({ name, className }: Props) {
  return (
    <svg className={className ? `icon ${className}` : "icon"} aria-hidden="true">
      <use href={`/icons.svg#${name}`} />
    </svg>
  );
}
