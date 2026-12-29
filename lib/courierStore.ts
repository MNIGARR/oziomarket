import { currentUser, useAccount } from "./accountStore";
import { jobFrom, jobSteps, makeJob, payFor, vehicleOf, type Job, type VehicleId } from "./courierWork";
import { DEMO } from "./heroes";
import { list, persist, str, whole } from "./persist";
import { venueOf } from "./venues";

/** Çatdırılmış sifariş */
export type Done = { id: string; at: number; venue: string; street: string; km: number; pay: number };
/** on: kuryer rejimi aktivdir, sifariş gəlir. job: təklif və ya görülən iş. last: son təklifin məkanı */
export type Courier = { vehicle: VehicleId; on: boolean; job: Job | null; last?: string; done: Done[] };

/**
 * Server hələ yoxdur: kuryerlər bu brauzerdə, hesabın nömrəsi ilə saxlanır.
 * Real istifadədə sənədləri əməkdaş yoxlamalı, qazancı server hesablamalıdır.
 */
type State = { by: Record<string, Courier>; /** Kuryerlik təklifini artıq görən hesablar */ asked: string[] };

const doneFrom = (v: unknown): Done[] =>
  list(v)
    .filter((d) => str(d.id) && whole(d.at) && venueOf(str(d.venue)) && d.km > 0 && d.km < 50)
    .map((d) => ({ id: d.id, at: d.at, venue: d.venue, street: str(d.street), km: Number(d.km), pay: payFor(Number(d.km)) }));

const { get, set, use } = persist<State>("ozio-kuryer", { by: {}, asked: [] }, (saved) => ({
  by: Object.fromEntries(
    Object.entries<any>(saved.by ?? {}).flatMap(([who, c]) => {
      const vehicle = vehicleOf(c?.vehicle)?.id;
      return vehicle ? [[who, { vehicle, on: c.on === true, job: jobFrom(c.job), last: str(c.last) || undefined, done: doneFrom(c.done) }]] : [];
    }),
  ),
  asked: Array.isArray(saved.asked) ? saved.asked.filter((x) => typeof x === "string") : [],
}));

/** courier yoxdursa, hesab kuryer kimi qeydiyyatdan keçməyib */
export function useCourier() {
  const s = use();
  const { ready, user } = useAccount();
  return { ready: s.ready && ready, user, courier: user && s.by[user.phone] };
}

/** Girişdən sonra təklif hər hesaba bir dəfə göstərilir */
export function shouldAsk() {
  const who = currentUser()?.phone;
  return !!who && !get().by[who] && !get().asked.includes(who);
}
export function markAsked() {
  const who = currentUser()?.phone;
  if (who && !get().asked.includes(who)) set({ asked: [...get().asked, who] });
}

/** Qeydiyyatdan sonra rejim dərhal aktivdir */
export function joinCouriers(vehicle: VehicleId) {
  const who = currentUser()?.phone;
  if (who) set({ by: { ...get().by, [who]: { vehicle, on: true, job: null, done: [] } } });
}

const change = (next: (c: Courier) => Partial<Courier>) => {
  const who = currentUser()?.phone;
  const old = who && get().by[who];
  if (old) set({ by: { ...get().by, [who]: { ...old, ...next(old) } } });
};

/** Söndürüləndə qəbul edilməmiş təklif itir, başlanmış iş isə qalır */
export const setCourierMode = (on: boolean) => change((c) => ({ on, job: !on && c.job?.step === "teklif" ? null : c.job }));
export const nextJob = () => change((c) => (DEMO && c.on && !c.job ? { job: makeJob(c.vehicle, c.last) } : {}));
export const skipJob = () => change((c) => (c.job?.step === "teklif" ? { job: null, last: c.job.venue } : {}));

/** İşi növbəti mərhələyə keçirir. Sonuncudan sonra çatdırılmış sayılır və haqqı qazanca yazılır. */
export const advanceJob = (id: string) =>
  change(({ job, done }) => {
    if (job?.id !== id) return {};
    const step = jobSteps[jobSteps.indexOf(job.step) + 1];
    if (step) return { job: { ...job, step } };
    const { step: _, ...rest } = job;
    return { job: null, last: job.venue, done: [{ ...rest, at: Date.now() }, ...done] };
  });
