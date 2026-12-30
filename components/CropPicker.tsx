import { cropIds, crops, isRipe, isThirsty, stageOf, type Crop, type Plant } from "@/lib/lomiozio";
import css from "./Lomiozio.module.css";

/** Dibçəyin qısa vəziyyəti: hansına baxmaq lazım olduğu bilinsin */
const stateOf = (crop: Crop, p: Plant) =>
  p.tree === "none" ? "Əkilməyib" : p.tree === "bought" ? "Əkilməyə hazırdır" : isRipe(p) ? "Yığmaq olar" : p.dry || isThirsty(p) ? "Su gözləyir" : stageOf(crop, p);

/** Hansı dibçək göstərilir: limon və ya kartof */
export default function CropPicker({ crop, plants, onPick }: { crop: Crop; plants: Record<Crop, Plant>; onPick: (crop: Crop) => void }) {
  return (
    <div className={css.crops} role="group" aria-label="Bitki seçimi">
      {cropIds.map((c) => (
        <button key={c} type="button" aria-pressed={c === crop} onClick={() => onPick(c)}>
          <img src={`/lomiozio/${crops[c].art.fruit}.webp`} alt="" />
          <span><b>{crops[c].name}</b><small>{stateOf(c, plants[c])}</small></span>
        </button>
      ))}
    </div>
  );
}
