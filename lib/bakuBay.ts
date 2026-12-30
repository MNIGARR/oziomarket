/**
 * Kinozio gəmisinin pəncərələrindən görünən Bakı buxtası (lib/hallScene.ts). Vahid metrdir, gəmi mərkəzdədir, −x qərbdir (şəhər), +z açıq dəniz.
 * Binaların forması və ölçüsü həqiqidir, bir-birinə nisbətən yeri isə gəmidən yaxşı görünsün deyə bir az sıxlaşdırılıb.
 * Hazır fayllar və mənbələri: public/modeller/gemi/MENBE.txt
 */
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry, FogExp2, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh,
  LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, Points, PointsMaterial, Quaternion, RepeatWrapping, Scene, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, TextureLoader, TorusGeometry, Vector2, Vector3,
  type Material, type Texture, type WebGLRenderer,
} from "three";
import { Water } from "three/examples/jsm/objects/Water.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const FILES = "/modeller/gemi/";
const rad = Math.PI / 180;
/** Səhnə hər açılışda eyni olsun deyə təsadüf toxumludur */
const dice = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Cədvəldən aralıq qiymət: [bucaq, qiymət] */
const curve = (rows: [number, number][], x: number) => {
  const i = rows.findIndex(([a]) => a >= x);
  if (i < 0) return rows.at(-1)![1];
  if (!i) return rows[0][1];
  const [a, p] = rows[i - 1], [b, q] = rows[i];
  return mix(p, q, smooth(a, b, x));
};

/* Coğrafiya: bucaq dərəcə ilə, 0 gəminin burnu, mənfi sol tərəf */
const WEST = -136, EAST = 104;
const shore = (a: number) => curve([[-136, 1500], [-122, 760], [-108, 540], [-60, 470], [-40, 540], [-15, 780], [10, 1250], [30, 1900], [52, 2700], [76, 3500], [104, 4600]], a);
const hill = (a: number) => curve([[-136, 60], [-112, 105], [-88, 118], [-62, 80], [-30, 48], [20, 36], [104, 14]], a);
/** Sahildən s metr içəridə yerin hündürlüyü. Bakı amfiteatr kimi yuxarı qalxır */
const ground = (a: number, s: number) => 3 + hill(a) * smooth(140, 1300, s);
const place = (a: number, r: number, y = 0) => new Vector3(Math.sin(a * rad) * r, y, -Math.cos(a * rad) * r);

function paint(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, color = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new CanvasTexture(c);
  if (color) t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/** (u, v) → nöqtə torundan səth. u eninə, v boyuna gedir */
function sheet(nu: number, nv: number, at: (u: number, v: number) => Vector3, uv: (u: number, v: number) => [number, number] = (u, v) => [u, v]) {
  const p: number[] = [], t: number[] = [], index: number[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    p.push(...at(i / nu, j / nv).toArray());
    t.push(...uv(i / nu, j / nv));
    if (i < nu && j < nv) { const a = j * (nu + 1) + i, b = a + nu + 1; index.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const g = new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(p), 3)).setAttribute("uv", new BufferAttribute(new Float32Array(t), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const join = (parts: BufferGeometry[]) => mergeGeometries(parts.map((g) => {
  const flat = g.index ? g.toNonIndexed() : g;
  if (!flat.getAttribute("uv")) flat.setAttribute("uv", new BufferAttribute(new Float32Array(flat.getAttribute("position").count * 2), 2));
  return flat;
}))!;

/* Dəniz Mall ------------------------------------------------------------------- */

/** Damın ləçəyi: u eninə (−1…1), v mərkəzdən ucuna. Ləçəklər bir-birinə alçaq xətlə bitişir, ortası tağ kimi qalxır */
const EDGE = (u: number) => 75 - 22 * Math.abs(u) ** 1.5;
function petal(u: number, v: number, drop = 0) {
  const r = mix(12, EDGE(u), v), a = u * 22.5 * rad, bell = Math.max(0, Math.cos((u * Math.PI) / 2)) ** 1.35;
  return new Vector3(Math.sin(a) * r, mix(41, 27.5, v ** 0.85) + (mix(2, 21, v ** 0.75) - 6 * smooth(0.62, 1, v)) * bell - drop, Math.cos(a) * r);
}
/** Damın altı ilə həmin nöqtənin hündürlüyü */
function under(x: number, z: number) {
  const u = Math.min(1, Math.max(-1, Math.atan2(x, z) / (22.5 * rad))), r = Math.hypot(x, z);
  return petal(u, Math.min(1, (r - 12) / (EDGE(u) - 12))).y - 1.2;
}

function denizMall() {
  const mall = new Group();
  const turn = (g: BufferGeometry, k: number) => g.clone().rotateY(k * 45 * rad);
  const eight = (g: BufferGeometry, m: Material) => mall.add(new Mesh(join(Array.from({ length: 8 }, (_, k) => turn(g, k))), m));

  // Ağ dam: üstü alaqaranlıqda soyuq, altı projektorla işıqlanmış isti ağ
  eight(sheet(28, 14, (u, v) => petal(u * 2 - 1, v)), new MeshStandardMaterial({ color: 0xf1efec, roughness: 0.45, side: DoubleSide }));
  eight(sheet(28, 14, (u, v) => petal(1 - u * 2, v, 1.3)), new MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, emissive: 0xffd9ae, emissiveIntensity: 0.42, side: DoubleSide }));
  eight(sheet(40, 1, (u, v) => petal(u * 2 - 1, 1, v * 1.3)), new MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, emissive: 0xfff1df, emissiveIntensity: 0.3, side: DoubleSide }));

  // Çölə əyilən şüşə fasad: mərtəbələr, üfüqi çərçivələr və içəridəki işıqlar
  const roll = dice(4);
  const inside = paint(512, 512, (x) => {
    x.fillStyle = "#2a3436";
    x.fillRect(0, 0, 512, 512);
    for (let f = 0; f < 5; f++) {
      const y = f * 102;
      const g = x.createLinearGradient(0, y, 0, y + 102);
      g.addColorStop(0, "#ffe6b8");
      g.addColorStop(0.2, "#f3bd77");
      g.addColorStop(0.75, "#a86f3c");
      g.addColorStop(1, "#3b2a20");
      x.fillStyle = g;
      x.fillRect(0, y, 512, 96);
      for (let i = 0; i < 26; i++) {
        x.fillStyle = ["rgb(255 246 224 / .75)", "rgb(40 26 20 / .55)", "rgb(150 200 220 / .4)"][i % 3];
        x.fillRect(roll() * 512, y + 18 + roll() * 50, 5 + roll() * 26, 6 + roll() * 28);
      }
    }
    x.fillStyle = "rgb(24 32 34 / .95)";
    for (let i = 0; i <= 26; i++) x.fillRect(0, i * 19.7, 512, 2.6);
    for (let i = 0; i <= 10; i++) x.fillRect(i * 51.2 - 2, 0, 4, 512);
  });
  const glass = new MeshStandardMaterial({ color: 0x33474c, roughness: 0.12, metalness: 0.2, emissive: 0xffffff, emissiveMap: inside, emissiveIntensity: 0.85, side: DoubleSide });
  eight(sheet(24, 8, (u, v) => {
    const s = u * 2 - 1, foot = new Vector3(s * 14.5, 16.5, 42), x = s * 18.5, z = 54;
    return foot.lerp(new Vector3(x, under(x, z), z), v);
  }), glass);

  // Ləçəklərin arasında ağ dayaqlar
  const pier = sheet(4, 5, (u, v) => {
    const s = u * 2 - 1, half = mix(6.4, 2.6, v) * (v > 0.35 && v < 0.6 ? 1.12 : 1);
    return new Vector3(s * half, mix(16.5, 28, v), mix(45, 53, v) + (1 - Math.abs(s)) * 2.4);
  }).rotateY(22.5 * rad);
  eight(pier, new MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.6, emissive: 0xffe0bd, emissiveIntensity: 0.22, side: DoubleSide, flatShading: true }));

  // Tünd maili kürsü və onun hər üzündə tağlı vitrin
  const slate = new MeshStandardMaterial({ color: 0x2c2f35, roughness: 0.55, metalness: 0.25, flatShading: true });
  const base = new Mesh(new CylinderGeometry(49, 66, 13.5, 8, 1).rotateY(22.5 * rad), slate);
  base.position.y = 10;
  const skirt = new Mesh(new CylinderGeometry(66, 66, 3.4, 8, 1).rotateY(22.5 * rad), slate);
  skirt.position.y = 1.7;
  const arch = (w: number, h: number) => new Shape().moveTo(-w, 0).quadraticCurveTo(0, h * 2, w, 0).lineTo(-w, 0);
  eight(new ExtrudeGeometry(arch(23, 10.2), { depth: 16, bevelEnabled: false, curveSegments: 20 }).translate(0, 0.2, 46), slate);
  const shop = new ShapeGeometry(arch(21.8, 9.2), 20).translate(0, 0.3, 62.2), su = shop.getAttribute("uv");
  for (let i = 0; i < su.count; i++) su.setXY(i, su.getX(i) / 22, su.getY(i) / 24);
  eight(shop, glass);
  mall.add(base, skirt);

  // Ortadakı "alov" qülləsi: terrakota və şüşə zolaqlar burulub qalxır
  const twist = paint(512, 256, (x) => {
    x.fillStyle = "#5c7f8b";
    x.fillRect(0, 0, 512, 256);
    for (let k = -2; k < 5; k++) {
      x.fillStyle = "#b65a34";
      x.beginPath();
      x.moveTo(k * 170, 256);
      x.bezierCurveTo(k * 170 + 40, 160, k * 170 + 90, 90, k * 170 + 170, 0);
      x.lineTo(k * 170 + 268, 0);
      x.bezierCurveTo(k * 170 + 200, 100, k * 170 + 130, 170, k * 170 + 104, 256);
      x.fill();
    }
    x.fillStyle = "rgb(20 20 24 / .4)";
    for (let i = 0; i < 32; i++) x.fillRect(0, i * 8, 512, 1.4);
    for (let i = 0; i < 64; i++) x.fillRect(i * 8, 0, 1.2, 256);
  });
  const profile = [[14.6, 34], [14.8, 42], [14.2, 48], [12.6, 54], [10, 59], [7, 62.4], [4.6, 64], [4.4, 66], [0, 66]].map(([r, y]) => new Vector2(r, y));
  mall.add(new Mesh(new LatheGeometry(profile, 40), new MeshStandardMaterial({ map: twist, roughness: 0.4, metalness: 0.15, emissive: 0xffffff, emissiveMap: twist, emissiveIntensity: 0.4 })));

  // Sahilə birləşən meydan və dəmir şpuntlu yan
  const stone = new MeshStandardMaterial({ color: 0x8d8378, roughness: 0.95 }), rust = new MeshStandardMaterial({ color: 0x5d3d28, roughness: 0.9 });
  const quay = new Mesh(new CylinderGeometry(86, 86, 4, 48), [rust, stone, rust]), neck = new Mesh(new BoxGeometry(120, 4, 230), stone);
  quay.position.y = -2;
  neck.position.set(0, -2.02, -150);
  mall.add(quay, neck);
  return mall;
}

/* Şəhər ------------------------------------------------------------------------ */

/** Alov qülləsi: yumru üçbucaq planı yuxarı daralır və alov dili kimi bir yana əyilir */
const flameTower = (high: number, wide: number, lean: number) => sheet(36, 40, (u, v) => {
  const a = u * Math.PI * 2, r = wide * (0.8 + 0.34 * Math.sin(Math.min(1, v / 0.8) * Math.PI * 0.62)) * Math.max(0, 1 - v ** 3.1) ** 0.72 * (1 + 0.13 * Math.cos(3 * a));
  return new Vector3(Math.cos(a) * r + lean * v ** 2.4, v * high, Math.sin(a) * r * 0.74);
});
const flames = () => paint(256, 512, (x) => {
  const g = x.createLinearGradient(0, 512, 0, 0), roll = dice(9);
  g.addColorStop(0, "#e8641e");
  g.addColorStop(0.3, "#d8431c");
  g.addColorStop(0.62, "#93304a");
  g.addColorStop(0.85, "#4c4a72");
  g.addColorStop(1, "#6b7ba0");
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 512);
  // LED ekranda qalxan alov dilləri
  for (let i = 0; i < 34; i++) {
    const px = roll() * 256, w = 9 + roll() * 20, h = 90 + roll() * 190, py = 512 - h - roll() * 210;
    const d = x.createLinearGradient(0, py, 0, py + h);
    d.addColorStop(0, "rgb(255 190 80 / 0)");
    d.addColorStop(0.35, "rgb(255 150 50 / .55)");
    d.addColorStop(1, "rgb(255 210 110 / .5)");
    x.fillStyle = d;
    x.beginPath();
    x.moveTo(px, py + h);
    x.quadraticCurveTo(px - w, py + h * 0.5, px + w * 0.3, py);
    x.quadraticCurveTo(px + w, py + h * 0.5, px, py + h);
    x.fill();
  }
  x.fillStyle = "rgb(20 10 24 / .45)";
  for (let y = 0; y < 512; y += 8) x.fillRect(0, y, 256, 2.6);
  for (let i = 0; i < 256; i += 16) x.fillRect(i, 0, 1.6, 512);
});

/** Binalar bir həndəsədir. Pəncərə teksturunun bir döşəməsi 25,6 metrdir (8 mərtəbə) */
class City {
  p: number[] = [];
  n: number[] = [];
  t: number[] = [];
  c: number[] = [];
  add(at: Vector3, w: number, d: number, h: number, ry: number, tint: Color, shift: number) {
    const cos = Math.cos(ry), sin = Math.sin(ry), put = (x: number, y: number, z: number) => [at.x + x * cos + z * sin, at.y + y, at.z - x * sin + z * cos];
    const face = (a: number[], b: number[], nx: number, nz: number, len: number) => {
      const u = shift / 8, v = Math.floor(shift * 5) / 8, U = u + Math.max(1, Math.round(len / 3.2)) / 8, V = v + h / 25.6;
      const q = [put(a[0], 0, a[1]), put(b[0], 0, b[1]), put(b[0], h, b[1]), put(a[0], h, a[1])], uv = [[u, v], [U, v], [U, V], [u, V]];
      for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...q[i]); this.t.push(...uv[i]); this.n.push(nx * cos + nz * sin, 0, -nx * sin + nz * cos); this.c.push(tint.r, tint.g, tint.b); }
    };
    const x = w / 2, z = d / 2;
    face([-x, z], [x, z], 0, 1, w);
    face([x, z], [x, -z], 1, 0, d);
    face([-x, -z], [-x, z], -1, 0, d);
    // Dam: pəncərəsiz künc teksturdan
    const top = [put(-x, h, z), put(x, h, z), put(x, h, -z), put(-x, h, -z)];
    for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...top[i]); this.t.push(0.004, 0.004); this.n.push(0, 1, 0); this.c.push(tint.r * 0.5, tint.g * 0.5, tint.b * 0.5); }
  }
  geometry() {
    const g = new BufferGeometry();
    for (const [k, list, size] of [["position", this.p, 3], ["normal", this.n, 3], ["uv", this.t, 2], ["color", this.c, 3]] as const) g.setAttribute(k, new BufferAttribute(new Float32Array(list), size));
    return g;
  }
}
/** Fasad və yanan pəncərələr */
function facade() {
  const roll = dice(21), cells: [number, number, string | null, number][] = [];
  for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) cells.push([c * 32, r * 32, roll() < (c < 8 ? 0.16 : 0.42) ? ["#ffcf86", "#ffe0ae", "#ffb765", "#dcecff"][Math.floor(roll() * 3.5)] : null, 0.55 + roll() * 0.45]);
  const draw = (lit: boolean) => paint(512, 512, (x) => {
    x.fillStyle = lit ? "#000000" : "#ffffff";
    x.fillRect(0, 0, 512, 512);
    for (const [cx, cy, color, k] of cells) {
      if (!lit) { x.fillStyle = "rgb(0 0 0 / .1)"; x.fillRect(cx, cy + 29, 32, 3); }
      x.globalAlpha = lit ? k : 1;
      x.fillStyle = lit ? color ?? "#000000" : "#3c4250";
      if (cx || cy < 480) x.fillRect(cx + 9, cy + 7, 14, 17);
      x.globalAlpha = 1;
    }
  });
  const pair = [draw(false), draw(true)];
  // 16 pəncərə = 2 döşəmə
  for (const t of pair) t.repeat.set(0.5, 0.5);
  return pair;
}

export type Bay = { scene: Scene; /** Gəmi yırğalananda kamera da tərpənir */ render: (from: PerspectiveCamera, now: number) => void; dispose: () => void };

export function createBay(renderer: WebGLRenderer, calm: boolean): Bay {
  const scene = new Scene(), roll = dice(77), haze = new Color(0x6d5f7e);
  scene.fog = new FogExp2(haze, 0.000165);
  const camera = new PerspectiveCamera(50, 1, 1, 24000);
  const loader = new TextureLoader();

  /* Səma: qürubdan sonrakı buludlar, günəş şəhərin arxasında batıb */
  const skyMat = new MeshBasicMaterial({ color: 0x4a4666, side: DoubleSide, fog: false, toneMapped: false, depthWrite: false });
  const sky = new Mesh(new SphereGeometry(20000, 64, 32, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(-1, 1, 1), skyMat);
  sky.rotation.y = 62 * rad;
  sky.renderOrder = -1;
  scene.add(sky);
  loader.load(FILES + "sema.webp", (t) => {
    t.colorSpace = SRGBColorSpace;
    t.wrapS = RepeatWrapping;
    skyMat.map = t;
    skyMat.color.set(0xa7a2b8);
    skyMat.needsUpdate = true;
  });
  scene.add(new HemisphereLight(0xb3a6c4, 0x57443f, 2.4));
  const dusk = new DirectionalLight(0xff9c6a, 1.3);
  dusk.position.set(-900, 260, 200);
  scene.add(dusk);

  /* Dəniz */
  const water = new Water(new CircleGeometry(20000, 96), {
    textureWidth: 512, textureHeight: 512, sunDirection: new Vector3(-0.9, 0.16, 0.2).normalize(), sunColor: 0x53301f, waterColor: 0x0a1c28, distortionScale: 1.5, fog: true,
    waterNormals: loader.load(FILES + "dalga.webp", (t) => { t.wrapS = t.wrapT = RepeatWrapping; }),
  });
  water.rotation.x = -Math.PI / 2;
  water.position.y = -1.05;
  water.material.uniforms.size.value = 5;
  scene.add(water);
  // Əks olunma iki kadrdan bir çəkilir: dalğada fərqi görünmür, zəif kompüterdə isə sürəti saxlayır
  const mirror = water.onBeforeRender;
  let turn = 0;
  water.onBeforeRender = function (...args) { if (turn++ % 2 === 0) mirror.apply(this, args); };

  /* Sahil və yamaclar */
  const steps = [0, 0.5, 60, 110, 200, 330, 480, 650, 850, 1100, 1400, 1900, 2600];
  const land = sheet(120, steps.length - 1, (u, v) => {
    const a = mix(WEST, EAST, u), s = steps[Math.round(v * (steps.length - 1))];
    return place(a, shore(a) + s, s === 0 ? -2 : ground(a, s) - (s > 60 ? 0.6 : 0));
  });
  scene.add(new Mesh(land, new MeshStandardMaterial({ color: 0x2b2a2c, roughness: 1, side: DoubleSide })));
  // Üfüqdə Böyük Zirə adası
  const isle = new Mesh(new SphereGeometry(1, 32, 12).scale(1100, 46, 420), new MeshStandardMaterial({ color: 0x2a2630, roughness: 1 }));
  isle.position.copy(place(146, 6200, -8));
  scene.add(isle);

  /* Binalar: sahildə alçaq daş evlər, içəridə və təpədə hündürlər */
  const city = new City(), stone = [0xcbb591, 0xbda27c, 0xd6c6aa, 0xa89684, 0xb7aaa0, 0x8f8a8c], look = new Color();
  const FLAMES = { a: -88, r: shore(-88) + 640 };
  for (const [row, s] of [112, 168, 232, 305, 390, 490, 610, 750, 910, 1100, 1330, 1600].entries()) {
    const gap = 40 + row * 3.4;
    for (let a = WEST + 3; a < EAST - 1; ) {
      const r = shore(a) + s, w = 20 + roll() * 22, step = (gap / r / rad) * (0.85 + roll() * 0.5), here = a;
      a += step;
      if (Math.abs(here - FLAMES.a) * rad * r < 135 && Math.abs(r - FLAMES.r) < 130) continue;
      if (Math.abs(here + 101) * rad * r < 60 && s > 1200) continue;
      const tall = roll() < (row > 2 ? 0.16 : 0.03) + (here > 5 ? 0.12 : 0), h = tall ? 48 + roll() * 46 : (row < 2 ? 17 : 14) + roll() * (row < 2 ? 9 : 22);
      look.set(stone[Math.floor(roll() * stone.length)]).multiplyScalar(0.7 + roll() * 0.3);
      city.add(place(here, r + roll() * 18, ground(here, s) - 3), w, 14 + roll() * 12, h + 3, -here * rad + (roll() - 0.5) * 0.35, look, Math.floor(roll() * 16));
    }
  }
  // Port Baku və Ağ Şəhər qüllələri
  for (const [a, s, w, h] of [[8, 190, 44, 128], [10.4, 230, 40, 142], [12.6, 200, 36, 118], [-6, 300, 38, 96], [22, 260, 46, 104], [44, 240, 60, 110], [47, 320, 60, 92], [50, 260, 54, 124]]) city.add(place(a, shore(a) + s, 0), w, 30, h, -a * rad, look.set(0x7d8ea0), Math.floor(roll() * 16));
  const [walls, windows] = facade();
  scene.add(new Mesh(city.geometry(), new MeshStandardMaterial({ map: walls, vertexColors: true, roughness: 0.9, emissive: 0xffe6cc, emissiveMap: windows, emissiveIntensity: 0.85 })));

  /* Alov qüllələri */
  const led = flames(), fire = new MeshBasicMaterial({ map: led, color: 0xd8c8c4, side: DoubleSide });
  const base = ground(FLAMES.a, 640);
  for (const [da, dr, high, lean] of [[-3.4, 30, 182, 9], [0.2, -34, 161, -8], [3.4, 26, 165, 10]]) {
    const t = new Mesh(flameTower(high * 1.12, 27, lean), fire);
    t.position.copy(place(FLAMES.a + da, FLAMES.r + dr, base - 6));
    t.rotation.y = -FLAMES.a * rad;
    scene.add(t);
  }

  /* Teleqüllə: 310 metr */
  const mast = new Mesh(
    new LatheGeometry([[15, 0], [9, 30], [6, 90], [4.6, 172], [11, 178], [13, 184], [12, 192], [6, 197], [3.4, 206], [2.8, 236], [1.6, 262], [0.9, 310], [0, 311]].map(([r, y]) => new Vector2(r, y)), 20),
    new MeshStandardMaterial({ color: 0x9a8fa8, roughness: 0.6, emissive: 0x8f3fb8, emissiveIntensity: 0.6 }),
  );
  mast.position.copy(place(-101, shore(-101) + 1330, ground(-101, 1330)));
  scene.add(mast);

  /* Baku Eye: 60 metrlik çarx */
  const wheel = new Group(), white = new MeshBasicMaterial({ color: 0xe9f2ff }), neon = new MeshBasicMaterial({ color: 0x58b8ff });
  const spokes = join(Array.from({ length: 30 }, (_, i) => new CylinderGeometry(0.14, 0.14, 26, 5).translate(0, 13, 0).rotateZ(i * 12 * rad)));
  const cabins = join(Array.from({ length: 30 }, (_, i) => new SphereGeometry(1.25, 8, 6).translate(0, 29, 0).rotateZ(i * 12 * rad)));
  const spin = new Group().add(new Mesh(join([new TorusGeometry(27, 0.42, 8, 72), new TorusGeometry(25.4, 0.24, 6, 72)]), white), new Mesh(spokes, neon), new Mesh(cabins, white));
  spin.position.y = 33;
  const legs = new Mesh(join([-1, 1].flatMap((x) => [-1, 1].map((z) => new CylinderGeometry(0.6, 0.9, 36, 8).translate(0, -18, 0).rotateZ(x * 0.36).rotateX(z * 0.14).translate(0, 33, 0)))), new MeshStandardMaterial({ color: 0xe6e6ee, roughness: 0.5, emissive: 0x6d8cff, emissiveIntensity: 0.35 }));
  wheel.add(spin, legs);
  wheel.position.copy(place(-108.5, shore(-108.5) + 34, 3));
  wheel.rotation.y = 100 * rad;
  scene.add(wheel);

  /* Qız qalası */
  const amber = new MeshStandardMaterial({ color: 0xa88a62, roughness: 1, emissive: 0xffb070, emissiveIntensity: 0.05 });
  const maiden = new Mesh(join([new CylinderGeometry(8, 8.6, 29.5, 28).translate(0, 14.7, 0), new BoxGeometry(5, 29, 12).translate(0, 14.5, -11)]), amber);
  maiden.position.copy(place(-38, shore(-38) + 98, 3));
  maiden.rotation.y = 38 * rad;
  scene.add(maiden);

  /* SOCAR qülləsi və Crescent oteli buxtanın o biri tayında */
  const blue = new MeshStandardMaterial({ color: 0x5b7f9c, roughness: 0.25, metalness: 0.4, emissive: 0x2f7fd0, emissiveIntensity: 0.5, side: DoubleSide });
  const socar = new Mesh(sheet(24, 24, (u, v) => { const a = u * Math.PI * 2, k = 1 - 0.32 * v ** 2; return new Vector3(Math.cos(a) * 30 * k + 14 * Math.sin(v * Math.PI), v * 209, Math.sin(a) * 15 * k); }), blue);
  socar.position.copy(place(30, shore(30) + 330, 3));
  const crescent = new Mesh(new TorusGeometry(62, 15, 10, 40, Math.PI * 1.22).rotateZ(-0.11 * Math.PI), blue);
  crescent.position.copy(place(37, shore(37) - 40, 38));
  crescent.rotation.y = -37 * rad;
  scene.add(socar, crescent);

  /* Dəniz Mall */
  const mall = denizMall(), spot = place(-64, 385, 2.4);
  mall.position.copy(spot);
  mall.rotation.y = 64 * rad;
  scene.add(mall);

  /* Bulvarın ağacları */
  const trees: Matrix4[] = [], still = new Quaternion();
  for (let a = WEST + 4; a < 60; a += 0.42) for (const s of [18, 44, 74]) {
    const k = 3 + roll() * 2.6;
    trees.push(new Matrix4().compose(place(a + roll() * 0.3, shore(a) + s + roll() * 14, 3 + k * 1.1), still, new Vector3(k, k * 1.15, k)));
  }
  const wood = new InstancedMesh(new IcosahedronGeometry(1, 1), new MeshStandardMaterial({ color: 0x26351f, roughness: 1, emissive: 0x3a2c10, emissiveIntensity: 0.4, flatShading: true }), trees.length);
  trees.forEach((m, i) => wood.setMatrixAt(i, m));
  wood.frustumCulled = false;
  scene.add(wood);

  /* İşıqlar: bulvarın fənərləri yaxında iri, uzaq şəhərin işıqları nöqtə kimi */
  const dot = paint(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.18, "rgb(255 255 255 / .8)");
    g.addColorStop(0.45, "rgb(255 255 255 / .16)");
    g.addColorStop(1, "rgb(255 255 255 / 0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
  });
  const lights = (list: [Vector3, number][], size: number, near: boolean, opacity: number) => {
    const g = new BufferGeometry().setFromPoints(list.map(([p]) => p));
    g.setAttribute("color", new BufferAttribute(new Float32Array(list.flatMap(([, c]) => look.set(c).toArray())), 3));
    const m = new Points(g, new PointsMaterial({ map: dot, size, sizeAttenuation: near, vertexColors: true, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    m.frustumCulled = false;
    scene.add(m);
  };
  const lamps: [Vector3, number][] = [], far: [Vector3, number][] = [];
  for (let a = WEST + 2; a < 40; a += (17 / shore(a)) / rad) for (const s of [6, 58]) lamps.push([place(a, shore(a) + s, 9), s === 6 ? 0xffd9a0 : 0xffb868]);
  for (let i = 0; i < 40; i++) lamps.push([new Vector3(Math.sin(i * 9 * rad) * 83, 4.5, Math.cos(i * 9 * rad) * 83).applyAxisAngle(new Vector3(0, 1, 0), mall.rotation.y).add(spot), 0xffe2b4]);
  for (let i = 0; i < 2600; i++) {
    const a = mix(WEST, EAST, roll()), s = 90 + roll() ** 1.4 * 1700;
    far.push([place(a, shore(a) + s, ground(a, s) + 6 + roll() * 22), [0xffc070, 0xffd9a0, 0xffa850, 0xe4efff, 0xffe9c8][Math.floor(roll() * 5)]]);
  }
  // Uzaq sahil: üfüq boyu seyrək işıqlar
  for (let i = 0; i < 420; i++) far.push([place(mix(-150, 170, roll()), 5200 + roll() * 900, 4 + roll() * 14), 0xffb060]);
  lights(lamps, 13, true, 0.9);
  lights(far, 3.2 * Math.min(devicePixelRatio, 1.75), false, 0.75);

  /* Yaxınlıqda lövbər atmış yaxtalar */
  const shell = new Shape().moveTo(-2.1, 7).lineTo(2.1, 7).quadraticCurveTo(2.5, -2, 0, -8).quadraticCurveTo(-2.5, -2, -2.1, 7);
  const body = join([new ExtrudeGeometry(shell, { depth: 1.7, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 1.5, 0), new BoxGeometry(2.8, 1.2, 6).translate(0, 2.1, 1.5), new CylinderGeometry(0.07, 0.1, 15, 6).translate(0, 9, -0.6), new CylinderGeometry(0.09, 0.09, 5.4, 6).rotateX(Math.PI / 2).translate(0, 3.7, 2)]);
  const hulls = new MeshStandardMaterial({ color: 0xe9e6e2, roughness: 0.5 }), portholes = new MeshBasicMaterial({ color: 0xffc67a });
  const boats: Mesh[] = [[-39, 175, 40], [-31, 260, 120], [-97, 210, 70], [-118, 300, 15], [62, 190, 100], [78, 330, 30], [118, 240, 80]].map(([a, r, turn]) => {
    const boat = new Mesh(body, hulls), row = new Mesh(new BoxGeometry(2.86, 0.36, 4.6), portholes);
    row.position.set(0, 2.25, 1.6);
    boat.add(row);
    boat.position.copy(place(a, r, -1.05));
    boat.rotation.y = turn * rad;
    scene.add(boat);
    return boat;
  });

  const tilt = new Quaternion(), axis = new Vector3(0, 0, 1);
  return {
    scene,
    render(from, now) {
      const t = calm ? 0 : now / 1000;
      camera.fov = from.fov;
      camera.aspect = from.aspect;
      camera.position.copy(from.position);
      camera.quaternion.copy(from.quaternion);
      if (!calm) {
        camera.position.y += Math.sin(t / 1.9) * 0.05;
        camera.quaternion.premultiply(tilt.setFromAxisAngle(axis, Math.sin(t / 2.6) * 0.004));
        water.material.uniforms.time.value = t * 0.55;
        led.offset.y = Math.sin(t * 0.35) * 0.05;
        spin.rotation.z = t * 0.01;
        boats.forEach((b, i) => { b.rotation.z = Math.sin(t * 0.8 + i * 2) * 0.03; b.position.y = -1.05 + Math.sin(t * 0.7 + i) * 0.08; });
      }
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      renderer.render(scene, camera);
    },
    dispose() {
      scene.traverse((x) => {
        if (!(x instanceof Mesh || x instanceof Points)) return;
        x.geometry.dispose();
        if (x instanceof InstancedMesh) x.dispose();
        for (const m of [x.material].flat() as Material[]) {
          for (const v of Object.values(m)) if ((v as Texture | null)?.isTexture) (v as Texture).dispose();
          m.dispose();
        }
      });
      const { mirrorSampler, normalSampler } = water.material.uniforms;
      mirrorSampler.value?.dispose();
      normalSampler.value?.dispose();
    },
  };
}
