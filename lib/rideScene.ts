import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, DynamicDrawUsage, FogExp2, Group, HemisphereLight,
  InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LinearFilter, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, NoToneMapping, NormalBlending, PerspectiveCamera, PlaneGeometry,
  PMREMGenerator, RepeatWrapping, HalfFloatType, Scene, ShaderMaterial, SphereGeometry, SRGBColorSpace, TextureLoader, Vector2, WebGLRenderer, WebGLRenderTarget, type Material, type Object3D, type Texture,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { LANE, laneX, sizes, type CarKind, type Ride } from "./ride";

/**
 * Oyunun səhnəsi: axşam Bakısı. Fasad və ağacların işığı şəklin içindədir (scripts/oyun/seher.py), kölgə hesablanmır,
 * maşınlar bir çağırışla çəkilir. Buna görə zəif telefonda da axıcı işləyir.
 */
const FOG = 0x4b2640;
const DENSITY = 0.0058;
const DUSK = new Color(FOG);
/** Yolun kənarı, fasadlar və sahil */
const EDGE = 5.9;
const WALL = -10.6;
const LAMP = 34;
const MAX_CARS = 14;

/** Yolun əyilməsi: bütün materiallara eyni uniform ötürülür */
const bend = { value: new Vector2() };
const BEND = "mvPosition.xy += uBend * mvPosition.z * mvPosition.z;";
function curved<M extends Material>(m: M): M {
  m.onBeforeCompile = (s) => {
    s.uniforms.uBend = bend;
    s.vertexShader = "uniform vec2 uBend;\n" + s.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>\n${BEND}\ngl_Position = projectionMatrix * mvPosition;`);
  };
  m.customProgramCacheKey = () => "curved";
  return m;
}

const loadTexture = (loader: TextureLoader, name: string) => loader.loadAsync(`/oyun/${name}.webp`).then((t) => {
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
});

const mod = (v: number, n: number) => ((v % n) + n) % n;
const noise = (n: number) => mod(Math.sin(n * 127.1) * 43758.5453, 1);

/** İşıq ləkələri: "up" kameraya baxır (fənərin parıltısı), "flat" yolun üstündədir (işığın əksi, kölgə) */
class Spots {
  mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private place: InstancedBufferAttribute;
  private size: InstancedBufferAttribute;
  private color: InstancedBufferAttribute;
  private n = 0;
  constructor(private max: number, flat: boolean, dark = false) {
    const g = new InstancedBufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const each = (n: number) => new InstancedBufferAttribute(new Float32Array(max * n), n).setUsage(DynamicDrawUsage);
    g.setAttribute("place", (this.place = each(3)));
    g.setAttribute("size", (this.size = each(2)));
    g.setAttribute("tint", (this.color = each(4)));
    const m = new ShaderMaterial({
      uniforms: { uBend: bend, fog: { value: DUSK } },
      vertexShader: `uniform vec2 uBend; attribute vec3 place; attribute vec2 size; attribute vec4 tint; varying vec2 vUv; varying vec4 vTint;
        void main() {
          vUv = position.xy; vTint = tint;
          ${flat
            ? "vec4 mvPosition = modelViewMatrix * vec4(place + vec3(position.x * size.x, 0., -position.y * size.y), 1.);"
            : "vec4 mvPosition = modelViewMatrix * vec4(place, 1.); mvPosition.xy += position.xy * size;"}
          float fade = exp(-pow(${DENSITY} * mvPosition.z, 2.) * ${flat ? "1." : ".45"});
          vTint.a *= fade;
          ${BEND}
          gl_Position = projectionMatrix * mvPosition;
        }`,
      fragmentShader: `varying vec2 vUv; varying vec4 vTint;
        void main() {
          float d = max(0., 1. - length(vUv));
          float a = ${dark ? "smoothstep(0., .8, d)" : flat ? "d * d" : "d * d * d * .75 + pow(d, 14.) * 1.2"};
          gl_FragColor = vec4(vTint.rgb, a * vTint.a);
        }`,
      transparent: true, depthWrite: false, blending: dark ? NormalBlending : AdditiveBlending,
    });
    this.mesh = new Mesh(g, m);
    this.mesh.frustumCulled = false;
  }
  clear() { this.n = 0; }
  add(x: number, y: number, z: number, w: number, h: number, c: Color, a: number) {
    if (this.n >= this.max || z < -330) return;
    this.place.setXYZ(this.n, x, y, z);
    this.size.setXY(this.n, w, h);
    this.color.setXYZW(this.n, c.r, c.g, c.b, a);
    this.n++;
  }
  send() {
    this.mesh.geometry.instanceCount = this.n;
    for (const a of [this.place, this.size, this.color]) a.needsUpdate = true;
  }
}

/** Yolun üzü: asfalt dənələri, təkər izləri, yamaqlar, zolaq xətləri. 18 metrdən bir təkrarlanır. */
function roadTextures() {
  const [w, h] = [512, 1024];
  const long = 18;
  const make = (draw: (g: CanvasRenderingContext2D) => void, color: boolean) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d")!);
    const t = new CanvasTexture(c);
    t.wrapT = RepeatWrapping;
    t.anisotropy = 8;
    if (color) t.colorSpace = SRGBColorSpace;
    return t;
  };
  const px = (x: number) => ((x + EDGE) / (2 * EDGE)) * w;
  const grain = (g: CanvasRenderingContext2D, amount: number) => {
    const d = g.getImageData(0, 0, w, h);
    for (let i = 0; i < d.data.length; i += 4) {
      const n = (Math.random() - 0.5) * amount;
      for (let k = 0; k < 3; k++) d.data[i + k] += n;
    }
    g.putImageData(d, 0, 0);
  };
  const tracks = (g: CanvasRenderingContext2D, style: string) => {
    for (let l = 0; l < 3; l++) for (const s of [-0.8, 0.8]) {
      const x = px(laneX(l) + s);
      const f = g.createLinearGradient(x - 16, 0, x + 16, 0);
      f.addColorStop(0, "transparent");
      f.addColorStop(0.5, style);
      f.addColorStop(1, "transparent");
      g.fillStyle = f;
      g.fillRect(x - 16, 0, 32, h);
    }
  };
  const map = make((g) => {
    g.fillStyle = "#37333b";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "rgb(20 17 24 / .35)";
    for (const [x, y, a, b] of [[60, 180, 90, 210], [330, 610, 120, 130], [210, 870, 70, 90]]) g.fillRect(x, y, a, b);
    tracks(g, "rgb(14 12 18 / .5)");
    grain(g, 34);
    g.fillStyle = "rgb(214 206 204 / .82)";
    for (const x of [-LANE / 2, LANE / 2]) for (let y = 0; y < 2; y++) g.fillRect(px(x) - 3, (y * h) / 2 + 60, 6, h / 4.4);
    for (const x of [-EDGE + 0.55, EDGE - 0.55]) g.fillRect(px(x) - 3, 0, 6, h);
    // Köhnəlmiş boya
    g.fillStyle = "#37333b";
    for (let i = 0; i < 900; i++) g.fillRect(Math.random() * w, Math.random() * h, 1.6, 1.6);
  }, true);
  const rough = make((g) => {
    g.fillStyle = "#8c8c8c";
    g.fillRect(0, 0, w, h);
    // Yaş yerlər göyü əks etdirir. Yuxarı və aşağı kənar eyni qalır ki, birləşmə görünməsin
    g.filter = "blur(18px)";
    for (const [x, y, a, b] of [[110, 330, 70, 150], [300, 520, 120, 90], [420, 260, 50, 170], [190, 760, 90, 120], [380, 800, 80, 70]]) {
      g.fillStyle = "#3c3c3c";
      g.beginPath();
      g.ellipse(x, y, a, b, 0.2, 0, 7);
      g.fill();
    }
    g.filter = "none";
    tracks(g, "rgb(84 84 84 / .8)");
    grain(g, 26);
  }, false);
  return { map, rough, long };
}

/** Axşam göyü bir dəfə çəkilib şəkil kimi saxlanır: buludlar hər kadrda hesablanmır */
function paintSky(renderer: WebGLRenderer, target: WebGLRenderTarget) {
  const scene = new Scene();
  const quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    depthTest: false,
    vertexShader: "varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: `varying vec2 v;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      float fbm(vec2 p) { float s = 0., a = .5; for (int i = 0; i < 6; i++) { s += a * n(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
      void main() {
        float y = v.y;
        vec3 c = mix(vec3(.80, .40, .30), vec3(.50, .19, .32), smoothstep(.02, .24, y));
        c = mix(c, vec3(.25, .11, .27), smoothstep(.18, .5, y));
        c = mix(c, vec3(.09, .055, .17), smoothstep(.45, .95, y));
        // Günəş batan tərəf
        c += vec3(.42, .20, .06) * exp(-pow((v.x - .56) * 3.4, 2.)) * exp(-y * 5.);
        vec2 p = vec2(v.x * 9., y * 26. / (1. + y * 2.2));
        float cloud = smoothstep(.47, .78, fbm(p + fbm(p * .7) * 1.4)) * smoothstep(.03, .16, y) * (1. - smoothstep(.55, 1., y) * .6);
        vec3 lit = mix(vec3(.86, .38, .34), vec3(.30, .14, .30), smoothstep(.1, .62, y));
        c = mix(c, lit, cloud * .62);
        c = mix(c, c * .55, smoothstep(.55, .85, fbm(p + vec2(.2, -.9))) * cloud * .8);
        c = mix(vec3(${DUSK.clone().convertLinearToSRGB().toArray().map((x) => x.toFixed(3)).join(",")}), c, smoothstep(-.005, .05, y));
        c += step(.9985, h(floor(v * vec2(1024., 512.)))) * smoothstep(.45, .8, y) * .35 * (1. - cloud);
        c += (h(v * 997.) - .5) / 128.;
        gl_FragColor = vec4(pow(max(c, 0.), vec3(2.2)), 1.);
      }`,
  }));
  quad.frustumCulled = false;
  scene.add(quad);
  renderer.setRenderTarget(target);
  renderer.render(scene, new PerspectiveCamera());
  renderer.setRenderTarget(null);
  quad.geometry.dispose();
  quad.material.dispose();
}

/** Alov qüllələri: nazilən gövdə, üzərində hərəkət edən işıqlar */
function flameTowers(time: { value: number }) {
  const parts: BufferGeometry[] = [];
  for (const [x, z, tall, wide, lean] of [[-34, 0, 150, 19, 1], [4, 26, 132, 17, -0.2], [38, -8, 142, 18, -1]]) {
    const [rows, sides] = [40, 28];
    const pos: number[] = [], uv: number[] = [], index: number[] = [];
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      const r = wide * (1 + 0.16 * Math.sin(t * 2.6)) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.7)), 0.72);
      const dx = lean * wide * (0.62 * t * t - 0.12 * Math.sin(t * Math.PI));
      for (let k = 0; k <= sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        pos.push(x + dx + Math.cos(a) * r, t * tall, z + Math.sin(a) * r * 0.62);
        uv.push(k / sides + x * 0.37, t);
      }
    }
    for (let i = 0; i < rows; i++) for (let k = 0; k < sides; k++) {
      const a = i * (sides + 1) + k;
      index.push(a, a + sides + 1, a + 1, a + 1, a + sides + 1, a + sides + 2);
    }
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(index);
    parts.push(g);
  }
  return new Mesh(mergeGeometries(parts), new ShaderMaterial({
    side: DoubleSide,
    uniforms: { time },
    vertexShader: "varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform float time; varying vec2 v;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      void main() {
        vec3 body = mix(vec3(.21, .11, .20), vec3(.36, .17, .25), v.y);
        float f = n(vec2(v.x * 9., v.y * 4. - time * .55)) * .65 + n(vec2(v.x * 21., v.y * 9. - time * .9)) * .35;
        float fire = smoothstep(.12, .75, f + .42 - v.y * .62);
        vec3 glow = mix(vec3(.72, .10, .16), vec3(1., .56, .20), smoothstep(.45, 1., fire + (1. - v.y) * .2));
        float led = .72 + .28 * step(.35, fract(v.y * 34.));
        gl_FragColor = vec4(mix(body, glow, fire * .82 * led), 1.);
      }`,
  }));
}

/** Uzaqdakı şəhər: üst-üstə iki cərgə bina, pəncərə işıqları */
function skyline() {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 256;
  const g = c.getContext("2d")!;
  for (const [fill, base, tall, seed] of [["#5a2c47", 70, 60, 1], ["#3b1d36", 40, 62, 2]] as const) {
    let x = 0;
    for (let i = 0; x < 2048; i++) {
      const w = 18 + noise(i * 3 + seed) * 44;
      // Şəhər soldakı təpəyə qalxır
      const hill = 58 * Math.exp(-(((x - 1130) / 260) ** 2));
      const h = base + hill + noise(i * 7 + seed) * tall * (noise(i * 11 + seed) > 0.8 ? 1.5 : 0.7);
      g.fillStyle = fill;
      g.fillRect(x, 256 - h, w + 1, h);
      for (let y = 256 - h + 5; y < 250; y += 6) for (let u = x + 3; u < x + w - 3; u += 5)
        if (noise(u * 13.7 + y * 3.1) > 0.83) {
          g.fillStyle = noise(u + y) > 0.4 ? "rgb(255 190 120 / .75)" : "rgb(255 225 190 / .55)";
          g.fillRect(u, y, 2, 2.4);
        }
      x += w;
    }
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Çantanın üstündəki loqo saytın öz ikonundan götürülür */
async function logoTexture() {
  const text = await fetch("/icons.svg").then((r) => r.text());
  const d = text.match(/<symbol id="logo"[^>]*>\s*<path[^>]* d="([^"]+)"/)?.[1];
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 232;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.scale(512 / 1460, 512 / 1460);
  g.translate(6, 8);
  if (d) g.fill(new Path2D(d), "evenodd");
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const paints: Record<CarKind, number[]> = {
  sedan: [0xe9e7ea, 0x16151a, 0x7b7c84, 0x2a3350, 0x5c1220, 0xb9b6b4],
  krossover: [0x1a191d, 0xdedce0, 0x5d5f66, 0x27303a, 0x6b1a22],
  taksi: [0x46306e],
  avtobus: [0xa81c28],
};
/** Arxa işıqların yarımeni və hündürlüyü */
const lamps: Record<CarKind, [number, number]> = { sedan: [0.7, 0.82], krossover: [0.72, 0.97], taksi: [0.66, 0.86], avtobus: [1.08, 1.1] };

export type RideScene = { draw: (ride: Ride, dt: number) => void; bump: () => void; resize: () => void; dispose: () => void };

/** canvas-da səhnəni qurur. calm: silkələnmə və əyilmə olmasın (istifadəçi hərəkəti azaldıb) */
export async function createScene(canvas: HTMLCanvasElement, calm: boolean): Promise<RideScene> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance", stencil: false });
  renderer.toneMapping = NoToneMapping;
  renderer.setClearColor(FOG);
  try {
    return await build(renderer, canvas, calm);
  } catch (e) {
    renderer.dispose();
    throw e;
  }
}

async function build(renderer: WebGLRenderer, canvas: HTMLCanvasElement, calm: boolean): Promise<RideScene> {
  const loader = new TextureLoader();
  const gltf = new GLTFLoader();
  const [courier, traffic, palm, tree, logo, ...fronts] = await Promise.all([
    gltf.loadAsync("/oyun/kuryer.glb"), gltf.loadAsync("/oyun/masinlar.glb"), loadTexture(loader, "palma"), loadTexture(loader, "agac"), logoTexture(),
    loadTexture(loader, "fasad1"), loadTexture(loader, "fasad2"), loadTexture(loader, "fasad3"),
  ]);

  const scene = new Scene();
  scene.fog = new FogExp2(FOG, DENSITY);
  const camera = new PerspectiveCamera(60, 1, 0.3, 1200);
  const time = { value: 0 };

  // Göy və uzaq şəhər: dumana və əyilməyə tabe deyil
  const sky = new WebGLRenderTarget(1024, 512, { minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, type: HalfFloatType });
  const far = new Group();
  const dome = new Mesh(new PlaneGeometry(2700, 620), new MeshBasicMaterial({ map: sky.texture, fog: false, depthWrite: false }));
  dome.position.set(0, 285, -900);
  dome.renderOrder = -3;
  const city = new Mesh(new PlaneGeometry(1700, 150), new MeshBasicMaterial({ map: skyline(), fog: false, transparent: true, depthWrite: false }));
  city.position.set(60, 60, -760);
  city.renderOrder = -1;
  const towers = flameTowers(time);
  towers.position.set(150, 40, -790);
  towers.renderOrder = -2;
  far.add(dome, towers, city);
  scene.add(far);

  // Boyaların üstündə görünən əks: göy və fənərlər
  const room = new Scene();
  const envSky = new Mesh(new SphereGeometry(50, 24, 16), new ShaderMaterial({
    side: DoubleSide,
    vertexShader: "varying vec3 p; void main() { p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec3 p; void main() {
      vec3 c = mix(vec3(.62, .25, .24), vec3(.10, .045, .15), smoothstep(0., .55, p.y));
      c = mix(c, vec3(.02, .014, .025), smoothstep(.02, -.12, p.y));
      c += vec3(1., .5, .2) * exp(-pow(p.y * 7., 2.)) * smoothstep(.3, 1., -p.z) * .7;
      gl_FragColor = vec4(c, 1.); }`,
  }));
  room.add(envSky);
  const bulb = new MeshBasicMaterial({ color: new Color(9, 6, 3.4) });
  const bulbGeo = new BoxGeometry(3.4, 0.6, 3.4);
  for (const [x, z] of [[14, -18], [14, 8], [-14, -6], [-13, 20]]) {
    const b = new Mesh(bulbGeo, bulb);
    b.position.set(x, 17, z);
    room.add(b);
  }
  const pmrem = new PMREMGenerator(renderer);
  const env = pmrem.fromScene(room, 0.02);
  scene.environment = env.texture;
  scene.environmentIntensity = 1.15;
  pmrem.dispose();
  envSky.geometry.dispose();
  envSky.material.dispose();
  bulbGeo.dispose();
  bulb.dispose();
  scene.add(new HemisphereLight(0xb06a90, 0x241620, 0.7));
  const rim = new DirectionalLight(0xff9a78, 1.1);
  rim.position.set(3, 4, -8);
  const lampLight = new DirectionalLight(0xffc88e, 1);
  // Kamera tərəfdən zəif işıq: kuryer qaranlıqda itməsin
  const fill = new DirectionalLight(0xffb9a6, 0.75);
  fill.position.set(-2, 3, 7);
  scene.add(rim, fill, lampLight, lampLight.target);

  // Yol və səkilər
  const { map, rough, long } = roadTextures();
  const strip = (from: number, to: number, y: number, m: Material) => {
    const g = new PlaneGeometry(to - from, 440, 1, 90).rotateX(-Math.PI / 2);
    const mesh = new Mesh(g, curved(m));
    mesh.position.set((from + to) / 2, y, -200);
    scene.add(mesh);
    return mesh;
  };
  map.repeat.set(1, 440 / long);
  rough.wrapT = RepeatWrapping;
  strip(-EDGE, EDGE, 0, new MeshStandardMaterial({ map, roughnessMap: rough, roughness: 1, metalness: 0.12, envMapIntensity: 1.25 }));
  const paving = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
      const v = 74 + noise(x * 7 + y * 13) * 22;
      g.fillStyle = `rgb(${v * 0.72} ${v * 0.63} ${v * 0.66})`;
      g.fillRect(x * 64 + (y % 2) * 32 - 32, y * 32, 63, 31);
      g.fillRect(x * 64 + (y % 2) * 32 + 224, y * 32, 63, 31);
    }
    const t = new CanvasTexture(c);
    t.wrapS = t.wrapT = RepeatWrapping;
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  })();
  const paveOf = (wide: number) => {
    const t = paving.clone();
    t.repeat.set(wide / 3, 440 / 3);
    return t;
  };
  const paves = [paveOf(5), paveOf(11)];
  strip(WALL - 0.4, -EDGE, 0.16, new MeshStandardMaterial({ map: paves[0], roughness: 0.75, envMapIntensity: 0.6 }));
  strip(EDGE, 17, 0.16, new MeshStandardMaterial({ map: paves[1], roughness: 0.75, envMapIntensity: 0.6 }));
  strip(17, 330, -0.9, new MeshStandardMaterial({ color: 0x120a1c, roughness: 0.3, metalness: 0.4, envMapIntensity: 0.7 }));
  // Səki ilə bulvar arasında çəmənlik
  strip(10.4, 15.4, 0.2, new MeshStandardMaterial({ color: 0x1c2a17, roughness: 1, envMapIntensity: 0.35 }));

  const curb = new MeshStandardMaterial({ color: 0x6f6362, roughness: 0.8 });
  const wallStone = new MeshStandardMaterial({ color: 0x86756a, roughness: 0.85 });
  const longBox = (x: number, y: number, w: number, h: number, m: Material) => {
    const mesh = new Mesh(new BoxGeometry(w, h, 440, 1, 1, 90), curved(m));
    mesh.position.set(x, y, -200);
    scene.add(mesh);
  };
  longBox(-EDGE - 0.12, 0.09, 0.24, 0.19, curb);
  longBox(EDGE + 0.12, 0.09, 0.24, 0.19, curb);
  longBox(16.9, 0.62, 0.3, 1, wallStone);
  longBox(10.3, 0.22, 0.14, 0.16, curb);

  /** Yol boyu təkrarlanan əşyalar: bir InstancedMesh, yeri hər kadrda dövrə vurur */
  const repeats: { mesh: InstancedMesh; every: number; span: number; items: { x: number; z: number; s: number }[] }[] = [];
  const m4 = new Matrix4();
  const repeat = (g: BufferGeometry, m: Material, span: number, items: { x: number; z: number; s: number }[]) => {
    const copies = Math.ceil(380 / span) + 1;
    const mesh = new InstancedMesh(g, curved(m), items.length * copies);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    scene.add(mesh);
    repeats.push({ mesh, every: copies, span, items });
    return mesh;
  };

  // Binalar: ön üz hazır şəkildir, yan üz və dam düz daş
  const W = 24;
  const heights = [23.2, 24.2, 30.6];
  const order: [number, number][] = [[0, 1], [2, 1], [1, 1], [0, 0.93], [1, 1.06], [2, 0.9]];
  const block = order.length * W + 9;
  const sideMat = new MeshStandardMaterial({ color: 0x4d3a3c, roughness: 0.95 });
  heights.forEach((h, k) => {
    const front = new PlaneGeometry(W, h, 6, 1).rotateY(Math.PI / 2).translate(WALL, h / 2 + 0.16, 0);
    const items = order.flatMap(([kind, s], i) => (kind === k ? [{ x: 0, z: -(i * W + W / 2 + (i > 2 ? 9 : 0)), s }] : []));
    repeat(front, new MeshBasicMaterial({ map: fronts[k] }), block, items);
    repeat(mergeGeometries([
      new PlaneGeometry(14, h).translate(WALL - 7, h / 2 + 0.16, W / 2),
      new BoxGeometry(0.7, 0.35, W).translate(WALL + 0.3, h + 0.02, 0),
      new BoxGeometry(0.45, 0.22, W).translate(WALL + 0.18, h * (k === 2 ? 0.143 : k ? 0.198 : 0.233) + 0.16, 0),
    ]), sideMat.clone(), block, items);
  });

  // Fənərlər sağda
  const pole = mergeGeometries([
    new CylinderGeometry(0.05, 0.09, 7.4, 8).translate(0, 3.7, 0), new CylinderGeometry(0.13, 0.16, 0.7, 10).translate(0, 0.35, 0),
    new CylinderGeometry(0.035, 0.05, 2.6, 6).rotateZ(Math.PI / 2 - 0.12).translate(-1.25, 7.5, 0), new BoxGeometry(0.75, 0.1, 0.26).translate(-2.7, 7.64, 0),
  ]);
  repeat(pole, new MeshStandardMaterial({ color: 0x1d1a20, roughness: 0.5, metalness: 0.6 }), LAMP, [{ x: EDGE + 0.8, z: 0, s: 1 }]);
  const leaf = (t: Texture) => new MeshBasicMaterial({ map: t, alphaTest: 0.42, alphaToCoverage: true });
  repeat(new PlaneGeometry(6, 8.6).translate(0, 4.3, 0), leaf(palm), 68, [{ x: 8.6, z: -9, s: 1 }, { x: 8.9, z: -26, s: 1.08 }, { x: 8.5, z: -43, s: 0.94 }, { x: 8.8, z: -60, s: 1.02 }, { x: 14.6, z: -34, s: 1.1 }]);
  repeat(new PlaneGeometry(5.6, 6.2).translate(0, 3.1, 0), leaf(tree), 68, [{ x: 13, z: -14, s: 1.05 }, { x: 14.2, z: -52, s: 1.15 }, { x: 12.6, z: -66, s: 0.92 }]);

  // Maşınlar: hər növ və material üçün bir InstancedMesh
  const cars = {} as Record<CarKind, { mesh: InstancedMesh; paint: boolean }[]>;
  const tint = new Color();
  for (const kind of Object.keys(sizes) as CarKind[]) {
    cars[kind] = [];
    traffic.scene.getObjectByName(kind)!.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const m = tuned(o.material as MeshStandardMaterial);
      const mesh = new InstancedMesh(o.geometry, m, MAX_CARS);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      const paint = m.name === "boya";
      if (paint) for (let i = 0; i < MAX_CARS; i++) mesh.setColorAt(i, tint.set(0xffffff));
      scene.add(mesh);
      cars[kind].push({ mesh, paint });
    });
  }

  const rider = new Group();
  courier.scene.traverse((o) => { if (o instanceof Mesh) o.material = tuned(o.material as MeshStandardMaterial); });
  const badge = new Mesh(new PlaneGeometry(0.33, 0.15), curved(new MeshStandardMaterial({ map: logo, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 })));
  badge.position.set(0, 1.045, 1.0125);
  rider.add(courier.scene, badge);
  scene.add(rider);

  const shade = new Spots(24, true, true);
  const pools = new Spots(140, true);
  const glows = new Spots(170, false);
  shade.mesh.renderOrder = 1;
  pools.mesh.renderOrder = 2;
  glows.mesh.renderOrder = 5;
  scene.add(shade.mesh, pools.mesh, glows.mesh);

  const black = new Color(0x050308), warm = new Color(1, 0.6, 0.27), red = new Color(1, 0.07, 0.05), head = new Color(1, 0.86, 0.66), brand = new Color(1, 0.12, 0.38), amber = new Color(1, 0.45, 0.05), shop = new Color(1, 0.68, 0.36);

  let shake = 0, lean = 0, lastX = 0, wide = 0;
  // Kadr gecikəndə təsvirin dəqiqliyi azalır, ekranda ölçüsü dəyişmir
  let scale = Math.min(devicePixelRatio, 1.75), slow = 0, frames = 0;
  const resize = () => {
    const [w, h] = [canvas.clientWidth || 1, canvas.clientHeight || 1];
    renderer.setPixelRatio(scale);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    wide = camera.aspect < 1 ? 1 : 0;
    camera.updateProjectionMatrix();
  };

  const draw = (r: Ride, dt: number) => {
    time.value += dt;
    frames++;
    slow += dt;
    if (slow > 1.5) {
      const ms = (slow / frames) * 1000;
      if (ms > 22 && scale > 0.7) { scale = Math.max(0.7, scale * 0.82); resize(); }
      slow = frames = 0;
    }

    const at = r.at;
    if (!calm) {
      bend.value.set((Math.sin(at / 310) + Math.sin(at / 173 + 1.3) * 0.6) * 0.00021, Math.sin(at / 260 + 2) * 0.00004);
      far.position.x = bend.value.x * 190000;
    }
    map.offset.y = rough.offset.y = mod(at / long, 1);
    for (const p of paves) p.offset.y = mod(at / 3, 1);

    for (const { mesh, every, span, items } of repeats) {
      const start = mod(at, span);
      let i = 0;
      for (let k = 0; k < every; k++) for (const it of items) {
        m4.makeScale(1, it.s, 1).setPosition(it.x, 0, start + it.z - (k - 1) * span);
        mesh.setMatrixAt(i++, m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    shade.clear();
    pools.clear();
    glows.clear();

    // Fənər işıqları və onların yaş yoldakı əksi
    const lampAt = mod(at, LAMP);
    for (let i = -1; i < 10; i++) {
      const z = lampAt - i * LAMP;
      glows.add(EDGE - 1.9, 7.5, z, 2.7, 2.3, warm, 1);
      pools.add(EDGE - 2.6, 0.03, z, 6.6, 8.5, warm, 0.24);
      pools.add(EDGE - 2.2, 0.035, z + 5, 0.5, 6.5, warm, 0.34);
      pools.add(9.6, 0.2, z, 3.6, 5, warm, 0.13);
    }
    // Vitrinlərin səkiyə düşən işığı
    for (let i = -1; i < 22; i++) pools.add(WALL + 2.4, 0.19, mod(at, 12) - i * 12, 3.4, 6, shop, 0.23);
    // Qarşı sahilin işıqları
    for (let i = 0; i < 26; i++) {
      const x = 60 + i * 15 + noise(i) * 9;
      glows.add(x, 1.5 + noise(i + 9) * 4, -320, 2.4, 2.4, noise(i + 4) > 0.7 ? red : warm, 1.3);
      pools.add(x * 0.72, -0.86, -205, 0.7, 60, warm, 0.5);
    }
    // Fənərin altından keçəndə kuryerin üstünə işıq düşür
    const near = mod(at + LAMP / 2, LAMP) - LAMP / 2;
    lampLight.intensity = 0.35 + 2.1 * Math.exp(-((near / 8.5) ** 2));
    lampLight.position.set(3.5, 7, near * 0.9);

    const used: Record<CarKind, number> = { sedan: 0, krossover: 0, taksi: 0, avtobus: 0 };
    const blink = time.value % 0.7 < 0.38;
    for (const c of r.cars) {
      const i = used[c.kind];
      if (i >= MAX_CARS) continue;
      used[c.kind]++;
      const z = at - c.at;
      const [half, w] = sizes[c.kind];
      const turning = c.turn?.on ? Math.sign(laneX(c.lane) - c.x) * Math.min(1, Math.abs(laneX(c.lane) - c.x)) : 0;
      m4.makeRotationY(-turning * 0.07).setPosition(c.x, 0, z);
      const list = paints[c.kind];
      for (const { mesh, paint } of cars[c.kind]) {
        mesh.setMatrixAt(i, m4);
        if (paint) mesh.setColorAt(i, tint.set(list[Math.floor(c.tint * list.length) % list.length]));
      }
      shade.add(c.x, 0.02, z, w * 1.5, half * 1.32, black, 0.85);
      const [lx, ly] = lamps[c.kind];
      for (const s of [-1, 1]) {
        glows.add(c.x + s * lx, ly, z + half + 0.05, 0.62, 0.42, red, 0.85);
        pools.add(c.x + s * lx, 0.03, z + half + 2.6, 0.42, 2.9, red, 0.5);
      }
      pools.add(c.x, 0.03, z - half - 6, 1.9, 7, head, 0.2);
      if (c.turn && blink && Math.abs(laneX(c.turn.to) - c.x) > 0.3 && c.at - at < 85) glows.add(c.x + Math.sign(laneX(c.turn.to) - c.x) * (lx + 0.16), ly, z + half + 0.08, 0.95, 0.75, amber, 1.3);
    }
    for (const kind of Object.keys(cars) as CarKind[]) for (const { mesh, paint } of cars[kind]) {
      mesh.count = used[kind];
      mesh.instanceMatrix.needsUpdate = true;
      if (paint && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    // Ünvan: zolağın üstündə işıq sütunu
    const sz = at - r.stop.at;
    if (r.phase === "run") {
      const x = laneX(r.stop.lane);
      const beat = 0.85 + 0.15 * Math.sin(time.value * 5);
      pools.add(x, 0.04, sz, 2.1, 15, brand, 1.0 * beat);
      pools.add(x, 0.045, sz, 1.0, 9, head, 0.42 * beat);
      glows.add(x, 6, sz, 1.5, 11, brand, 0.95 * beat);
      glows.add(x, 6, sz, 0.42, 10, head, 0.8 * beat);
    }

    // Kuryer
    const side = dt ? (r.x - lastX) / dt : 0;
    lastX = r.x;
    lean += (Math.max(-1, Math.min(1, side / 15)) - lean) * Math.min(1, dt * 11);
    shake = Math.max(0, shake - dt * 2.2);
    const jolt = calm ? 0 : shake * shake;
    const hum = calm ? 0 : Math.sin(time.value * 31) * 0.004 + Math.sin(time.value * 7.3) * 0.006;
    rider.position.set(r.x, hum, 0);
    rider.rotation.set(jolt * 0.12, -lean * 0.16, -lean * 0.44 + Math.sin(time.value * 23) * jolt * 0.2 + Math.sin(time.value * 1.7) * 0.012);
    shade.add(r.x, 0.022, 0, 0.5, 1.5, black, 0.7);
    glows.add(r.x + lean * 0.3, 0.7, 1.02, 0.42, 0.26, red, 0.9);
    pools.add(r.x, 0.03, 2.4, 0.4, 2, red, 0.42);
    pools.add(r.x, 0.03, -9.5, 2.1, 9, head, 0.34);
    pools.add(r.x, 0.032, -6, 0.9, 5, head, 0.22);
    shade.send();
    pools.send();
    glows.send();

    const fast = Math.max(0, Math.min(1, (r.speed - 18) / 18));
    const fov = (wide ? 70 : 54) + (calm ? 0 : fast * 9);
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 3);
    camera.position.set(r.x * 0.78 + Math.sin(time.value * 57) * jolt * 0.11, (wide ? 3.05 : 2.45) + Math.sin(time.value * 71) * jolt * 0.09, wide ? 6.4 : 5.6);
    camera.lookAt(r.x * 0.88, wide ? 1.05 : 1.35, -9);
    camera.rotation.z += calm ? 0 : -lean * 0.022;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  };

  resize();
  // Şeyderlər və şəkillər oyundan əvvəl hazırlanır ki, ilk saniyələrdə donmasın
  await renderer.compileAsync(scene, camera);
  for (const t of [palm, tree, logo, map, rough, ...paves, ...fronts]) renderer.initTexture(t);
  // Ən sonda: əks şəklinin hazırlanması bu hədəfi təmizləyir
  paintSky(renderer, sky);

  return {
    draw, resize,
    bump: () => { shake = 1; },
    dispose: () => {
      const seen = new Set<{ dispose: () => void }>([sky, env, map, rough, logo, palm, tree, paving, ...paves, ...fronts]);
      const collect = (o: Object3D) => {
        if (!(o instanceof Mesh)) return;
        seen.add(o.geometry);
        for (const m of [o.material].flat() as (Material & { map?: Texture | null })[]) {
          seen.add(m);
          if (m.map) seen.add(m.map);
        }
        if (o instanceof InstancedMesh) seen.add(o);
      };
      scene.traverse(collect);
      seen.forEach((x) => x.dispose());
      renderer.dispose();
    },
  };
}

/** Blender materialını oyuna uyğunlaşdırır */
function tuned(m: MeshStandardMaterial) {
  const mine = m.userData.tuned ? m : curved(m);
  mine.userData.tuned = true;
  if (m.name === "arxa-isiq") { m.emissive.set(0xff1c14); m.emissiveIntensity = 1.4; }
  if (m.name === "on-isiq" || m.name === "taksi") m.emissiveIntensity = 1.2;
  return mine;
}
