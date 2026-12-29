import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh,
  Material, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshStandardMaterial, NoToneMapping, OrthographicCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene, ShadowMaterial,
  Shape, ShapeGeometry, SRGBColorSpace, Vector3, WebGLRenderer, type InstancedInterleavedBuffer, type InterleavedBufferAttribute,
} from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import { LineSegments2 } from "three/examples/jsm/lines/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Area, Flat } from "./area";
import { trackOf } from "./courier";

/*
 * Sifarişin izometrik xəritəsi. Küçə, dəniz və parklar əsldir (metrlə), binalar və ağaclar bəzəkdir:
 * yalnız küçələrin arasındakı boş yerə düşür və yolun üstünü örtmür.
 * Bina, ağac və kuryerin ölçüsü ekrana görədir, xəritə böyüyəndə dəyişmir.
 */

/** Kameranın yerə baxma bucağı */
const TILT = 0.76;
const [FLAT, TALL] = [Math.sin(TILT), Math.cos(TILT)];
/** Xırda və orta küçələr bu miqyasdan görünür, piksel/metr */
const SMALL = 0.24, MID = 0.05;
/** Bəzək toru: bir xana ekranda neçə pikseldir */
const CELL = 100;
/** Kuryerin bir metri neçə pikseldir: binalardan aydın kiçik qalmalıdır */
const RIDER = 25;
const STEP = 1.8;

type Spot = { x: number; z: number };
/** venues: area.stops ilə eyni sırada */
type Marks = { home: HTMLElement; venues: HTMLElement[] };
export type MapScene = { zoom: (by: 1 | -1) => void; dispose: () => void };
type Options = {
  marks: Marks;
  area: Area;
  /** Kuryer yolun hansı hissəsindədir, 0-dan 1-ə */
  ride: () => number;
  /** Yaxınlaşdırmaq və uzaqlaşdırmaq mümkündürmü */
  onZoom: (more: boolean, less: boolean) => void;
  /** Animasiyasız */
  calm: boolean;
};

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const inside = (r: Flat, x: number, y: number) => {
  let hit = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2)
    if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) hit = !hit;
  return hit;
};
/** Xananın sabit təsadüfi rəqəmi: xəritə sürüşəndə binalar yerini dəyişmir */
const hash = (x: number, y: number, k: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return n - Math.floor(n);
};

/** Bütün təpələrə eyni tünlük yazır */
function shade(g: BufferGeometry, v: number) {
  const plain = g.index ? g.toNonIndexed() : g;
  plain.deleteAttribute("uv");
  plain.setAttribute("color", new BufferAttribute(new Float32Array(plain.attributes.position.count * 3).fill(v), 3));
  return plain;
}
const block = (w: number, h: number, d: number, x: number, y: number, z: number, v = 1) => shade(new BoxGeometry(w, h, d).translate(x, y + h / 2, z), v);
/** Mərtəbələr: pəncərə zolağı və döşəmə növbə ilə */
function floors(w: number, d: number, n: number, x = 0, z = 0) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(block(w - 1.6, 4.4, d - 1.6, x, i * 6, z, 0.72), block(w, 1.8, d, x, i * 6 + 4.4, z));
  return [...out, block(w * 0.45, 3, d * 0.45, x, n * 6, z, 0.9)];
}
/** Binalar piksellə: forma və yerdəki yarımölçüləri */
const houses = (): { g: BufferGeometry; r: number; h: number; often: number }[] => [
  { g: mergeGeometries([...floors(25, 25, 12), block(33, 3, 33, 0, 0, 0, 0.92)]), r: 23, h: 78, often: 0.22 },
  { g: mergeGeometries([...floors(22, 22, 8, -12), ...floors(24, 28, 4, 12)]), r: 29, h: 52, often: 0.24 },
  { g: mergeGeometries([...floors(46, 18, 5, 0, -9), ...floors(18, 20, 3, -14, 9)]), r: 29, h: 34, often: 0.27 },
  { g: mergeGeometries([block(44, 13, 26, 0, 0, 0, 0.92), block(47, 2.4, 29, 0, 13, 0), block(9, 3, 7, 10, 15.4, 3, 0.85), block(9, 3, 7, -10, 15.4, -3, 0.85)]), r: 27, h: 19, often: 0.27 },
];

async function logoTexture() {
  const text = await fetch("/icons.svg").then((r) => r.text());
  const d = text.match(/<symbol id="logo"[^>]*>\s*<path[^>]* d="([^"]+)"/)?.[1];
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 116;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.scale(256 / 1460, 256 / 1460);
  g.translate(6, 8);
  if (d) g.fill(new Path2D(d), "evenodd");
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function createMapScene(canvas: HTMLCanvasElement, { marks, area, ride, onZoom, calm }: Options): MapScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  renderer.toneMapping = NoToneMapping;
  renderer.shadowMap.enabled = true;
  const scene = new Scene();
  const camera = new OrthographicCamera();
  /** Əsl metrlər bu qrupdadır: yol ekrana ən yaxşı sığan bucağa çevrilir */
  const world = new Group();
  scene.add(world);

  const track = trackOf(area.path);
  const first = track.at(0), last = track.at(track.length);
  const shops = marks.venues.map((mark, i) => ({ mark, spot: { x: area.stops[i * 2], z: area.stops[i * 2 + 1] } as Spot }));

  /* Yer ------------------------------------------------------------------ */

  const tones: { m: { color: Color }; name: string }[] = [];
  const tone = <T extends Material & { color: Color }>(m: T, name: string) => {
    tones.push({ m, name });
    return m;
  };
  const flat = { depthTest: false, depthWrite: false };
  const ground = (rings: Flat[], name: string, order: number) => {
    if (!rings.length) return;
    const shapes = rings.map((r) => {
      const s = new Shape();
      for (let i = 0; i < r.length; i += 2) s[i ? "lineTo" : "moveTo"](r[i], -r[i + 1]);
      return s;
    });
    const mesh = new Mesh(new ShapeGeometry(shapes).rotateX(-Math.PI / 2), tone(new MeshBasicMaterial(flat), name));
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    world.add(mesh);
  };
  ground(area.land, "land", -9);
  ground(area.water, "sea", -8);
  ground(area.green, "green", -7);

  const streets = ([["small", -6, 2, 0.45], ["mid", -5, 3.2, 0.3], ["wide", -4, 5, 0.22]] as const).flatMap(([kind, order, width, grow]) => {
    if (!area[kind].length) return [];
    const at: number[] = [];
    for (const l of area[kind]) for (let i = 2; i < l.length; i += 2) at.push(l[i - 2], 0, l[i - 1], l[i], 0, l[i + 1]);
    const m = tone(new LineMaterial(flat), "road");
    const mesh = new LineSegments2(new LineSegmentsGeometry().setPositions(at), m);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    world.add(mesh);
    return [{ kind, mesh, m, width, grow }];
  });

  // Yol: solğun bütöv xətt və onun üstündə qalan hissə. Qalan hissə ünvandan kuryerə tərəf yazılır.
  const back: number[] = [];
  for (let i = area.path.length - 2; i >= 0; i -= 2) back.push(area.path[i], 0, area.path[i + 1]);
  const line = (name: string, width: number, order: number) => {
    const mesh = new Line2(new LineGeometry().setPositions(back), tone(new LineMaterial({ ...flat, linewidth: width }), name));
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    world.add(mesh);
    return mesh;
  };
  line("casing", 11, -3);
  line("past", 5, -2);
  const rest = line("route", 5, -1).geometry;
  const buffer = (rest.attributes.instanceStart as InterleavedBufferAttribute).data as InstancedInterleavedBuffer;
  const pieces = Float32Array.from(buffer.array);
  const left = [0];
  for (let i = 0; i < pieces.length; i += 6) left.push(left.at(-1)! + Math.hypot(pieces[i + 3] - pieces[i], pieces[i + 5] - pieces[i + 2]));
  const cut = (meters: number, p: Spot) => {
    // Yuvarlaqlaşdırma səbəbindən bütöv yol cəmdən bir az uzun çıxa bilər
    const found = left.findIndex((v) => v >= meters);
    const n = found < 0 ? left.length - 1 : Math.max(1, found);
    buffer.array.set(pieces);
    buffer.array.set([p.x, 0, p.z], n * 6 - 3);
    buffer.needsUpdate = true;
    rest.instanceCount = n;
  };

  const halo = (r: number) => {
    const mesh = new Mesh(new CircleGeometry(r, 40).rotateX(-Math.PI / 2), tone(new MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false }), "route"));
    mesh.renderOrder = 2;
    world.add(mesh);
    return mesh;
  };
  const halos = { home: halo(18), rider: halo(20) };
  halos.home.position.set(last.x, 0, last.z);
  const dots = shops.map(({ spot }) => {
    const dot = halo(12);
    dot.position.set(spot.x, 0, spot.z);
    return dot;
  });

  /* İşıq və kölgə ---------------------------------------------------------- */

  const sky = new HemisphereLight(0xffffff, 0xffffff, 1.9);
  const sun = new DirectionalLight(0xffffff, 1.7);
  const beam = new Vector3(-0.62, 1, 0.42).normalize();
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 4;
  scene.add(sky, sun, sun.target);
  const floor = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), tone(new ShadowMaterial({ depthWrite: false }), "shadow"));
  floor.receiveShadow = true;
  floor.renderOrder = 1;
  scene.add(floor);

  /* Bəzək ------------------------------------------------------------------ */

  const MAX = 160;
  const crowd = (g: BufferGeometry, name: string) => {
    const mesh = new InstancedMesh(g, tone(new MeshLambertMaterial({ vertexColors: true }), name), MAX);
    mesh.castShadow = true;
    mesh.count = 0;
    mesh.frustumCulled = false;
    world.add(mesh);
    return mesh;
  };
  const kinds = houses().map((h) => ({ ...h, mesh: crowd(h.g, "house") }));
  const trees = [
    crowd(mergeGeometries([shade(new CylinderGeometry(0.9, 1.2, 6, 6).translate(0, 3, 0), 0.55), shade(new IcosahedronGeometry(6.4, 2).scale(1, 1.1, 1).translate(0, 11, 0), 1)]), "tree"),
    crowd(mergeGeometries([shade(new CylinderGeometry(0.9, 1.1, 5, 6).translate(0, 2.5, 0), 0.55), shade(new ConeGeometry(4.6, 17, 14).translate(0, 12, 0), 0.92)]), "tree"),
  ];

  /* Kuryer ------------------------------------------------------------------ */

  const rider = new Group();
  world.add(rider);
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  let logo: CanvasTexture | undefined;

  /* Kamera ------------------------------------------------------------------ */

  let [W, H] = [1, 1];
  /** Yolun bütöv göründüyü miqyas, piksel/metr */
  let fit = 1;
  let turn = 0;
  const home = { x: 0, z: 0 };
  /** Ekranın mərkəzi (çevrilmiş metrlər) və yaxınlaşma: indiki və gedilən */
  const now = { x: 0, z: 0, k: 1 }, goal = { x: 0, z: 0, k: 1 };
  let top = 1;
  /** Yaxınlaşdırılmış xəritə kuryerin arxasınca gedir, istifadəçi özü sürüşdürənə qədər */
  let follow = true;
  let dirty = true;
  let decor = { level: NaN, x: 0, z: 0, grow: 1 };

  const turned = (p: Spot, a = turn): Spot => ({ x: p.x * Math.cos(a) + p.z * Math.sin(a), z: -p.x * Math.sin(a) + p.z * Math.cos(a) });
  const seen = (p: Spot) => {
    const q = turned(p);
    const s = fit * now.k;
    return [W / 2 + (q.x - now.x) * s, H / 2 + (q.z - now.z) * s * FLAT];
  };

  /** Yolu soldan sağa gedən və ekranı ən yaxşı dolduran bucağı tapır */
  const layout = () => {
    W = canvas.clientWidth || 1;
    H = canvas.clientHeight || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(W, H, false);
    const wide = W > 600;
    // Sağda düymələr, yuxarıda başlıq, aşağıda qalan məsafə yazılır
    const pad = { top: wide ? 128 : 140, bottom: wide ? 74 : 92, left: wide ? 96 : 52, right: wide ? 110 : 92 };
    fit = 0;
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const [p, q] = [turned(first, a), turned(last, a)];
      if (q.x < p.x) continue;
      let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
      for (let j = 0; j < area.path.length; j += 2) {
        const t = turned({ x: area.path[j], z: area.path[j + 1] }, a);
        x0 = Math.min(x0, t.x); x1 = Math.max(x1, t.x); z0 = Math.min(z0, t.z); z1 = Math.max(z1, t.z);
      }
      const s = Math.min(1.1, (W - pad.left - pad.right) / (x1 - x0 || 1), (H - pad.top - pad.bottom) / ((z1 - z0) * FLAT || 1));
      if (s <= fit) continue;
      fit = s;
      turn = a;
      home.x = (x0 + x1) / 2 + (pad.right - pad.left) / 2 / s;
      home.z = (z0 + z1) / 2 - (pad.top - pad.bottom) / 2 / s / FLAT;
    }
    top = Math.max(2, 1.3 / fit);
    world.rotation.y = turn;
    Object.assign(goal, home, { k: 1 });
    Object.assign(now, goal);
    follow = true;
    decor.level = NaN;
    dirty = true;
    onZoom(true, false);
  };

  /** Yaxınlıqdakı küçəyə qədər piksellər və küçənin istiqaməti */
  const nearest = (lines: number[], x: number, z: number) => {
    let far = Infinity, dir = 0;
    for (let i = 0; i < lines.length; i += 4) {
      const [ax, az] = [lines[i], lines[i + 1]];
      const [dx, dz] = [lines[i + 2] - ax, lines[i + 3] - az];
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
      if (d < far) [far, dir] = [d, Math.atan2(-dz, dx)];
    }
    return { far, dir };
  };

  type Item = { mesh: InstancedMesh; x: number; z: number; turn: number; size: number };
  let items: Item[] = [];
  /** Binaları və ağacları görünən yerə düzür. Xana sabitdir, ona görə eyni miqyasda həmişə eyni şəkil alınır. */
  const decorate = () => {
    const level = Math.round(Math.log(goal.k) / Math.log(STEP));
    const s = fit * STEP ** level;
    const c = turned(goal, -turn);
    const reach = Math.hypot(W, H / FLAT) / s;
    if (level === decor.level && Math.hypot(c.x - decor.x, c.z - decor.z) < reach * 0.2) return;
    decor = { level, x: c.x, z: c.z, grow: level === decor.level || calm ? 1 : 0 };
    const r = reach * 0.72;

    const shown: number[] = [], way: number[] = [];
    const near = (x0: number, z0: number, x1: number, z1: number) =>
      Math.max(x0, x1) > c.x - r && Math.min(x0, x1) < c.x + r && Math.max(z0, z1) > c.z - r && Math.min(z0, z1) < c.z + r;
    for (const { kind } of streets) {
      if ((kind === "small" && s < SMALL) || (kind === "mid" && s < MID)) continue;
      for (const l of area[kind]) for (let i = 2; i < l.length; i += 2) if (near(l[i - 2], l[i - 1], l[i], l[i + 1])) shown.push(l[i - 2], l[i - 1], l[i], l[i + 1]);
    }
    // Yolun hər 8 pikseldən bir nöqtəsi, ekran istiqamətində
    for (let d = 0; d <= track.length; d += 8 / s) {
      const p = track.at(d);
      if (!near(p.x, p.z, p.x, p.z)) continue;
      const q = turned(p);
      way.push(q.x * s, q.z * s * FLAT);
    }
    /** Yerdəki yarımölçüsü r, hündürlüyü h olan əşya yolu və ya ünvanı örtürmü */
    const covers = (p: Spot, half: number, h: number) => {
      const q = turned(p);
      const [x, y] = [q.x * s, q.z * s * FLAT];
      for (let i = 0; i < way.length; i += 2) if (Math.abs(way[i] - x) < half + 16 && way[i + 1] < y + half * FLAT + 12 && way[i + 1] > y - h * TALL - half * FLAT - 10) return true;
      return false;
    };

    items = [];
    // Şəhərlərarası miqyasda bina və ağac yersizdir
    if (s < 0.02) return;
    const cell = CELL / s;
    const cells = (size: number, put: (x: number, z: number, i: number, j: number) => void) => {
      for (let i = Math.floor((c.x - r) / size); i <= (c.x + r) / size; i++)
        for (let j = Math.floor((c.z - r) / size); j <= (c.z + r) / size; j++)
          put((i + 0.25 + hash(i, j, 1) * 0.5) * size, (j + 0.25 + hash(i, j, 2) * 0.5) * size, i, j);
    };
    cells(cell, (x, z, i, j) => {
      let pick = hash(i, j, 3);
      const kind = kinds.find((k) => (pick -= k.often) < 0) ?? kinds[3];
      if (!area.land.some((l) => inside(l, x, z)) || [...area.water, ...area.green].some((l) => inside(l, x, z))) return;
      const { far, dir } = nearest(shown, x, z);
      const size = Math.min(1.9, (far * s - 4) / kind.r);
      if (size < 0.8 || covers({ x, z }, kind.r * size, kind.h * size)) return;
      items.push({ mesh: kind.mesh, x, z, turn: Number.isFinite(far) ? dir : 0.6, size });
    });
    const parks = area.green;
    cells(28 / s, (x, z, i, j) => {
      if (hash(i, j, 4) > 0.62 || !parks.some((l) => inside(l, x, z))) return;
      if (nearest(shown, x, z).far * s < 9 || covers({ x, z }, 6, 20)) return;
      items.push({ mesh: trees[hash(i, j, 5) > 0.3 ? 0 : 1], x, z, turn: 0, size: 1 + hash(i, j, 6) * 0.5 });
    });
  };

  const [m4, spin, up, place, scaled] = [new Matrix4(), new Quaternion(), new Vector3(0, 1, 0), new Vector3(), new Vector3()];
  let shownKm = -1;
  const draw = () => {
    const s = fit * now.k;
    /** Bir piksel neçə metrdir */
    const px = 1 / s;
    const part = ride();

    const r = Math.hypot(W, H / FLAT) * px;
    camera.left = (-W / 2) * px; camera.right = (W / 2) * px;
    camera.top = (H / 2) * px; camera.bottom = (-H / 2) * px;
    camera.near = 0; camera.far = r * 4;
    camera.position.set(now.x, FLAT * r * 2, now.z + TALL * r * 2);
    camera.lookAt(now.x, 0, now.z);
    camera.updateProjectionMatrix();
    floor.position.set(now.x, 0, now.z);
    floor.scale.set(r * 2, 1, r * 2);
    const box = sun.shadow.camera;
    box.left = box.bottom = -r * 0.56; box.right = box.top = r * 0.56;
    box.near = 0; box.far = r * 2;
    box.updateProjectionMatrix();
    sun.target.position.set(now.x, 0, now.z);
    sun.position.copy(sun.target.position).addScaledVector(beam, r);
    sun.shadow.normalBias = px * 0.7;
    sun.shadow.bias = -0.0004;

    for (const { kind, mesh, m, width, grow } of streets) {
      mesh.visible = kind === "wide" || s >= (kind === "small" ? SMALL * 0.9 : MID);
      m.linewidth = clamp(width * (s / 0.4) ** grow, width * 0.45, width * 2.2);
    }

    const counts = new Map<InstancedMesh, number>();
    const ease = 1 - (1 - decor.grow) ** 3;
    for (const it of items) {
      const n = counts.get(it.mesh) ?? 0;
      if (n >= MAX) continue;
      m4.compose(place.set(it.x, 0, it.z), spin.setFromAxisAngle(up, it.turn), scaled.set(px * it.size, px * it.size * Math.max(0.001, ease), px * it.size));
      it.mesh.setMatrixAt(n, m4);
      counts.set(it.mesh, n + 1);
    }
    for (const mesh of [...kinds.map((k) => k.mesh), ...trees]) {
      mesh.count = counts.get(mesh) ?? 0;
      mesh.instanceMatrix.needsUpdate = true;
    }

    // Dönəndə istiqamət kəskin dəyişməsin deyə qabaqdakı və arxadakı nöqtəyə baxılır
    const at = part * track.length;
    const p = track.at(at), a = track.at(at - 9 * px), b = track.at(at + 9 * px);
    rider.position.set(p.x, 0, p.z);
    if (a.x !== b.x || a.z !== b.z) rider.rotation.y = Math.atan2(a.x - b.x, a.z - b.z);
    rider.scale.setScalar(px * RIDER);
    halos.rider.position.copy(rider.position);
    for (const h of [...Object.values(halos), ...dots]) h.scale.setScalar(px);
    const more = track.length - at;
    if (more !== shownKm) cut((shownKm = more), p);

    for (const { mark, spot } of [{ mark: marks.home, spot: last }, ...shops]) {
      const [x, y] = seen(spot);
      mark.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
    renderer.render(scene, camera);
    for (const mark of [marks.home, ...marks.venues]) mark.style.visibility = "visible";
  };

  /** Məkanın adı yolun getmədiyi tərəfdə dayanır, orada başlıq və ya qalan məsafə varsa, o biri tərəfdə */
  const side = () => {
    const q = turned(track.at(Math.min(track.length, 60 / fit)));
    shops.forEach(({ mark, spot }, i) => {
      const [x, y] = seen(spot);
      const [above, below] = [y > 165, y < H - 125 || x > 330];
      mark.dataset.side = (!i && q.z > turned(first).z && above) || !below ? "up" : "down";
    });
  };

  const paint = () => {
    const css = getComputedStyle(canvas);
    for (const { m, name } of tones) m.color.set(css.getPropertyValue(`--map-${name}`).trim());
    renderer.setClearColor(css.getPropertyValue("--map-sea").trim());
    (floor.material as ShadowMaterial).opacity = Number(css.getPropertyValue("--map-shade")) || 0.15;
    dirty = true;
  };

  /* Hərəkət ------------------------------------------------------------------ */

  /** Xəritə yoldan uzağa sürüşdürülməsin */
  const hold = () => {
    const [x, z] = [(W / 2 / fit) * (1 - 1 / goal.k), (H / 2 / fit / FLAT) * (1 - 1 / goal.k)];
    goal.x = clamp(goal.x, home.x - x, home.x + x);
    goal.z = clamp(goal.z, home.z - z, home.z + z);
    onZoom(goal.k < top - 0.01, goal.k > 1.01);
    dirty = true;
  };
  const zoomTo = (k: number) => {
    goal.k = clamp(k, 1, top);
    if (goal.k === 1) follow = true;
    hold();
  };
  const pan = (dx: number, dy: number) => {
    const s = fit * goal.k;
    goal.x -= dx / s;
    goal.z -= dy / s / FLAT;
    follow = false;
    hold();
    Object.assign(now, goal);
  };

  // Siçanla sürüşdürmək. Telefonda bir barmaq səhifəni sürüşdürür, xəritəni iki barmaq.
  const fingers = new Map<number, [number, number]>();
  const spread = () => {
    const [a, b] = [...fingers.values()];
    return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1 };
  };
  const down = (e: PointerEvent) => {
    if (e.pointerType === "mouse" && e.button) return;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const old = fingers.get(e.pointerId);
    if (!old) return;
    if (fingers.size === 2) {
      const a = spread();
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      const b = spread();
      goal.k = clamp((goal.k * b.d) / a.d, 1, top);
      pan(b.x - a.x, b.y - a.y);
    } else {
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (e.pointerType !== "touch" && goal.k > 1) pan(e.clientX - old[0], e.clientY - old[1]);
    }
  };
  const drop = (e: PointerEvent) => { fingers.delete(e.pointerId); };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  for (const type of ["pointerup", "pointercancel"] as const) canvas.addEventListener(type, drop);

  let frame = 0, before = 0, visible = true, lastRide = -1;
  const loop = (t: number) => {
    frame = requestAnimationFrame(loop);
    const dt = Math.min(0.25, (t - before) / 1000);
    before = t;
    if (!visible) return;
    const part = ride();
    if (follow && goal.k > 1) {
      const q = turned(track.at(part * track.length));
      goal.x = q.x;
      goal.z = q.z;
      hold();
    }
    const ease = calm ? 1 : 1 - Math.exp(-dt * 7);
    if (Math.abs(goal.k / now.k - 1) > 0.002 || Math.hypot(goal.x - now.x, goal.z - now.z) * fit * now.k > 0.3) {
      for (const k of ["x", "z", "k"] as const) now[k] += (goal[k] - now[k]) * ease;
      dirty = true;
    }
    if (decor.grow < 1) {
      decor.grow = Math.min(1, decor.grow + dt * 2.2);
      dirty = true;
    }
    if (!dirty && part === lastRide) return;
    lastRide = part;
    dirty = false;
    if (!fingers.size) decorate();
    draw();
  };

  const watch = new ResizeObserver(() => {
    if (canvas.clientWidth === W && canvas.clientHeight === H) return;
    layout();
    side();
    // Ölçü dəyişəndə canvas boşalır: növbəti kadrı gözləmədən çəkilir
    decorate();
    decor.grow = 1;
    draw();
  });
  const eyes = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
  const theme = new MutationObserver(paint);
  theme.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  paint();
  layout();
  side();
  watch.observe(canvas);
  eyes.observe(canvas);
  frame = requestAnimationFrame(loop);

  let dead = false;
  Promise.all([new GLTFLoader().loadAsync("/oyun/kuryer.glb"), logoTexture()]).then(([gltf, badge]) => {
    if (dead) return badge.dispose();
    logo = badge;
    gltf.scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.castShadow = true;
      const m = o.material as MeshStandardMaterial;
      m.envMap = env.texture;
      m.envMapIntensity = 0.85;
      rider.add(o.clone());
    });
    // Loqo termoçantanın arxasında və yanlarında
    const print = new MeshBasicMaterial({ map: badge, transparent: true, polygonOffset: true, polygonOffsetFactor: -4 });
    const plate = new PlaneGeometry(0.36, 0.163);
    for (const [x, z, a] of [[0, 1.0125, 0], [0.2375, 0.8, Math.PI / 2], [-0.2375, 0.8, -Math.PI / 2]]) {
      const mesh = new Mesh(plate, print);
      mesh.position.set(x, 1.045, z);
      mesh.rotation.y = a;
      rider.add(mesh);
    }
    dirty = true;
  }).catch(console.error);

  return {
    zoom: (by) => zoomTo(goal.k * STEP ** by),
    dispose() {
      dead = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
      eyes.disconnect();
      theme.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      for (const type of ["pointerup", "pointercancel"] as const) canvas.removeEventListener(type, drop);
      scene.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.geometry.dispose();
        (o.material as Material).dispose();
      });
      logo?.dispose();
      env.dispose();
      renderer.dispose();
    },
  };
}
