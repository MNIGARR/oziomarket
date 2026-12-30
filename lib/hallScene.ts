/**
 * Kinozio məkanının 3D zalı (components/HallPicker.tsx). Vahid metrdir, ekran z = 0-dadır və +z-yə baxır (lib/kinozio.ts, spotsOf).
 * İki görünüş var: bütün zal (fırlanır, masa seçilir) və seçilən yerdən baxış (sürüşdürəndə baş dönür).
 */
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DoubleSide, Euler, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh, LinearFilter,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, NeutralToneMapping, Object3D, PerspectiveCamera, PlaneGeometry, PMREMGenerator, PointLight, Quaternion, Raycaster, RepeatWrapping, RingGeometry, Scene, Shape, ShapeGeometry,
  SphereGeometry, SpotLight, SRGBColorSpace, TextureLoader, TorusGeometry, TubeGeometry, Vector2, Vector3, VideoTexture, WebGLRenderer,
  type Material, type Texture,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createBay } from "./bakuBay";
import { screens, spotsOf, type Place, type Spot } from "./kinozio";

export type HallScene = {
  /** Seçilmiş yerlər işıqlanır */
  pick: (ids: string[]) => void;
  /** Həmin yerdə oturub ekrana baxır */
  sit: (id: string, seat: number) => void;
  /** Bütün zala qayıdır */
  stand: () => void;
  sound: (on: boolean) => void;
  dispose: () => void;
};
type Options = {
  taken: Set<string>;
  /** Ekrandakı kadr və varsa treyler */
  still: string;
  video?: string;
  /** Kafenin divarındakı afişalar */
  posters: string[];
  calm: boolean;
  onPick: (id: string) => void;
  onHover: (id: string | null, x: number, y: number) => void;
};

const PINK = 0xff2f74;
const GOLD = 0xffc23d;
/** Gəmidəki pufiklər. Sarı yoxdur, çünki seçilən yer qızılı olur */
const POUFS = [0xf2641c, 0xc9141c, 0x5f1a86, 0x1440a8, 0x7fae12, 0x3f8fc0, 0xd81b2a, 0x7a2296];

/* Köməkçilər ----------------------------------------------------------------- */

const at = <T extends BufferGeometry>(g: T, x: number, y: number, z: number, rx = 0, ry = 0) => (g.rotateX(rx).rotateY(ry).translate(x, y, z), g);
const box = (w: number, h: number, d: number, r = 0.05) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
/** Bir neçə hissə bir həndəsə olur. Bəzi həndəsələrin indeksi yoxdur, ona görə hamısı indekssiz birləşir */
const join = (...parts: BufferGeometry[]) => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;

function paint(w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}
const tone = (hex: string, by: number) => `#${new Color(hex).offsetHSL(0, 0, by).getHexString()}`;

const bricks = (color: string, repeat: [number, number]) =>
  paint(512, 512, (x) => {
    x.fillStyle = tone(color, -0.16);
    x.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 16; r++) for (let c = -1; c < 8; c++) {
      x.fillStyle = tone(color, (Math.random() - 0.5) * 0.11);
      x.fillRect(c * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28);
    }
  }, repeat);
const planks = (color: string, repeat: [number, number]) =>
  paint(512, 512, (x) => {
    for (let i = 0; i < 8; i++) {
      x.fillStyle = tone(color, (Math.random() - 0.5) * 0.07);
      x.fillRect(i * 64, 0, 64, 512);
      x.fillStyle = "rgb(0 0 0 / .07)";
      for (let k = 0; k < 14; k++) x.fillRect(i * 64 + Math.random() * 62, 0, 1 + Math.random() * 2, 512);
      x.fillStyle = "rgb(0 0 0 / .5)";
      x.fillRect(i * 64, 0, 2, 512);
      x.fillRect(i * 64, Math.random() * 512, 64, 2);
    }
  }, repeat);
/** Yumşaq işıq ləkəsi */
const glow = () =>
  paint(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgb(255 255 255 / .9)");
    g.addColorStop(0.35, "rgb(255 255 255 / .3)");
    g.addColorStop(1, "rgb(255 255 255 / 0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
  });

/** Terrasdan görünən gecə Bakısı: Alov qüllələri, teleqüllə, evlər və dəniz */
const skyline = () =>
  paint(2048, 768, (x) => {
    const sky = x.createLinearGradient(0, 0, 0, 768);
    sky.addColorStop(0, "#070b1c");
    sky.addColorStop(0.55, "#1c2450");
    sky.addColorStop(0.8, "#6a3f6e");
    sky.addColorStop(0.9, "#c06a5c");
    sky.addColorStop(1, "#1a1a2c");
    x.fillStyle = sky;
    x.fillRect(0, 0, 2048, 768);
    for (let i = 0; i < 420; i++) {
      x.fillStyle = `rgb(255 255 255 / ${Math.random() * 0.8})`;
      x.fillRect(Math.random() * 2048, Math.random() * 420, 1.6, 1.6);
    }
    const houses = (base: number, high: number, color: string, lit: number) => {
      for (let hx = 0; hx < 2048; ) {
        const w = 34 + Math.random() * 60, h = high * (0.4 + Math.random() * 0.6);
        x.fillStyle = color;
        x.fillRect(hx, base - h, w, h + 200);
        for (let wy = base - h + 8; wy < base; wy += 13) for (let wx = hx + 6; wx < hx + w - 8; wx += 12) if (Math.random() < lit) {
          x.fillStyle = Math.random() < 0.8 ? "#ffd48a" : "#bfe0ff";
          x.fillRect(wx, wy, 5, 6);
        }
        hx += w + 2;
      }
    };
    houses(690, 120, "#232a4c", 0.25);
    const flame = (cx: number, w: number, h: number) => {
      const g = x.createLinearGradient(0, 690 - h, 0, 690);
      g.addColorStop(0, "#ffb14a");
      g.addColorStop(0.5, "#f0503c");
      g.addColorStop(1, "#7c2350");
      x.fillStyle = g;
      x.beginPath();
      x.moveTo(cx - w / 2, 690);
      x.bezierCurveTo(cx - w * 0.75, 690 - h * 0.5, cx - w * 0.2, 690 - h * 0.7, cx + w * 0.06, 690 - h);
      x.bezierCurveTo(cx + w * 0.4, 690 - h * 0.7, cx + w * 0.7, 690 - h * 0.45, cx + w / 2, 690);
      x.fill();
    };
    for (const from of [430, 1500]) {
      flame(from, 74, 300);
      flame(from + 84, 78, 350);
      flame(from + 168, 70, 270);
    }
    // Teleqüllə: yuxarı daralan gövdə, işıqlı halqa və antena
    const mast = x.createLinearGradient(0, 330, 0, 690);
    mast.addColorStop(0, "#c25aa0");
    mast.addColorStop(1, "#3d3f70");
    x.fillStyle = mast;
    x.beginPath();
    for (const [mx, my] of [[1080, 690], [1097, 470], [1101, 400], [1103, 300], [1105, 300], [1107, 400], [1111, 470], [1128, 690]]) x.lineTo(mx, my);
    x.fill();
    for (const [r, my] of [[15, 452], [11, 440], [7, 430]]) {
      x.fillStyle = r === 15 ? "#ffd48a" : "#e07ab0";
      x.beginPath();
      x.ellipse(1104, my, r, 6, 0, 0, 7);
      x.fill();
    }
    houses(730, 90, "#141830", 0.32);
  });

/** Damalı adyal */
const plaid = () =>
  paint(256, 256, (x) => {
    x.fillStyle = "#efe6dc";
    x.fillRect(0, 0, 256, 256);
    for (const [from, w, c] of [[0, 52, "rgb(96 30 78 / .5)"], [76, 12, "rgb(20 24 52 / .6)"], [104, 60, "rgb(196 48 58 / .45)"], [190, 10, "rgb(20 24 52 / .6)"], [216, 22, "rgb(233 150 60 / .5)"]] as const) {
      x.fillStyle = c;
      x.fillRect(from, 0, w, 256);
      x.fillRect(0, from, 256, w);
    }
  });
/** Yastığın naxışı: rəngi hər yastığın özü verir */
const cushion = () =>
  paint(256, 256, (x) => {
    x.fillStyle = "#ffffff";
    x.fillRect(0, 0, 256, 256);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      x.save();
      x.translate(32 + c * 64, 32 + r * 64);
      x.rotate(Math.PI / 4);
      x.fillStyle = (r + c) % 2 ? "rgb(40 20 40 / .55)" : "rgb(40 20 40 / .22)";
      x.fillRect(-19, -19, 38, 38);
      x.fillStyle = "#ffffff";
      x.fillRect(-8, -8, 16, 16);
      x.restore();
    }
  });
/* Mebel ----------------------------------------------------------------------- */

/** Pufikin üstü: vahid kürənin nöqtəsi altı enli, arxası hündür, ortası batıq kisəyə keçir. Tikişlər və qırışlar bərabər deyil */
function poufSkin(x: number, y: number, z: number, out = 1) {
  const a = Math.atan2(x, z), len = Math.hypot(x, z) || 1;
  const seam = Math.abs(Math.cos(a * 3)) ** 60, fold = Math.sin(a * 11 + y * 6 + Math.sin(a * 3) * 2) * 0.5 + Math.sin(a * 5 - y * 11) * 0.5;
  const wide = out * 0.5 * Math.sqrt(Math.max(0, 1 - y * y)) ** 0.7 * (1 - seam * 0.014 + fold * 0.017 + Math.sin(a * 2 + 1) * 0.015);
  const t = Math.min(1, Math.max(0, (z + 0.35) / 1.15)), back = t * t * (3 - 2 * t);
  const dent = 0.17 * Math.exp(-(x * x + (z + 0.12) ** 2) / 0.2);
  return new Vector3((x / len) * wide, y < 0 ? 0.2 + y * 0.2 : 0.2 + y * (0.23 + back * 0.47 - dent + fold * 0.02), (z / len) * wide);
}
function pouf() {
  const cols = 64, rows = 40, g = new SphereGeometry(1, cols, rows), p = g.getAttribute("position"), n = g.getAttribute("normal"), uv = g.getAttribute("uv");
  for (let i = 0; i < p.count; i++) {
    const v = poufSkin(p.getX(i), p.getY(i), p.getZ(i));
    p.setXYZ(i, v.x, v.y, v.z);
    uv.setXY(i, uv.getX(i) * 7, uv.getY(i) * 3.5);
  }
  g.computeVertexNormals();
  // Toxuma birləşən yerdə normallar bərabərləşir ki, xətt görünməsin
  const a = new Vector3(), b = new Vector3();
  for (let r = 0; r <= rows; r++) {
    const i = r * (cols + 1), k = i + cols;
    a.fromBufferAttribute(n as BufferAttribute, i).add(b.fromBufferAttribute(n as BufferAttribute, k)).normalize();
    n.setXYZ(i, a.x, a.y, a.z);
    n.setXYZ(k, a.x, a.y, a.z);
  }
  return g;
}
/** Dolu yastıq: kənarları nazik, ortası qalın, küncləri bir az dartılıb */
function pillow(w: number, h: number, thick: number) {
  const side = (s: 1 | -1) => {
    const g = new PlaneGeometry(1, 1, 14, 14), p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) * 2, y = p.getY(i) * 2, pinch = 1 - 0.07 * (1 - x * x * y * y);
      p.setXYZ(i, (x * w * pinch) / 2, (y * h * pinch) / 2, s * thick * ((1 - x ** 4) * (1 - y ** 4)) ** 0.55);
    }
    if (s < 0) { const ix = g.index!; for (let i = 0; i < ix.count; i += 3) { const t = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, t); } }
    g.computeVertexNormals();
    return g;
  };
  return join(side(1), side(-1));
}
/** Arxadakı fermuar */
const zip = () => new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 14 }, (_, i) => {
  const up = 1.15 - i * 0.115;
  return poufSkin(0.12, Math.sin(up), Math.cos(up), 1.004);
})), 40, 0.007, 5);

/** Hissələr ekrana (−z) baxan oturacaq üçündür: soft rəngini dəyişən üzlük, hard ayaq və qollar. rise: adamın oturduğu hündürlük */
function furniture(kind: Place["kind"]) {
  if (kind === "gemi")
    return { soft: pouf(), hard: zip(), rise: 0.3 };
  if (kind === "zal")
    return {
      soft: join(box(0.52, 0.15, 0.52).translate(0, 0.44, 0), at(box(0.54, 0.74, 0.13, 0.06), 0, 0.82, 0.29, 0.16), at(box(0.42, 0.16, 0.09, 0.04), 0, 1.12, 0.27, 0.16)),
      hard: join(box(0.07, 0.2, 0.5, 0.03).translate(-0.31, 0.56, 0.02), box(0.07, 0.2, 0.5, 0.03).translate(0.31, 0.56, 0.02), box(0.5, 0.36, 0.3, 0.02).translate(0, 0.18, 0.08)),
      rise: 0.5,
    };
  if (kind === "terras")
    return {
      soft: join(box(0.86, 0.24, 0.78, 0.09).translate(0, 0.32, 0), at(box(0.86, 0.5, 0.22, 0.1), 0, 0.6, 0.34, 0.2), box(0.16, 0.3, 0.78, 0.07).translate(-0.42, 0.44, 0), box(0.16, 0.3, 0.78, 0.07).translate(0.42, 0.44, 0)),
      hard: box(0.9, 0.16, 0.76, 0.02).translate(0, 0.1, 0),
      rise: 0.42,
    };
  const legs = [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]].map(([x, z]) => new CylinderGeometry(0.017, 0.012, 0.44, 8).translate(x, 0.22, z));
  return {
    // Arxası yarımdairədir
    soft: join(new CylinderGeometry(0.25, 0.23, 0.09, 24).translate(0, 0.47, 0), ...[-62, -31, 0, 31, 62].map((d) => { const a = (d * Math.PI) / 180; return at(box(0.17, 0.36, 0.06, 0.03), Math.sin(a) * 0.25, 0.68, Math.cos(a) * 0.25, 0.1, a); })),
    hard: join(...legs),
    rise: 0.5,
  };
}

/** Zalın sakinləri: tutulmuş yerlərdə oturub ekrana baxırlar */
function people(rise: number, /** Pufikdə arxaya yayxanır, ayaqlarını uzadır */ lounge = false) {
  const lean = <T extends BufferGeometry>(g: T, by: number) => (lounge ? (g.translate(0, -rise, -0.11).rotateX(by).translate(0, rise, 0), g) : g);
  const leg = (x: number) => (lounge ? at(new CapsuleGeometry(0.075, 0.62, 3, 8), x, rise + 0.03, -0.3, 1.32) : at(new CapsuleGeometry(0.075, 0.34, 3, 8), x, rise + 0.08, -0.12, Math.PI / 2));
  return {
    body: join(lean(new CapsuleGeometry(0.17, 0.3, 4, 12).scale(1.25, 1, 0.8).translate(0, rise + 0.3, 0.1), 0.5), leg(-0.11), leg(0.11)),
    head: lean(new SphereGeometry(0.105, 18, 14).scale(0.9, 1.15, 1).translate(0, rise + 0.75, 0.05), 0.5),
    hair: lean(new SphereGeometry(0.118, 18, 14).scale(0.95, 1.08, 1).translate(0, rise + 0.79, 0.075), 0.5),
  };
}

/* Səhnə ------------------------------------------------------------------------ */

export function createHall(canvas: HTMLCanvasElement, place: Place, o: Options): HallScene {
  const { kind } = place, view = screens[kind], spots = spotsOf(place), out = kind === "terras", sea = kind === "gemi";
  const last = spots.at(-1)!;
  const deep = last.z + (kind === "zal" ? 1.7 : sea ? 2.1 : 2.6), wide = kind === "zal" ? 13.4 : out ? 12 : sea ? 5.9 : 11.4, high = kind === "zal" ? 8.6 : sea ? 2.9 : 4.7;

  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = NeutralToneMapping;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  const scene = new Scene();
  // Gəmidə arxa plan ayrıca səhnədir: şəhər kilometrlərlə uzaqdadır, salon isə bir neçə metrdir
  const bay = sea ? createBay(renderer, o.calm) : undefined;
  if (bay) renderer.autoClear = false;
  else scene.background = new Color(out ? 0x0a0f24 : 0x0c080b);
  if (sea) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.autoUpdate = false; // heç nə yerini dəyişmir, kölgə bir dəfə hesablanır
  }
  const paintAll = (now: number) => {
    if (bay) {
      renderer.clear();
      bay.render(camera, now);
      renderer.clearDepth();
    }
    renderer.render(scene, camera);
  };
  const pmrem = new PMREMGenerator(renderer), studio = new RoomEnvironment();
  const env = pmrem.fromScene(studio, 0.04);
  studio.dispose();
  pmrem.dispose();
  scene.environment = env.texture;

  const mat = (color: number | string, roughness = 0.8, more: Partial<MeshStandardMaterial> = {}) => new MeshStandardMaterial({ color, roughness, ...more } as object);
  const put = (g: BufferGeometry, m: Material, x = 0, y = 0, z = 0) => {
    const mesh = new Mesh(g, m);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  };
  /** Eyni həndəsənin çoxlu surəti */
  const many = (g: BufferGeometry, m: Material, places: Matrix4[]) => {
    const mesh = new InstancedMesh(g, m, places.length);
    places.forEach((p, i) => mesh.setMatrixAt(i, p));
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const dummy = new Object3D();
  const spotAt = (x: number, y: number, z: number, ry = 0, s = 1) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    return dummy.matrix.clone();
  };
  const spotGlow = glow();
  /** Gəminin hazır materialları (public/modeller/gemi/MENBE.txt) */
  const loader = new TextureLoader();
  const cloth = (name: string, x: number, y: number, color = false) => {
    const t = loader.load(`/modeller/gemi/${name}.webp`);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(x, y);
    t.anisotropy = 8;
    if (color) t.colorSpace = SRGBColorSpace;
    return t;
  };
  const shine = (color: number, power: number) => new MeshBasicMaterial({ map: spotGlow, color, transparent: true, opacity: power, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  /** Zalın öz işıqları: film başlayanda (oturanda) sönükləşir */
  const lamps: { set: (level: number) => void }[] = [];
  const dimLight = (l: PointLight | HemisphereLight, floor: number) => {
    const full = l.intensity;
    lamps.push({ set: (k) => { l.intensity = full * (floor + (1 - floor) * k); } });
    scene.add(l);
    return l;
  };
  const dimGlow = (m: MeshBasicMaterial, floor: number) => {
    const full = m.opacity;
    lamps.push({ set: (k) => { m.opacity = full * (floor + (1 - floor) * k); } });
    return m;
  };

  /* Ekran */
  const picture = new MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const middle = view.bottom + view.high / 2;
  put(box(view.wide + 0.3, view.high + 0.3, 0.12, 0.03), mat(0x050506, 0.5), 0, middle, -0.09);
  put(new PlaneGeometry(view.wide, view.high), new MeshBasicMaterial({ color: 0x000000 }), 0, middle, -0.005);
  const film = put(new PlaneGeometry(view.wide, view.high), picture, 0, middle, 0.002);
  /** Kadr kəsilmir: nisbəti fərqlidirsə, qara zolaq qalır */
  const fitFilm = (w: number, h: number) => {
    const k = w / h / (view.wide / view.high);
    film.scale.set(Math.min(1, k), Math.min(1, 1 / k), 1);
  };
  const still = new TextureLoader().load(o.still, (t) => { fitFilm(t.image.width, t.image.height); glowFrom(t.image); });
  still.colorSpace = SRGBColorSpace;
  picture.map = still;

  /** Ekrandan zala düşən işıq kadrın rəngindədir */
  const beam = new SpotLight(0xbfd0ff, sea ? 20 : 60, 0, 1.15, 0.9, 1.25);
  beam.position.set(0, middle, 0.3);
  beam.target.position.set(0, 0.6, deep);
  const halo = new PointLight(0xbfd0ff, sea ? 1.4 : 5, 9, 1.4);
  halo.position.set(0, middle, 1.4);
  if (sea) {
    beam.castShadow = true;
    beam.shadow.mapSize.set(2048, 2048);
    beam.shadow.bias = -0.0006;
    beam.shadow.normalBias = 0.02;
    beam.shadow.radius = 5;
    renderer.shadowMap.needsUpdate = true;
  }
  scene.add(beam, beam.target, halo);
  const aim = new Color(0xbfd0ff);
  const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  probe.canvas.width = probe.canvas.height = 4;
  function glowFrom(source: CanvasImageSource) {
    probe.drawImage(source, 0, 0, 4, 4);
    const d = probe.getImageData(0, 0, 4, 4).data;
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < 64; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    aim.setRGB(r / 4080 + 0.06, g / 4080 + 0.06, b / 4080 + 0.07, SRGBColorSpace).multiplyScalar(2.6);
  }

  let clip: HTMLVideoElement | undefined, moving: VideoTexture | undefined;
  if (o.video) {
    clip = Object.assign(document.createElement("video"), { src: o.video, muted: true, loop: true, playsInline: true, preload: "auto" });
    clip.addEventListener("playing", () => {
      if (moving) return;
      moving = new VideoTexture(clip!);
      moving.colorSpace = SRGBColorSpace;
      moving.minFilter = LinearFilter;
      picture.map = moving;
      picture.needsUpdate = true;
      fitFilm(clip!.videoWidth, clip!.videoHeight);
    });
  }

  /* Otaq: divarlar yalnız içəridən görünür, ona görə kamera çöldən də zalı göstərir */
  const wall = (w: number, h: number, m: Material, x: number, y: number, z: number, ry: number) => { put(new PlaneGeometry(w, h), m, x, y, z).rotation.y = ry; };
  const floor = put(new PlaneGeometry(wide, deep + 0.6), kind === "zal" ? mat(tone(place.wall, -0.04), 0.95) : sea ? mat(0xffc12e, 1, { map: cloth("xalca-d", 9, 18, true), normalMap: cloth("xalca-n", 9, 18), normalScale: new Vector2(0.8, 0.8) }) : mat(0xffffff, out ? 0.75 : 0.5, { map: planks(out ? "#6f543d" : "#5e3d28", out ? [3, 3] : [2.5, 3]) }), 0, 0, deep / 2 - 0.3);
  floor.rotation.x = -Math.PI / 2;
  if (sea) (floor.material as MeshStandardMaterial).color.multiplyScalar(3.2); // toxumanın kölgəsi rəngi tündləşdirir

  // Pillələr
  const rowsOf = [...new Map(spots.map((s) => [s.row, s])).values()].filter((s) => s.y > 0);
  const step = kind === "zal" ? 0.36 : 0.24;
  const stepMat = kind === "zal" ? mat(tone(place.wall, -0.02), 0.95) : (floor.material as Material);
  const strip = dimGlow(new MeshBasicMaterial({ color: kind === "zal" ? 0xff9a5c : 0xffc98a, transparent: true, opacity: 0.85, toneMapped: false }), 0.4);
  for (const s of rowsOf) {
    const from = s.z - (kind === "zal" ? 0.62 : 1.24);
    put(new BoxGeometry(wide, step, deep - from), stepMat, 0, s.y - step / 2, (from + deep) / 2);
    put(new BoxGeometry(wide, 0.02, 0.02), strip, 0, s.y - 0.03, from - 0.005);
  }

  if (out) {
    const sky = new Mesh(new CylinderGeometry(34, 34, 25, 64, 1, true), new MeshBasicMaterial({ map: skyline(), side: DoubleSide, toneMapped: false }));
    (sky.material.map as Texture).repeat.x = -1;
    (sky.material.map as Texture).wrapS = RepeatWrapping;
    sky.position.set(0, 8.5, deep / 2);
    scene.add(sky);
  }
  if (out) {
    // Şüşə məhəccər və dirəklər
    const glass = new MeshStandardMaterial({ color: 0xa9c6ff, roughness: 0.08, transparent: true, opacity: 0.13, side: DoubleSide, depthWrite: false });
    const metal = mat(0x2b2f3a, 0.45, { metalness: 0.7 });
    for (const x of [-wide / 2, wide / 2]) {
      const pane = put(new PlaneGeometry(deep, 1.05), glass, x, last.y + 0.55, deep / 2);
      pane.rotation.y = Math.PI / 2;
      put(new BoxGeometry(0.06, 0.05, deep), metal, x, last.y + 1.1, deep / 2);
      for (const z of [0.1, deep / 2, deep]) put(new BoxGeometry(0.12, high, 0.12), metal, x, high / 2, z);
      put(new BoxGeometry(0.12, 0.12, deep), metal, x, high, deep / 2);
      // Qızdırıcı
      put(new CylinderGeometry(0.03, 0.03, 2.3, 10), metal, x * 0.93, 1.15, deep * 0.45);
      put(new ConeGeometry(0.42, 0.18, 24), metal, x * 0.93, 2.42, deep * 0.45);
      put(new CylinderGeometry(0.1, 0.12, 0.26, 16), dimGlow(new MeshBasicMaterial({ color: 0xff7a35, transparent: true, opacity: 1, toneMapped: false }), 0.6), x * 0.93, 2.2, deep * 0.45);
    }
    put(new BoxGeometry(wide, 0.1, 0.1), metal, 0, high, 0.1);
    // Lampa zəncirləri
    const bulbs: Matrix4[] = [];
    for (const [i, z] of [1.8, 4.6, 7.4, 10.2].filter((z) => z < deep).entries()) {
      const wire = new CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map((t) => new Vector3((t - 0.5) * wide, high - 0.1 - Math.sin(t * Math.PI) * 0.6, z + (i % 2 ? 1 : -1) * (t - 0.5) * 2)));
      put(new TubeGeometry(wire, 40, 0.01, 4), metal);
      for (let k = 1; k < 13; k++) { const p = wire.getPoint(k / 13); bulbs.push(spotAt(p.x, p.y - 0.06, p.z)); }
    }
    many(new SphereGeometry(0.05, 12, 10), dimGlow(new MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 1, toneMapped: false }), 0.5), bulbs);
  } else if (sea) {
    const cream = mat(place.wall, 0.75), dark = mat(0x17161a, 0.5, { metalness: 0.4 }), shelf = mat(0xcdb48f, 0.6);
    const glass = new MeshStandardMaterial({ color: 0xa9c6ff, roughness: 0.08, transparent: true, opacity: 0.1, side: DoubleSide, depthWrite: false });
    const low = 0.62, top = 2.36;
    /** Pəncərəli divar. Öz oxunda içəri +z-dir */
    const windows = (len: number, x: number, z: number, ry: number) => {
      const group = new Group(), add = (g: BufferGeometry, m: Material, px: number, py: number, pz: number) => group.add(put(g, m, px, py, pz));
      add(new BoxGeometry(len, low, 0.1), cream, 0, low / 2, -0.05);
      add(new BoxGeometry(len, high - top, 0.1), cream, 0, (high + top) / 2, -0.05);
      add(box(len, 0.06, 0.4, 0.02), shelf, 0, low, 0.16);
      for (const y of [low + 0.06, 1.42, top]) add(new BoxGeometry(len, y === 1.42 ? 0.1 : 0.05, 0.07), dark, 0, y, -0.05);
      add(new PlaneGeometry(len, top - low), glass, 0, (top + low) / 2, -0.06);
      const n = Math.round(len / 1.9);
      for (let i = 0; i <= n; i++) {
        const px = (i / n - 0.5) * len;
        add(new BoxGeometry(0.16, high, 0.16), cream, px, high / 2, -0.03);
        if (i < n) add(new BoxGeometry(0.045, top - low, 0.06), dark, px + len / n / 2, (top + low) / 2, -0.05);
      }
      group.position.set(x, 0, z);
      group.rotation.y = ry;
      scene.add(group);
    };
    windows(deep + 0.25, -wide / 2, (deep - 0.25) / 2, Math.PI / 2);
    windows(deep + 0.25, wide / 2, (deep - 0.25) / 2, -Math.PI / 2);
    windows(wide, 0, deep, Math.PI);
    // Ön divar: tünd taxta, ekranın yanlarında səsucaldanlar və xilasedici halqa
    wall(wide, high, mat(0xffffff, 0.7, { map: planks("#5a3a28", [1.6, 1]) }), 0, high / 2, -0.25, 0);
    put(box(wide, 0.14, 0.05, 0.02), shelf, 0, 0.07, -0.22);
    for (const x of [-2.32, 2.32]) {
      put(box(0.34, 1.05, 0.3, 0.03), mat(0x141316, 0.55), x, 0.53, -0.08);
      for (const [y, r] of [[0.32, 0.12], [0.62, 0.12], [0.88, 0.05]]) put(new CylinderGeometry(r, r * 0.8, 0.02, 28).rotateX(Math.PI / 2), mat(0x34333a, 0.35, { metalness: 0.5 }), x, y, 0.075);
      const buoy = (color: number, from: number) => put(join(...[0, 1, 2, 3].map((k) => new TorusGeometry(0.23, 0.06, 14, 12, Math.PI / 4).rotateZ(from + (k * Math.PI) / 2))), mat(color, 0.6), x, 1.85, -0.17);
      buoy(0xf6f1ea, 0);
      buoy(0xd3202c, Math.PI / 4);
    }

    // Ağ taxta tavan, tüklü lampalar və proyektor
    const roof = new Group();
    const slats = paint(64, 256, (x) => { x.fillStyle = "#efe7dc"; x.fillRect(0, 0, 64, 256); x.fillStyle = "rgb(70 50 40 / .3)"; for (let y = 0; y < 256; y += 32) x.fillRect(0, y, 64, 2); }, [1, 5]);
    const lid = put(new PlaneGeometry(wide, deep + 0.25), mat(0xffffff, 0.8, { map: slats }), 0, high, (deep - 0.25) / 2);
    lid.rotation.x = Math.PI / 2;
    const fluff = new IcosahedronGeometry(0.11, 6), f = fluff.getAttribute("position");
    for (let i = 0; i < f.count; i++) { const k = 0.86 + Math.random() * 0.3; f.setXYZ(i, f.getX(i) * k, f.getY(i) * k, f.getZ(i) * k); }
    const poms: Matrix4[] = [];
    for (let z = 1.6; z < deep - 2.4; z += 1.6) for (const x of [-1.9, 1.9]) poms.push(spotAt(x, high - 0.16, z, x + z));
    roof.add(lid, many(join(fluff, new SphereGeometry(0.1, 20, 14)), dimGlow(new MeshBasicMaterial({ color: 0xfff1da, transparent: true, opacity: 1, toneMapped: false }), 0.16), poms));
    roof.add(put(box(0.34, 0.13, 0.28, 0.03), mat(0x1b1b20, 0.5), 0, high - 0.24, 5.6), put(new CylinderGeometry(0.02, 0.02, 0.2, 8), dark, 0, high - 0.09, 5.6));
    // Tavanın eninə tirləri və pəncərələrin üstü ilə işıq zənciri
    const ribs: Matrix4[] = [], bulbs: Matrix4[] = [];
    for (let i = 1, n = Math.round((deep + 0.25) / 1.9); i < n; i++) ribs.push(spotAt(0, high - 0.03, (i / n) * (deep + 0.25) - 0.25));
    roof.add(many(new BoxGeometry(wide, 0.07, 0.12), cream, ribs));
    for (const x of [-1, 1]) {
      const wire = new CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => new Vector3(x * (wide / 2 - 0.12), top + 0.13 - (i % 2) * 0.1, (i / 24) * deep)));
      put(new TubeGeometry(wire, 120, 0.006, 4), dark);
      for (let k = 1; k < 48; k++) { const p = wire.getPoint(k / 48); bulbs.push(spotAt(p.x, p.y - 0.025, p.z)); }
    }
    many(new SphereGeometry(0.022, 10, 8), dimGlow(new MeshBasicMaterial({ color: 0xffd08a, transparent: true, opacity: 1, toneMapped: false }), 0.45), bulbs);
    scene.add(roof);

    // Salonun ətrafında pəncərədən görünən məhəccərli göyərtə. Gövdə qurulmur, çünki kamera çölə çıxmır
    const half = wide / 2 + 0.95, tail = deep + 1.1;
    const deck = new Shape().moveTo(-half, tail).lineTo(half, tail).lineTo(half, -0.6).quadraticCurveTo(half * 0.92, -3.4, 0, -5.4).quadraticCurveTo(-half * 0.92, -3.4, -half, -0.6).lineTo(-half, tail);
    put(new ShapeGeometry(deck, 24).rotateX(Math.PI / 2), mat(0xffffff, 0.8, { side: DoubleSide, map: cloth("goyerte-d", 0.4, 0.4, true), normalMap: cloth("goyerte-n", 0.4, 0.4) }), 0, -0.02, 0);
    const edge = deck.getSpacedPoints(46).map((p) => new Vector3(p.x * 0.975, 0, p.y > 0 ? p.y - 0.08 : p.y * 0.985));
    const posts: Matrix4[] = [], rails: Matrix4[] = [];
    edge.slice(1).forEach((b, i) => {
      const a = edge[i], long = a.distanceTo(b), turn = Math.atan2(b.x - a.x, b.z - a.z);
      posts.push(spotAt(b.x, 0.45, b.z));
      for (const y of [0.32, 0.6, 0.92]) rails.push(spotAt((a.x + b.x) / 2, y, (a.z + b.z) / 2, turn).multiply(new Matrix4().makeScale(1, 1, long)));
    });
    many(new BoxGeometry(0.035, 0.94, 0.035), dark, posts);
    many(new BoxGeometry(0.03, 0.03, 1), dark, rails);
  } else {
    const plain = mat(tone(place.wall, -0.03), 0.95);
    const side = kind === "kafe" ? mat(0xffffff, 0.92, { map: bricks(place.wall, [4, 1.6]) }) : plain;
    wall(deep, high, side, -wide / 2, high / 2, deep / 2, Math.PI / 2);
    wall(deep, high, side, wide / 2, high / 2, deep / 2, -Math.PI / 2);
    wall(wide, high, plain, 0, high / 2, -0.25, 0);
    wall(wide, high, plain, 0, high / 2, deep, Math.PI);
    put(new PlaneGeometry(wide, deep + 0.3), mat(0x0e0b0e, 1), 0, high, deep / 2 - 0.15).rotation.x = Math.PI / 2;
  }

  if (kind === "zal") {
    // Ekranın yanlarında qatlı pərdə
    const cloth = new PlaneGeometry(1.35, high - 0.4, 60, 1), p = cloth.getAttribute("position");
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 26) * 0.07);
    cloth.computeVertexNormals();
    const velvet = mat(place.seat, 0.9, { side: DoubleSide });
    for (const x of [-1, 1]) put(cloth, velvet, x * (wide / 2 - 0.72), high / 2, 0.12);
    // Yan divarlarda səs panelləri və aralarında işıq
    const panels: Matrix4[] = [], lights: Matrix4[] = [];
    for (let z = 2.2; z < deep - 0.6; z += 1.7) for (const x of [-1, 1]) {
      panels.push(spotAt(x * (wide / 2 - 0.05), high * 0.52, z));
      lights.push(spotAt(x * (wide / 2 - 0.03), high * 0.52, z + 0.85));
    }
    many(box(0.1, high * 0.62, 1.35, 0.03), mat(tone(place.wall, 0.05), 0.9), panels);
    many(new BoxGeometry(0.03, high * 0.55, 0.03), dimGlow(new MeshBasicMaterial({ color: 0xffa46b, transparent: true, opacity: 0.95, toneMapped: false }), 0.12), lights);
  }
  if (kind === "kafe") {
    // Divarda film afişaları
    o.posters.forEach((src, i) => {
      const x = i % 2 ? 1 : -1, z = 3.4 + Math.floor(i / 2) * 2.5;
      if (z > deep - 1) return;
      const map = loader.load(src);
      map.colorSpace = SRGBColorSpace;
      put(box(0.05, 1.42, 0.98, 0.02), mat(0x16110f, 0.5), x * (wide / 2 - 0.03), 2.35, z);
      put(new PlaneGeometry(0.88, 1.32), mat(0xffffff, 0.6, { map }), x * (wide / 2 - 0.062), 2.35, z).rotation.y = -x * (Math.PI / 2);
    });
    // Arxada bar: piştaxta, rəflər və şüşələr
    put(box(5.4, 1.08, 0.5, 0.03), mat(0x3b2418, 0.6), 0, last.y + 0.54, deep - 0.42);
    put(box(5.6, 0.06, 0.62, 0.02), mat(0xd8c7b0, 0.3), 0, last.y + 1.1, deep - 0.44);
    const bottles: Matrix4[] = [];
    for (const y of [1.75, 2.25]) {
      put(new BoxGeometry(4.6, 0.04, 0.22), mat(0x3b2418, 0.6), 0, last.y + y, deep - 0.13);
      for (let x = -2.1; x < 2.2; x += 0.19) bottles.push(spotAt(x, last.y + y + 0.02, deep - 0.13, 0, 0.85 + ((x * 7) % 1) * 0.15));
    }
    const glassware = many(join(new CylinderGeometry(0.045, 0.045, 0.2, 10).translate(0, 0.1, 0), new CylinderGeometry(0.016, 0.03, 0.1, 10).translate(0, 0.25, 0)), mat(0xffffff, 0.2), bottles);
    bottles.forEach((_, i) => glassware.setColorAt(i, new Color([0x2f6b4a, 0x9a4a1e, 0xc9a25a, 0x5b1e2e, 0x7f97a8][(i * 3) % 5])));
  }

  /* Yerlər */
  const { soft, hard, rise } = furniture(kind);
  const seats = spots.flatMap((s) => s.seats.map((seat) => ({ s, seat })));
  const seatPlaces = seats.map(({ s, seat }) => spotAt(seat.x, s.y, seat.z, seat.turn));
  const covers = many(soft, sea ? mat(0xffffff, 0.95, { normalMap: cloth("parca-n", 1, 1), normalScale: new Vector2(0.9, 0.9) }) : mat(0xffffff, kind === "zal" ? 0.75 : 0.85), seatPlaces);
  many(hard, mat(kind === "zal" ? 0x19151a : 0x3a281d, 0.6), seatPlaces);

  if (sea) {
    covers.castShadow = covers.receiveShadow = floor.receiveShadow = true;
    // Pufik xalçaya batır: altında və ətrafında yumşaq kölgə
    many(new PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: spotGlow, color: 0x000000, transparent: true, opacity: 0.7, depthWrite: false }), seats.map(({ s, seat }) => spotAt(seat.x, s.y + 0.012, seat.z)));
    // Boş pufiklərin üstündə yastıq, bəzilərində qatlanmış adyal
    const free = seats.filter(({ s }) => !o.taken.has(s.id)), on = free.map(({ s, seat }) => spotAt(seat.x, s.y, seat.z, seat.turn));
    if (free.length) {
      const pillows = many(at(pillow(0.44, 0.4, 0.085), 0, 0.62, 0.15, 0.45), mat(0xffffff, 0.95, { map: cushion() }), on);
      pillows.castShadow = true;
      free.forEach((_, i) => pillows.setColorAt(i, new Color([0xfff3e2, 0xf2b6a0, 0xa9d3e8, 0xf4d489, 0xd8c3ee][(i * 3) % 5])));
      many(at(box(0.44, 0.08, 0.27, 0.035), 0, 0.41, -0.16, -0.06), mat(0xffffff, 1, { map: plaid() }), on.filter((_, i) => i % 3 !== 1));
    }
  }

  const tables = spots.filter((s) => s.table);
  const round = kind === "kafe" || out;
  const radius = (s: Spot) => (kind === "terras" ? 1 : s.seats.length > 2 ? 1.3 : 1);
  const tops = many(round ? new CylinderGeometry(0.4, 0.4, 0.04, 40) : box(0.3, 0.04, 0.42, 0.02), mat(0xffffff, 0.35), tables.map((s) => {
    const m = spotAt(s.x, s.y + (kind === "kafe" ? 0.75 : kind === "terras" ? 0.42 : 0.66), kind === "zal" ? s.z - 0.05 : s.z);
    return round ? m.scale(new Vector3(radius(s), 1, radius(s))) : m;
  }));
  if (kind === "zal") many(box(0.08, 0.64, 0.3, 0.02), mat(0x19151a, 0.6), tables.map((s) => spotAt(s.x, s.y + 0.32, s.z)));
  else {
    const h = kind === "kafe" ? 0.74 : 0.41;
    many(join(new CylinderGeometry(0.035, 0.035, h, 12).translate(0, h / 2, 0), new CylinderGeometry(0.2, 0.23, 0.03, 28).translate(0, 0.015, 0)), mat(0x1c1a1d, 0.4, { metalness: 0.6 }), tables.map((s) => spotAt(s.x, s.y, s.z)));
  }
  // Masanın üstündə şam və popkorn, onların isti işığı
  if (round && tables.length) {
    const h = kind === "kafe" ? 0.77 : 0.44;
    many(new CylinderGeometry(0.035, 0.03, 0.08, 14), dimGlow(new MeshBasicMaterial({ color: 0xffb35c, transparent: true, opacity: 0.95, toneMapped: false }), 0.75), tables.map((s) => spotAt(s.x, s.y + h + 0.04, s.z)));
    many(new CylinderGeometry(0.085, 0.06, 0.17, 18), mat(0xffffff, 0.7, { map: paint(128, 32, (x) => { for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? "#fff4ee" : "#cc1053"; x.fillRect(i * 8, 0, 8, 32); } }) }), tables.map((s) => spotAt(s.x + 0.17, s.y + h + 0.085, s.z - 0.12)));
    many(new SphereGeometry(0.082, 12, 8).scale(1, 0.55, 1), mat(0xffe9b0, 0.9), tables.map((s) => spotAt(s.x + 0.17, s.y + h + 0.17, s.z - 0.12)));
    many(new PlaneGeometry(2.3, 2.3).rotateX(-Math.PI / 2), dimGlow(shine(0xff9a4a, 0.34), 0.5), tables.map((s) => spotAt(s.x, s.y + h + 0.012, s.z)));
    if (kind === "kafe") {
      // Masaların üstündən asılan lampalar
      many(join(new ConeGeometry(0.2, 0.2, 28, 1, true), new CylinderGeometry(0.006, 0.006, 1.5, 6).translate(0, 0.82, 0)), mat(0x1c1a1d, 0.4, { side: DoubleSide }), tables.map((s) => spotAt(s.x, high - 1.55 + s.y * 0.4, s.z)));
      many(new SphereGeometry(0.06, 14, 10), dimGlow(new MeshBasicMaterial({ color: 0xffdca3, transparent: true, opacity: 1, toneMapped: false }), 0.25), tables.map((s) => spotAt(s.x, high - 1.6 + s.y * 0.4, s.z)));
    }
  }

  /* Tutulmuş yerlərdəki adamlar */
  const sitters = seats.filter(({ s }) => o.taken.has(s.id));
  /** Sadə fiqurlar: başqa zallarda və modellər yüklənməyəndə */
  const figures = () => {
    const g = people(rise, sea), places = sitters.map(({ s, seat }) => spotAt(seat.x, s.y, seat.z, seat.turn, 0.97 + ((seat.x * 13 + seat.z * 7) % 1) * 0.06));
    const tint = (m: InstancedMesh, list: number[]) => places.forEach((_, i) => m.setColorAt(i, new Color(list[(i * 7 + 3) % list.length])));
    tint(many(g.body, mat(0xffffff, 0.95), places), [0x39465c, 0x5a3a42, 0x4b5a44, 0x6b6258, 0x2e2f3a, 0x7a5a3c]);
    tint(many(g.head, mat(0xffffff, 0.7), places), [0xd9a184, 0xc48a68, 0xe3b498]);
    tint(many(g.hair, mat(0xffffff, 0.95), places), [0x1d1512, 0x3a241a, 0x15110f, 0x6a4424]);
  };
  let dead = false;
  if (sitters.length && !sea) figures();
  else if (sitters.length)
    new GLTFLoader().loadAsync("/modeller/gemi/adamlar.glb").then(({ scene: cast }) => {
      if (dead) return;
      cast.updateMatrixWorld(true);
      const models: Mesh[] = [];
      cast.traverse((x) => { if (x instanceof Mesh) models.push(x); });
      models.forEach((model, k) => {
        const mine = sitters.filter((_, i) => i % models.length === k);
        (model.material as Material).dispose();
        if (!mine.length) return model.geometry.dispose();
        const map = loader.load(`/modeller/gemi/adam-${k + 1}.webp`);
        map.colorSpace = SRGBColorSpace;
        map.flipY = false;
        map.anisotropy = 8;
        // Modelin mövqeləri sıxılmış saxlanır, öz matrisi onları metrə qaytarır
        const crowd = many(model.geometry, mat(0xffffff, 0.85, { map, alphaTest: 0.5, side: DoubleSide, envMapIntensity: 0.6 }), mine.map(({ s, seat }) => spotAt(seat.x, s.y, seat.z, seat.turn).multiply(model.matrixWorld)));
        crowd.castShadow = crowd.receiveShadow = true;
      });
      renderer.shadowMap.needsUpdate = true;
    }).catch(() => { if (!dead) figures(); });

  /* Seçim: hər yerin görünməyən qutusu toxunuşu tutur */
  const hits = many(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ visible: false }), spots.map((s) => {
    const w = sea ? 1 : kind === "zal" ? (s.table ? 1.7 : 0.66) : 2.2, d = sea ? 1 : kind === "zal" ? 0.9 : 2;
    return new Matrix4().compose(new Vector3(s.x, s.y + (sea ? 0.38 : 0.55), s.z + (sea ? 0 : kind === "zal" ? 0.1 : 0.25)), new Quaternion(), new Vector3(w, sea ? 0.76 : 1.1, d));
  }));
  const marks = new Group();
  scene.add(marks);
  const ring = new RingGeometry(0.86, 1, 64).rotateX(-Math.PI / 2), pin = new ConeGeometry(0.13, 0.26, 24).rotateX(Math.PI);
  const markMat = new MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.95, side: DoubleSide, toneMapped: false });
  const shades = { free: new Color(place.seat), taken: new Color(0x4a474d), hover: new Color(PINK), pick: new Color(GOLD), top: new Color(kind === "zal" ? 0x4a3226 : 0x8a5c3a), topTaken: new Color(0x55504e) };
  let picked = new Set<string>(), hover: string | null = null;
  const color = () => {
    const of = (s: Spot) => (picked.has(s.id) ? "pick" : o.taken.has(s.id) ? "taken" : s.id === hover ? "hover" : "free");
    seats.forEach(({ s }, i) => {
      const k = of(s), own = sea ? new Color(POUFS[(s.row * 3 + i * 5) % POUFS.length]) : shades.free;
      covers.setColorAt(i, k === "free" ? own : k === "taken" && sea ? own.lerp(shades.taken, 0.6) : shades[k]);
    });
    tables.forEach((s, i) => { const k = of(s); tops.setColorAt(i, k === "free" ? shades.top : k === "taken" ? shades.topTaken : shades[k]); });
    covers.instanceColor!.needsUpdate = true;
    if (tops.instanceColor) tops.instanceColor.needsUpdate = true;
  };
  color();

  /* İşıq */
  scene.environmentIntensity = 1;
  lamps.push({ set: (k) => { scene.environmentIntensity = (sea ? 0.24 : out ? 0.13 : 0.1) + 0.28 * k; } });
  dimLight(new HemisphereLight(out || sea ? 0x9fb2ff : 0xffe2cf, 0x2a1a16, 0.9), 0.12);
  for (const z of [deep * 0.35, deep * 0.8]) for (const x of [-1, 1]) dimLight(new PointLight(sea ? 0xffdcb8 : 0xffb27a, kind === "zal" ? 26 : sea ? 6 : 13, 0, 1.7), 0.1).position.set(x * wide * 0.3, high - 0.7, z);
  let level = 1;
  const setLevel = (k: number) => { level = k; lamps.forEach((l) => l.set(k)); };
  setLevel(1);

  /* Kamera */
  const camera = new PerspectiveCamera(50, 1, 0.05, 120);
  const controls = new OrbitControls(camera, canvas);
  const heart = new Vector3(0, kind === "zal" ? 2.5 : out ? 1.5 : sea ? 0.35 : 1, sea ? 4 : deep * (kind === "zal" ? 0.42 : 0.5));
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, enablePan: false, minAzimuthAngle: -1.25, maxAzimuthAngle: 1.25, minPolarAngle: 0.25, maxPolarAngle: 1.42 });
  controls.target.copy(heart);
  controls.enabled = !sea;
  const home = new Vector3();
  let mode: "zal" | "yer" | "yol" = "zal";
  /** Oturanda: gözün yeri, ekrana baxan istiqamət və başın dönməsi */
  const eye = new Vector3();
  let yaw = 0, pitch = 0, turnX = 0, turnY = 0, lookX = 0, lookY = 0;
  let trip: { t: number; from: Vector3; fromQ: Quaternion; to: Vector3; toQ: Quaternion; fov: number; toFov: number; level: number; end: () => void } | undefined;

  const seatFov = () => {
    // Üfüqi bucaq bütün cihazlarda eynidir ki, yerləri müqayisə etmək olsun. Dar ekranda şaquli bucaq çox böyüməsin
    const h = (78 * Math.PI) / 180;
    return Math.min(72, Math.max(44, (2 * Math.atan(Math.tan(h / 2) / camera.aspect) * 180) / Math.PI));
  };
  let hallFov = 42;
  const setHome = () => {
    if (sea) {
      // Gəmidə kamera salonun arxasında durur və çölə çıxmır: sürüşdürəndə baş dönür. Gözün hündürlüyü pəncərənin içindədir ki, yanlardan şəhər görünsün
      hallFov = Math.min(80, Math.max(62, (2 * Math.atan(Math.tan((37 * Math.PI) / 180) / camera.aspect) * 180) / Math.PI));
      home.set(0, 2.06, deep - 0.3);
      return;
    }
    const half = Math.tan((hallFov * Math.PI) / 360), need = Math.max((wide * 0.6) / half / camera.aspect, (kind === "zal" ? 6.9 : 5.7) / half);
    // Terrasda kamera alçaqdır ki, arxadakı şəhər görünsün
    if (out) home.set(need * 0.36, need * 0.4, need * 0.84).add(heart);
    else home.set(need * 0.34, need * 0.58, need * 0.74).add(heart);
    controls.minDistance = need * 0.35;
    controls.maxDistance = need * 1.25;
  };
  const headQ = (x: number, y: number) => new Quaternion().setFromEuler(new Euler(y, x, 0, "YXZ"));
  const lookQ = (from: Vector3, to: Vector3) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from, to, new Vector3(0, 1, 0)));
  /** Baş bu nöqtəyə baxır, sürüşdürmə buradan başlayır */
  const face = (from: Vector3, to: Vector3) => {
    const e = new Euler().setFromQuaternion(lookQ(from, to), "YXZ");
    yaw = e.y;
    pitch = e.x;
    turnX = turnY = lookX = lookY = 0;
  };
  const turning = () => mode === "yer" || (sea && mode === "zal");
  const go = (to: Vector3, toQ: Quaternion, toFov: number, dark: number, end: () => void) => {
    controls.enabled = false;
    mode = "yol";
    trip = { t: o.calm ? 1 : 0, from: camera.position.clone(), fromQ: camera.quaternion.clone(), to, toQ, fov: camera.fov, toFov, level: dark, end };
  };
  let startLevel = 1;

  /* Toxunuş */
  const ray = new Raycaster(), mouse = new Vector2();
  const spotUnder = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(mouse.set(((e.clientX - r.x) / r.width) * 2 - 1, 1 - ((e.clientY - r.y) / r.height) * 2), camera);
    const hit = ray.intersectObject(hits)[0];
    return hit ? spots[hit.instanceId!] : undefined;
  };
  let down: { x: number; y: number; yaw: number; pitch: number; id: number } | undefined, fingers = 0;
  const setHover = (id: string | null, e?: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    o.onHover(id, e ? e.clientX - r.x : 0, e ? e.clientY - r.y : 0);
    if (id === hover) return;
    hover = id;
    canvas.style.cursor = mode === "yer" ? "" : id && !o.taken.has(id) ? "pointer" : "";
    color();
  };
  const onDown = (e: PointerEvent) => {
    fingers++;
    down = fingers === 1 ? { x: e.clientX, y: e.clientY, yaw: turnX, pitch: turnY, id: e.pointerId } : undefined;
    if (turning()) canvas.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent) => {
    if (turning() && (mode === "yer" || down)) {
      if (!down || down.id !== e.pointerId) return;
      if (hover) setHover(null);
      const k = ((camera.fov * Math.PI) / 180 / canvas.clientHeight) * 1.1;
      turnX = Math.max(-1.9, Math.min(1.9, down.yaw + (e.clientX - down.x) * k));
      turnY = Math.max(-0.75, Math.min(0.75, down.pitch + (e.clientY - down.y) * k));
    } else if (mode === "zal" && e.pointerType === "mouse" && !e.buttons) setHover(spotUnder(e)?.id ?? null, e);
    else if (hover && e.buttons) setHover(null);
  };
  const onUp = (e: PointerEvent) => {
    fingers = Math.max(0, fingers - 1);
    const tap = down && down.id === e.pointerId && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 7;
    down = undefined;
    if (!tap || mode !== "zal" || e.type !== "pointerup") return;
    const s = spotUnder(e);
    if (s && !o.taken.has(s.id)) { setHover(null); o.onPick(s.id); }
  };
  const onLeave = () => { if (hover) setHover(null); };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("pointerleave", onLeave);

  /* Kadrlar */
  let frame = 0, before = 0, seen = true, tick = 0;
  const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
  const draw = (now: number) => {
    const dt = Math.min(0.05, before ? (now - before) / 1000 : 0);
    before = now;
    if (trip) {
      trip.t = Math.min(1, trip.t + dt / 1.35);
      const k = ease(trip.t);
      camera.position.lerpVectors(trip.from, trip.to, k);
      camera.quaternion.slerpQuaternions(trip.fromQ, trip.toQ, k);
      camera.fov = trip.fov + (trip.toFov - trip.fov) * k;
      camera.updateProjectionMatrix();
      setLevel(startLevel + (trip.level - startLevel) * k);
      if (trip.t === 1) { const { end } = trip; trip = undefined; end(); }
    } else if (turning()) {
      const soft = o.calm ? 1 : 1 - Math.exp(-dt * 14);
      lookX += (turnX - lookX) * soft;
      lookY += (turnY - lookY) * soft;
      camera.quaternion.copy(headQ(yaw + lookX, pitch + lookY));
    } else controls.update();
    marks.visible = mode === "zal";
    if (!o.calm) marks.children.forEach((m) => { if (m.userData.pin) m.position.y = m.userData.pin + Math.sin(now / 320) * 0.06; });
    if (moving && ++tick % 12 === 0) glowFrom(clip!);
    beam.color.lerp(aim, o.calm ? 1 : 0.08);
    halo.color.copy(beam.color);
    paintAll(now);
    frame = requestAnimationFrame(draw);
  };
  const run = () => {
    cancelAnimationFrame(frame);
    before = 0;
    const on = seen && !document.hidden;
    if (on) frame = requestAnimationFrame(draw);
    if (clip && !o.calm) on ? clip.play().catch(() => {}) : clip.pause();
  };
  const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); });
  watch.observe(canvas);
  document.addEventListener("visibilitychange", run);

  let first = true;
  const fit = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    setHome();
    if (first) {
      camera.position.copy(home);
      camera.lookAt(heart);
      face(home, heart);
      first = false;
    }
    if (!trip) camera.fov = mode === "yer" ? seatFov() : hallFov;
    camera.updateProjectionMatrix();
    paintAll(performance.now());
  };
  const size = new ResizeObserver(fit);
  size.observe(canvas);
  fit();

  return {
    pick(ids) {
      picked = new Set(ids);
      marks.clear();
      for (const s of spots) if (picked.has(s.id)) {
        const r = sea ? 0.62 : kind === "zal" ? (s.table ? 0.85 : 0.42) : 1.18, halo = new Mesh(ring, markMat), top = new Mesh(pin, markMat);
        halo.position.set(s.x, s.y + 0.03, s.z);
        halo.scale.set(r, 1, r);
        top.userData.pin = s.y + (sea ? 1.2 : kind === "zal" ? 1.65 : 1.55);
        top.position.set(s.x, top.userData.pin, s.z);
        marks.add(halo, top);
      }
      color();
    },
    sit(id, n) {
      const s = spots.find((x) => x.id === id), seat = s?.seats[n] ?? s?.seats[0];
      if (!s || !seat) return;
      setHover(null);
      eye.set(seat.x, s.y + view.eye, seat.z + 0.02);
      face(eye, new Vector3(0, middle - (kind === "zal" ? 0.5 : sea ? 0.12 : 0.25), 0));
      startLevel = level;
      go(eye.clone(), headQ(yaw, pitch), seatFov(), 0, () => { mode = "yer"; });
    },
    stand() {
      startLevel = level;
      go(home.clone(), lookQ(home, heart), hallFov, 1, () => {
        mode = "zal";
        face(home, heart);
        controls.target.copy(heart);
        controls.enabled = !sea;
      });
    },
    sound(on) {
      if (!clip) return;
      clip.muted = !on;
      if (on) clip.play().catch(() => {});
    },
    dispose() {
      dead = true;
      cancelAnimationFrame(frame);
      bay?.dispose();
      watch.disconnect();
      size.disconnect();
      document.removeEventListener("visibilitychange", run);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      controls.dispose();
      if (clip) { clip.pause(); clip.removeAttribute("src"); clip.load(); }
      for (const g of [ring, pin]) g.dispose();
      markMat.dispose();
      still.dispose();
      scene.traverse((x) => {
        if (!(x instanceof Mesh)) return;
        x.geometry.dispose();
        if (x instanceof InstancedMesh) x.dispose();
        const m = x.material as Material;
        for (const v of Object.values(m)) if ((v as Texture | null)?.isTexture) (v as Texture).dispose();
        m.dispose();
      });
      env.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
