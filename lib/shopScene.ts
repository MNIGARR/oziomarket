/** Mağazalar slaydlarının canlı 3D səhnələri (components/ShopModel.tsx): fırlanan krossovka və öz-özünü yığan Rubik kubu. */

import {
  DirectionalLight, Group, Mesh, MeshPhysicalMaterial, NeutralToneMapping, PerspectiveCamera, PMREMGenerator, Quaternion, Scene, Shape, ShapeGeometry, Vector3, WebGLRenderer,
  type Material, type Object3D, type Texture,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export type ShopModel = "krossovka" | "rubik";
/** play: hərəkəti başladır və ya saxlayır, restart: hərəkəti əvvəldən göstərir */
export type ShopScene = { play: (on: boolean) => void; restart: () => void; dispose: () => void };

/** wide, high: fırlananda tutduğu yer. pose: t saniyədəki duruş, Infinity isə hərəkətsiz son duruşdur */
type Model = { root: Object3D; wide: number; high: number; pose: (t: number) => void };

const clamp = (t: number) => Math.min(1, Math.max(0, t));
const easeOut = (t: number) => 1 - (1 - clamp(t)) ** 3;
const easeInOut = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); };

/* Krossovka --------------------------------------------------------------- */

/** Model: Shopify, CC BY 4.0 (lib/photos.json). Yüngülləşdirilib: bir rəng, 1024-lük webp teksturalar */
async function shoe(): Promise<Model> {
  const { scene } = await new GLTFLoader().loadAsync("/modeller/krossovka.glb");
  const root = new Group();
  root.add(scene);
  return {
    root, wide: 2.12, high: 1.8,
    pose(t) {
      const still = t === Infinity;
      // Sürətli bir dövrə ilə girir, sonra yavaş fırlanır
      root.rotation.set(0.24, still ? 0.35 : 0.35 - Math.PI * 2 * (1 - easeOut(t / 1.7)) + 0.8 * Math.max(0, t - 0.9), still ? 0 : 0.05 * Math.sin(t * 1.6));
      root.position.y = still ? 0 : 0.035 * Math.sin(t * 2.1);
    },
  };
}

/* Rubik kubu --------------------------------------------------------------- */

type Turn = [axis: 0 | 1 | 2, layer: -1 | 0 | 1, dir: 1 | -1];
type Place = { at: Vector3; q: Quaternion };

/** Kub bu gedişlərlə qarışdırılır, ekranda isə tərsinə yığılır */
const mixing: Turn[] = [[0, 1, 1], [1, 1, -1], [2, 1, 1], [0, -1, -1], [1, -1, 1], [2, 1, 1], [0, 1, -1], [1, 1, 1], [2, -1, -1], [0, 1, 1]];
const WAIT = 0.55, TURN = 0.4, SOLVED = WAIT + TURN * mixing.length;
const axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];

function turned(places: Place[], [axis, layer, dir]: Turn, part = 1): Place[] {
  const r = new Quaternion().setFromAxisAngle(axes[axis], (Math.PI / 2) * dir * part);
  return places.map((p) => (Math.round(p.at.getComponent(axis)) === layer ? { at: p.at.clone().applyQuaternion(r), q: r.clone().multiply(p.q) } : p));
}

function cube(): Model {
  const gloss = { roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 };
  const body = new MeshPhysicalMaterial({ color: "#141517", ...gloss, roughness: 0.5 });
  const box = new RoundedBoxGeometry(0.985, 0.985, 0.985, 4, 0.1);
  const S = 0.41, R = 0.12;
  const sticker = new ShapeGeometry(new Shape()
    .moveTo(-S + R, -S).lineTo(S - R, -S).quadraticCurveTo(S, -S, S, -S + R).lineTo(S, S - R).quadraticCurveTo(S, S, S - R, S)
    .lineTo(-S + R, S).quadraticCurveTo(-S, S, -S, S - R).lineTo(-S, -S + R).quadraticCurveTo(-S, -S, -S + R, -S), 6);
  const front = new Vector3(0, 0, 1);
  const faces = ([["#d3202b", 0, 1], ["#ff6a13", 0, -1], ["#f7f7f2", 1, 1], ["#ffd400", 1, -1], ["#1557d6", 2, 1], ["#0f9d4a", 2, -1]] as const)
    .map(([color, axis, side]) => ({ axis, side, out: axes[axis].clone().multiplyScalar(side), paint: new MeshPhysicalMaterial({ color, ...gloss }) }));

  const root = new Group();
  const solved: Place[] = [];
  for (let i = 0; i < 27; i++) {
    const at = new Vector3((i % 3) - 1, (Math.floor(i / 3) % 3) - 1, Math.floor(i / 9) - 1);
    const piece = new Mesh(box, body);
    for (const f of faces) {
      if (at.getComponent(f.axis) !== f.side) continue;
      const s = new Mesh(sticker, f.paint);
      s.quaternion.setFromUnitVectors(front, f.out);
      s.position.copy(f.out).multiplyScalar(0.496);
      piece.add(s);
    }
    root.add(piece);
    solved.push({ at, q: new Quaternion() });
  }

  // steps[i]: yığılmanın i-ci gedişindən əvvəlki vəziyyət, sonuncusu yığılmış kubdur
  const steps = [solved];
  for (const m of mixing) steps.unshift(turned(steps[0], m).map((p) => ({ at: p.at.round(), q: p.q })));
  const solving = mixing.toReversed().map(([axis, layer, dir]): Turn => [axis, layer, dir === 1 ? -1 : 1]);

  return {
    root, wide: 4.75, high: 4.75,
    pose(t) {
      const still = t === Infinity;
      const at = still ? mixing.length : Math.max(0, (t - WAIT) / TURN), n = Math.min(mixing.length, Math.floor(at));
      const places = n < mixing.length ? turned(steps[n], solving[n], easeInOut((at - n) * 1.12)) : steps[n];
      places.forEach((p, i) => { root.children[i].position.copy(p.at); root.children[i].quaternion.copy(p.q); });
      // Yığılan kimi sevincək bir dövrə vurub tullanır
      const joy = still ? 1 : clamp((t - SOLVED - 0.1) / 1);
      root.rotation.set(0.5, -0.62 + (still ? 0 : 0.16 * Math.min(t, SOLVED + 4) + Math.PI * 2 * easeInOut(joy)), 0);
      root.position.y = 0.34 * Math.sin(Math.PI * joy);
    },
  };
}

/* Səhnə -------------------------------------------------------------------- */

/** calm: istifadəçi hərəkəti azaldıb, model yerində durur */
export async function createShopScene(canvas: HTMLCanvasElement, kind: ShopModel, calm: boolean): Promise<ShopScene> {
  const model = kind === "rubik" ? cube() : await shoe();
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.03);
  room.dispose();
  pmrem.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.9;
  const sun = new DirectionalLight(0xffffff, 1.9);
  sun.position.set(-1, 2, 2);
  scene.add(sun, model.root);

  const camera = new PerspectiveCamera(26, 1, 0.1, 100);
  let frame = 0, last = 0, t = calm ? Infinity : 0;
  const draw = () => { model.pose(t); renderer.render(scene, camera); };
  const step = (now: number) => {
    // Vərəq arxa fonda qalıbsa, hərəkət sıçramasın
    t += Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    draw();
    frame = requestAnimationFrame(step);
  };

  const fit = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const half = Math.tan((camera.fov * Math.PI) / 360);
    camera.position.z = Math.max(model.high / 2 / half, model.wide / 2 / half / camera.aspect) + model.wide / 4;
    camera.updateProjectionMatrix();
    draw();
  };
  const size = new ResizeObserver(fit);
  size.observe(canvas);
  fit();

  return {
    play(on) {
      cancelAnimationFrame(frame);
      last = 0;
      if (on && !calm) frame = requestAnimationFrame(step);
    },
    restart() {
      if (!calm) t = 0;
      draw();
    },
    dispose() {
      cancelAnimationFrame(frame);
      size.disconnect();
      model.root.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.geometry.dispose();
        const m = o.material as Material;
        for (const v of Object.values(m)) if ((v as Texture | null)?.isTexture) (v as Texture).dispose();
        m.dispose();
      });
      env.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
