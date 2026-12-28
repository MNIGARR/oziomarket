import {
  Box3, BufferAttribute, type BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, FrontSide, Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, PMREMGenerator, MirroredRepeatWrapping, RingGeometry, Scene, ShadowMaterial, SRGBColorSpace, TextureLoader, Vector2, Vector3, WebGLRenderer,
  type Material, type Texture,
} from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TableFood } from "./tableFood";

/**
 * Yeməyin 3D baxışı və telefonun kamerasında masanın üstündə görünüşü. Səhnənin vahidi metrdir ki, masada real ölçüdə dursun.
 * Android: WebXR sessiyası (startAr). iPhone: Safari WebXR-ı dəstəkləmir, ona görə model Apple-ın Quick Look pəncərəsinə verilir (usdz).
 */
export type ArStep = "axtar" | "qoy" | "hazir";
export type TableScene = {
  /** Yeməyin eni və hündürlüyü, sm (boşqabsız) */
  size: { wide: number; high: number };
  startAr: (overlay: HTMLElement, onStep: (step: ArStep) => void, onEnd: () => void) => Promise<void>;
  /** Qoyulmuş boşqab yenidən telefonun ardınca gedir */
  move: () => void;
  stopAr: () => void;
  usdz: () => Promise<Blob>;
  dispose: () => void;
};

/** WebXR Lighting Estimation: @types/webxr-də hələ yoxdur */
type Light = { sphericalHarmonicsCoefficients: Float32Array; primaryLightDirection: DOMPointReadOnly; primaryLightIntensity: DOMPointReadOnly };
type Probe = EventTarget & { readonly probeSpace: XRSpace };
type LightFrame = XRFrame & { getLightEstimate?: (probe: Probe) => Light | null };
type LightSession = XRSession & { requestLightProbe?: () => Promise<Probe> };

const CM = 0.01;
/** Boşqabın ortasının qalınlığı, sm: yemək bunun üstündə durur */
const PLATE = 0.7;
const PLATE_R = 12.5;
/** Otağın dolğun işığı günəşdən zəifdir ki, kölgələr və qatlar seçilsin */
const AMBIENT = 0.5;

/** Şirəli ağ boşqabın yandan kəsiyi, sm. Düz ortası, kənara qalxan dodağı və altında dayağı var. */
function plate() {
  const p = [[0, PLATE], [8.3, PLATE], [9, 0.8], [9.7, 1.05], [10.8, 1.42], [12, 1.78], [12.35, 1.86], [PLATE_R, 1.82], [12.45, 1.68], [12, 1.52], [10.8, 1.12], [9.6, 0.72], [8.6, 0.36], [8.3, 0.02], [7.9, 0], [7.7, 0.2], [0, 0.25]];
  // Lathe səthin üzünü aşağıdan yuxarı gedən profildə çölə çevirir
  const g = new LatheGeometry(p.reverse().map(([x, y]) => new Vector2(x, y)), 96);
  return new Mesh(g, new MeshPhysicalMaterial({ name: "bosqab", color: 0xe4dfd6, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.12 }));
}

/** Toxunma yerindəki yumşaq qaranlıq: kölgə xəritəsi bunu vermir, onsuz qab və yemək havada görünür. wide: metrlə, y: hündürlüyü */
function contact(wide: number, y: number, power: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d")!, g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, "rgb(0 0 0 / .62)");
  g.addColorStop(0.5, "rgb(0 0 0 / .58)");
  g.addColorStop(0.68, "rgb(0 0 0 / .26)");
  g.addColorStop(0.84, "rgb(0 0 0 / .07)");
  g.addColorStop(1, "rgb(0 0 0 / 0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  const m = new Mesh(new PlaneGeometry(wide, wide), new MeshBasicMaterial({ map: new CanvasTexture(c), transparent: true, opacity: power, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.renderOrder = 1;
  return m;
}

/** Stolun kənarı fonda əriyir, küncü görünmür */
function fade() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const x = c.getContext("2d")!, g = x.createRadialGradient(128, 128, 30, 128, 128, 128);
  g.addColorStop(0, "#fff");
  g.addColorStop(1, "#000");
  x.fillStyle = g;
  x.fillRect(0, 0, 256, 256);
  return new CanvasTexture(c);
}

async function cook(food: TableFood) {
  const loader = new GLTFLoader();
  const names = [...new Set(food.parts.map((p) => p.model))];
  const models = new Map(await Promise.all(names.map(async (name) => {
    const { scene } = await loader.loadAsync(`/modeller/burger/${name}.glb`);
    return [name, scene.getObjectByProperty("isMesh", true) as Mesh<Mesh["geometry"], MeshStandardMaterial>] as const;
  })));
  const paints = new Map<string, MeshStandardMaterial>();
  const paint = (own: MeshStandardMaterial, tint?: number) => {
    if (tint === undefined) return own;
    const key = `${own.uuid}${tint}`;
    if (!paints.has(key)) {
      const m = own.clone();
      m.map = null;
      m.color = new Color(tint);
      paints.set(key, m);
    }
    return paints.get(key)!;
  };
  const dish = new Group();
  for (const p of food.parts) {
    const own = models.get(p.model)!;
    const mesh = new Mesh(own.geometry, paint(own.material, p.tint));
    mesh.position.fromArray(p.at);
    mesh.rotation.y = p.turn;
    mesh.scale.y = p.squash ?? 1;
    mesh.castShadow = mesh.receiveShadow = true;
    dish.add(mesh);
  }
  occlude(dish);
  dish.scale.setScalar(food.scale);
  return dish;
}

/** Qaranlığı yazılmış həndəsə → modelin öz həndəsəsi */
const plains = new WeakMap<BufferGeometry, BufferGeometry>();

/**
 * Qatların arasındakı qaranlıq. Brauzer bunu özü hesablamır, onsuz burger plastik görünür. Yeməyin silueti (hər hündürlükdə və istiqamətdə
 * ən böyük radius) götürülür, hər nöqtənin üstündən və altından çıxan qatların göyü nə qədər bağladığı onun rənginə yazılır.
 */
function occlude(dish: Group) {
  const SECTORS = 48, STEP = 0.1, REACH = 24;
  const parts = dish.children as Mesh[];
  const v = new Vector3();
  const places = parts.map((m) => {
    m.updateMatrix();
    const pos = m.geometry.getAttribute("position"), out = new Float32Array(pos.count * 3); // hündürlük, istiqamət, radius
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrix);
      out.set([v.y / STEP, ((Math.atan2(v.z, v.x) / Math.PI + 1) / 2) * SECTORS, Math.hypot(v.x, v.z)], i * 3);
    }
    return out;
  });
  const low = Math.floor(places.reduce((n, a) => { for (let i = 0; i < a.length; i += 3) n = Math.min(n, a[i]); return n; }, 0));
  const rows = Math.ceil(places.reduce((n, a) => { for (let i = 0; i < a.length; i += 3) n = Math.max(n, a[i]); return n; }, 0)) - low + 1;
  const shade = places.map((a) => new Float32Array(a.length).fill(1));
  // Qatı yalnız ondan yuxarıdakılar (side 1) və aşağıdakılar (side -1) qaraldır, öz çuxurları yox: siluet qatbaqat böyüyür
  const sweep = (order: number[], side: 1 | -1, power: number) => {
    const edge = new Float32Array(rows * SECTORS);
    for (const n of order) {
      const a = places[n];
      for (let i = 0; i < a.length; i += 3) {
        const row = Math.floor(a[i]) - low, sector = Math.floor(a[i + 1]) % SECTORS;
        let dark = 0;
        for (let k = 1; k <= REACH; k++) {
          const at = row + k * side;
          if (at < 0 || at >= rows) break;
          const over = edge[at * SECTORS + sector] - a[i + 2] - 0.12;
          if (over > 0) dark = Math.max(dark, over / Math.hypot(over, k * STEP));
        }
        const light = shade[n][i] * (1 - power * dark);
        shade[n].fill(light, i, i + 3);
      }
      for (let i = 0; i < a.length; i += 3) {
        const at = (Math.floor(a[i]) - low) * SECTORS + (Math.floor(a[i + 1]) % SECTORS);
        edge[at] = Math.max(edge[at], a[i + 2]);
      }
    }
  };
  const order = parts.map((_, n) => n);
  sweep(order, -1, 0.4);
  sweep(order.toReversed(), 1, 0.68);
  parts.forEach((m, n) => {
    const dark = m.geometry.clone().setAttribute("color", new BufferAttribute(shade[n], 3));
    plains.set(dark, m.geometry);
    m.geometry = dark;
    (m.material as MeshStandardMaterial).vertexColors = true;
  });
}

/** Quick Look səthin arxa üzünü çəkmir: nazik kahıya tərsinə çevrilmiş ikinci üz əlavə olunur */
function bothSides(g: BufferGeometry) {
  const back = g.clone(), index = back.getIndex()!, normal = back.getAttribute("normal");
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i);
    index.setX(i, index.getX(i + 2));
    index.setX(i + 2, a);
  }
  for (let i = 0; i < normal.count; i++) normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i));
  return mergeGeometries([g, back]);
}

const texturesOf = (m: Material) => Object.values(m).filter((v): v is Texture => !!v?.isTexture);

export async function createTable(canvas: HTMLCanvasElement, food: TableFood): Promise<TableScene> {
  const [dish, wood] = await Promise.all([cook(food), new TextureLoader().loadAsync("/modeller/masa.webp")]);
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.03);
  room.dispose();
  pmrem.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = AMBIENT;

  // Yemək və onunla birgə gəzən hər şey: AR-da bu qrup masanın üstünə qoyulur
  const spot = new Group();
  const served = new Group();
  const dishBox = new Box3().setFromObject(dish, true).getSize(new Vector3());
  const size = { wide: Math.round(Math.max(dishBox.x, dishBox.z)), high: Math.round(dishBox.y) };
  const bowl = plate();
  bowl.castShadow = bowl.receiveShadow = true;
  dish.position.y = PLATE;
  served.add(bowl, dish, contact(16.4 * food.scale, PLATE + 0.03, 0.75));
  served.scale.setScalar(CM);

  const ground = new Mesh(new PlaneGeometry(0.9, 0.9), new ShadowMaterial({ opacity: 0.38 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.0003;
  ground.receiveShadow = true;

  const sun = new DirectionalLight(0xfff0dc, 2);
  // Pəncərə işığı arxadan və yandan: kölgə qabağa düşür və görünür
  const SUN = new Vector3(-0.62, 0.74, -0.26).normalize();
  sun.position.copy(SUN).multiplyScalar(0.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -0.22, right: 0.22, top: 0.22, bottom: -0.22, near: 0.1, far: 1.4 });
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.0006;
  spot.add(served, ground, contact(0.33, 0.0006, 1), sun, sun.target);
  scene.add(spot);

  wood.colorSpace = SRGBColorSpace;
  wood.wrapS = wood.wrapT = MirroredRepeatWrapping;
  wood.repeat.set(3, 3);
  wood.anisotropy = 8;
  const table = new Mesh(new PlaneGeometry(1.8, 1.8), new MeshPhysicalMaterial({ map: wood, alphaMap: fade(), transparent: true, bumpMap: wood, bumpScale: 0.6, roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.4 }));
  table.rotation.x = -Math.PI / 2;
  scene.add(table);

  const ring = new Mesh(new RingGeometry(0.138, 0.142, 64), new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.001;
  ring.visible = false;
  spot.add(ring);

  /* 3D baxış ------------------------------------------------------------- */

  const camera = new PerspectiveCamera(28, 1, 0.01, 20);
  const look = new Vector3(0, (dishBox.y / 2 + PLATE) * CM * 0.92, 0);
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(look);
  controls.enableDamping = true;
  controls.enablePan = false;
  controls.minPolarAngle = 0.25;
  controls.maxPolarAngle = 1.5;
  let dirty = true;
  controls.addEventListener("change", () => { dirty = true; });

  const fit = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h || renderer.xr.isPresenting) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Boşqab dar ekranda da kadra sığır
    const half = Math.tan((camera.fov * Math.PI) / 360);
    const far = Math.max((PLATE_R * CM * 1.12) / (half * camera.aspect), ((dishBox.y / 2 + 4.5) * CM) / half) + 0.05;
    const dir = camera.position.lengthSq() ? camera.position.clone().sub(look).normalize() : new Vector3(0.28, 0.42, 1).normalize();
    camera.position.copy(look).addScaledVector(dir, far);
    controls.minDistance = far * 0.55;
    controls.maxDistance = far * 1.25;
    dirty = true;
  };
  const watch = new ResizeObserver(fit);
  watch.observe(canvas);
  fit();

  /* Kamera ilə masada (WebXR) -------------------------------------------- */

  let hits: XRHitTestSource | undefined;
  let probe: Probe | undefined;
  let anchor: XRAnchor | undefined;
  /** Boşqab hələ telefonun ardınca gedir */
  let follow = true;
  let wantPlace = false;
  let step: ArStep | undefined;
  let tell: (s: ArStep) => void = () => {};
  const say = (s: ArStep) => { if (s !== step) tell((step = s)); };
  const finger = { source: undefined as XRInputSource | undefined, x: 0, far: 0 };

  const dropAnchor = () => {
    anchor?.delete();
    anchor = undefined;
  };
  const move = () => {
    dropAnchor();
    follow = true;
    ring.visible = true;
    step = undefined;
  };

  /** Otağın işığı: günəşin istiqaməti və rəngi, ümumi parlaqlıq. Kamera qiymətləndirdikcə yavaş-yavaş dəyişir ki, yemək titrəməsin. */
  const adapt = (frame: XRFrame) => {
    const e = probe && (frame as LightFrame).getLightEstimate?.(probe);
    if (!e) return;
    const { x: r, y: g, z: b } = e.primaryLightIntensity, sh = e.sphericalHarmonicsCoefficients;
    const top = Math.max(r, g, b, 0.001);
    sun.color.lerp(new Color(r / top, g / top, b / top), 0.08);
    sun.intensity += (Math.min(3, Math.max(0.4, top)) - sun.intensity) * 0.08;
    const d = new Vector3(e.primaryLightDirection.x, e.primaryLightDirection.y, e.primaryLightDirection.z);
    // Çox alçaq işıq kölgəni masadan kənara uzadır
    if (d.lengthSq() > 0.01) sun.position.lerp(d.setY(Math.max(d.y, 0.45)).normalize().multiplyScalar(0.7), 0.08);
    const ambient = (0.2126 * sh[0] + 0.7152 * sh[1] + 0.0722 * sh[2]) * 0.282;
    scene.environmentIntensity += (Math.min(0.9, Math.max(0.2, ambient * 0.9)) - scene.environmentIntensity) * 0.08;
  };

  const track = (frame: XRFrame) => {
    const space = renderer.xr.getReferenceSpace();
    if (!space) return;
    adapt(frame);

    // Barmaq yana sürüşəndə boşqab fırlanır
    const x = finger.source?.gamepad?.axes[0];
    if (x !== undefined) {
      served.rotation.y += (x - finger.x) * 2.6;
      finger.far += Math.abs(x - finger.x);
      finger.x = x;
    }

    if (!follow) {
      const pose = anchor && frame.getPose(anchor.anchorSpace, space);
      if (pose) spot.position.copy(pose.transform.position as unknown as Vector3);
      return;
    }
    // Yalnız üfüqi səth: divara boşqab qoyulmur
    const hit = hits && frame.getHitTestResults(hits).find((h) => {
      const m = h.getPose(space)?.transform.matrix;
      return m && m[5] > 0.9;
    });
    spot.visible = !!hit;
    if (!hit) return say("axtar");
    const at = hit.getPose(space)!.transform.position;
    // Səth ölçüsü kadrdan-kadra titrəyir
    const to = new Vector3(at.x, at.y, at.z);
    if (step === "axtar" || step === undefined) spot.position.copy(to);
    else spot.position.lerp(to, 0.35);
    say("qoy");
    if (!wantPlace) return;
    wantPlace = false;
    follow = false;
    ring.visible = false;
    spot.position.copy(to);
    navigator.vibrate?.(20);
    say("hazir");
    hit.createAnchor?.()?.then((a) => { if (follow) a.delete(); else anchor = a; }, () => {});
  };

  let endAr = () => {};
  async function startAr(overlay: HTMLElement, onStep: (s: ArStep) => void, onEnd: () => void) {
    const session = await navigator.xr!.requestSession("immersive-ar", {
      requiredFeatures: ["hit-test"],
      optionalFeatures: ["dom-overlay", "light-estimation", "anchors"],
      domOverlay: { root: overlay },
    });
    const view = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), sun: sun.position.clone(), color: sun.color.clone(), power: sun.intensity };
    tell = onStep;
    session.addEventListener("end", () => {
      hits = probe = undefined;
      dropAnchor();
      finger.source = undefined;
      renderer.xr.enabled = false;
      spot.position.set(0, 0, 0);
      spot.visible = table.visible = controls.enabled = true;
      ring.visible = false;
      served.rotation.y = 0;
      sun.position.copy(view.sun);
      sun.color.copy(view.color);
      sun.intensity = view.power;
      scene.environmentIntensity = AMBIENT;
      camera.position.copy(view.position);
      camera.quaternion.copy(view.quaternion);
      fit();
      onEnd();
    });
    session.addEventListener("selectstart", (e) => {
      finger.source = e.inputSource;
      finger.x = e.inputSource.gamepad?.axes[0] ?? 0;
      finger.far = 0;
    });
    session.addEventListener("selectend", () => { finger.source = undefined; });
    session.addEventListener("select", () => { if (follow && finger.far < 0.06) wantPlace = true; });
    endAr = () => void session.end().catch(() => {});

    try {
      table.visible = spot.visible = controls.enabled = false;
      wantPlace = false;
      move();
      renderer.xr.enabled = true;
      renderer.xr.setReferenceSpaceType("local");
      await renderer.xr.setSession(session);
      hits = await session.requestHitTestSource!({ space: await session.requestReferenceSpace("viewer") });
      probe = await (session as LightSession).requestLightProbe?.().catch(() => undefined);
      say("axtar");
    } catch (e) {
      endAr();
      throw e;
    }
  }

  renderer.setAnimationLoop((_, frame) => {
    if (frame) track(frame);
    else {
      controls.update();
      if (!dirty) return;
      dirty = false;
    }
    renderer.render(scene, camera);
  });

  /* iPhone (Quick Look) --------------------------------------------------- */

  async function usdz() {
    const { USDZExporter } = await import("three/examples/jsm/exporters/USDZExporter.js");
    // Kölgəni Quick Look özü çəkir, ona yalnız boşqab və yemək verilir
    const root = served.clone();
    const shapes = new Map<BufferGeometry, BufferGeometry>();
    const paints = new Map<Material, Material>();
    root.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      if (o.material instanceof MeshBasicMaterial) { o.visible = false; return; }
      // PNG əvəzinə JPEG, təkrarlanan qatlara bir həndəsə: fayl bir neçə dəfə kiçilir
      texturesOf(o.material).forEach((t) => { t.userData.mimeType = "image/jpeg"; });
      const plain: BufferGeometry = plains.get(o.geometry) ?? o.geometry, own: MeshStandardMaterial = o.material;
      if (own.side !== DoubleSide) { o.geometry = plain; return; }
      if (!shapes.has(plain)) shapes.set(plain, bothSides(plain));
      if (!paints.has(own)) paints.set(own, Object.assign(own.clone(), { side: FrontSide }));
      o.geometry = shapes.get(plain)!;
      o.material = paints.get(own)!;
    });
    root.updateMatrixWorld(true);
    const bytes = await new USDZExporter().parseAsync(root, { quickLookCompatible: true });
    return new Blob([bytes as BlobPart], { type: "model/vnd.usdz+zip" });
  }

  return {
    size, startAr, move, usdz,
    stopAr: () => endAr(),
    dispose() {
      endAr();
      renderer.setAnimationLoop(null);
      watch.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.geometry.dispose();
        texturesOf(o.material).forEach((t) => t.dispose());
        o.material.dispose();
      });
      sun.dispose();
      env.dispose();
      renderer.dispose();
    },
  };
}
