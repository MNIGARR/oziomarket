/** Milli naxış: hər gül səhifə sürüşdükcə öz mərkəzi ətrafında çevrilir (.spin, globals.css). Rəngi currentColor-dur */
const flowers = [
  { x: 162, y: 162, r: 90 },
  { x: 39, y: 87, r: 52 },
  { x: 41, y: 262, r: 72 },
  { x: 277, y: 262, r: 66 },
];

export default function Ornament({ className }: { className: string }) {
  return (
    <svg className={className} viewBox="0 0 354 264" aria-hidden="true">
      {flowers.map(({ x, y, r }) => (
        <use key={x} className="spin" href="/icons.svg#naxis" x={x - r} y={y - r} width={2 * r} height={2 * r} style={{ transformOrigin: `${x}px ${y}px` }} />
      ))}
    </svg>
  );
}
