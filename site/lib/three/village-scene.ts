// The village in 3D on real ground: a 2.4 km square of a candidate region's terrain and land cover
// (scripts/geo-terrain.ts: heights from USGS 3DEP, Uruguay's and New Zealand's national models or
// Copernicus GLO-30; land cover from ESA WorldCover), set in a coarser 18 km ring of the land around
// it, lit by the sun of its own latitude, with homes, shared buildings, solar rows and fields drawn
// to the sizes the capacity model computes. Browser only; loaded after the page renders.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export interface VillageSizes {
  households: number;
  /** Panel area, m2 (the parcel spec's solar threshold). */
  panelM2: number;
  /** Cropland, acres. */
  cropAcres: number;
}
export interface SceneOptions {
  mode: "hero" | "explore";
  /** The region whose ground to draw: site/public/terrain/<id>.json and .bin. */
  terrain: string;
  sizes: VillageSizes;
  dark: boolean;
  reducedMotion: boolean;
}
export interface VillageScene {
  update(sizes: VillageSizes): void;
  setDark(dark: boolean): void;
  dispose(): void;
}

interface Terrain {
  n: number;
  cell: number;
  /** Metres above the lowest cell, before exaggeration. */
  h: Float32Array;
  flow: Uint8Array;
  /** Each cell's ESA WorldCover class code (10 trees, 30 grassland, 80 water, ...). */
  cover: Uint8Array;
  bench: { x: number; y: number; cells: number };
  /** The latitude of the square's centre: which way, and how high, the sun stands. */
  lat: number;
  /** The land around the square, centred on it: heights in metres above the square's lowest cell. */
  ring: { n: number; cell: number; h: Float32Array; cover: Uint8Array };
}

const M2_PER_ACRE = 4046.8564224;
const PANEL_M2 = 1.998; // the 450 W module of data/inputs/parcel.json, 1762 x 1134 mm
const CREEK = 214;

const terrainLoads = new Map<string, Promise<Terrain>>();
function loadTerrain(id: string): Promise<Terrain> {
  const known = terrainLoads.get(id);
  if (known) return known;
  const load = (async () => {
    const ok = (r: Response) => {
      if (!r.ok) throw new Error(`terrain ${id}: ${r.status}`);
      return r;
    };
    const [meta, bin, land] = await Promise.all([
      fetch(`/terrain/${id}.json`).then((r) => ok(r).json()),
      fetch(`/terrain/${id}.bin`).then((r) => ok(r).arrayBuffer()),
      fetch(`/terrain/${id}.land.bin`).then((r) => ok(r).arrayBuffer()),
    ]);
    const n = meta.n as number;
    const dv = new DataView(bin);
    const h = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) h[i] = dv.getUint16(i * 2, true) / 10;
    // The land file: the square's classes four bits a cell, then the ring's heights and classes
    // (data/SCHEMA.md, Terrain).
    const classes = meta.land.classes as number[];
    const bytes = new Uint8Array(land);
    const unpack = (from: number, count: number) => {
      const out = new Uint8Array(count);
      for (let i = 0; i < count; i++)
        out[i] = classes[((bytes[from + (i >> 1)] ?? 0) >> ((i & 1) * 4)) & 15] ?? 0;
      return out;
    };
    const rn = meta.ring.n as number;
    const ringAt = Math.ceil((n * n) / 2);
    const ldv = new DataView(land);
    const rh = new Float32Array(rn * rn);
    for (let i = 0; i < rn * rn; i++)
      rh[i] = ldv.getUint16(ringAt + i * 2, true) / 10 + meta.ring.min_m - meta.min_m;
    return {
      n,
      cell: meta.cell_m,
      h,
      flow: new Uint8Array(bin, n * n * 2, n * n),
      cover: unpack(0, n * n),
      bench: meta.bench,
      lat: (meta.bbox[1] + meta.bbox[3]) / 2,
      ring: { n: rn, cell: meta.ring.cell_m, h: rh, cover: unpack(ringAt + rn * rn * 2, rn * rn) },
    };
  })();
  // A failed load is not kept, so the next scene can try again.
  load.catch(() => terrainLoads.delete(id));
  terrainLoads.set(id, load);
  return load;
}

const at = (a: ArrayLike<number>, i: number) => a[i] ?? 0;

/** Seeded random, so the woods and the village look the same on every visit. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Toward a body on the celestial equator (the sun at an equinox, or the full moon then) at `lat`,
 * `hours` from when it is highest (positive after): x east, y up, z south. At 35 degrees north, four
 * hours after noon, the sun stands about 24 degrees up in the west-south-west; at 35 degrees south,
 * in the west-north-west.
 */
function skyDir(lat: number, hours: number): THREE.Vector3 {
  const phi = (lat * Math.PI) / 180;
  const h = (hours * 15 * Math.PI) / 180;
  const north = -Math.sin(phi) * Math.cos(h);
  return new THREE.Vector3(-Math.sin(h), Math.cos(phi) * Math.cos(h), -north).normalize();
}

/** How each cell is drawn. */
const K = {
  woods: 0,
  grass: 1,
  water: 2,
  village: 3,
  field: 4,
  solar: 5,
  shrub: 6,
  crop: 7,
  built: 8,
  bare: 9,
  snow: 10,
  wetland: 11,
  moss: 12,
} as const;
/** An ESA WorldCover class (scripts/geo-terrain.ts) as the kind of ground the scene draws. */
function kindOf(code: number): number {
  switch (code) {
    case 10: // tree cover
    case 95: // mangroves
      return K.woods;
    case 20:
      return K.shrub;
    case 40:
      return K.crop;
    case 50:
      return K.built;
    case 60:
      return K.bare;
    case 70:
      return K.snow;
    case 80:
      return K.water;
    case 90:
      return K.wetland;
    case 100:
      return K.moss;
    default: // 30 grassland
      return K.grass;
  }
}

const PALETTE = {
  day: {
    skyTop: 0x8fb3cf,
    skyHorizon: 0xf4dcb4,
    fog: 0xeadcc4,
    hemiSky: 0xcfe0ee,
    hemiGround: 0x3d4a2a,
    hemi: 0.8,
    sun: 0xffd29a,
    sunI: 3.6,
    forestFloor: 0x3c4a2a,
    slope: 0x56633a,
    // Open land, from WorldCover: grass, scrub, crops, built land, bare ground, snow, marsh, moss.
    grass: 0x93a05a,
    grassSteep: 0x7f8c4c,
    shrub: 0x7b7d4b,
    crop: 0xb3a865,
    cropB: 0xa0ab62,
    // Roofs and roads seen from afar, in the ring: a cool grey, so a town does not read as bare
    // earth. In the square, where its houses are drawn, the ground between them is yards.
    built: 0x8a8d91,
    yards: 0x9b9d7c,
    bare: 0xb8ab8c,
    snow: 0xeef1f3,
    wetland: 0x6e8a63,
    moss: 0x9a9a72,
    // Woods seen from afar, in the ring round the square, where no single tree is drawn.
    canopy: 0x4a6430,
    water: 0x4f7f9a,
    fieldA: 0xb9a35a,
    fieldB: 0x7f9449,
    fieldC: 0xa1b064,
    village: 0x9fae62,
    walls: 0xe9e1cf,
    roof: 0x4a4f52,
    townWalls: 0xd8cfbd,
    townRoofs: [0x8a6556, 0x6f6a66, 0x7f5f52, 0x5f6468, 0x96705c],
    window: 0x2b3438,
    panel: 0x1d2a44,
    frame: 0xb9bcbf,
    trees: [0x3d5a2a, 0x4a6a2e, 0x587534, 0x4f6630, 0x5d7a34, 0x44602c, 0x6f7a34, 0x8a6f2e],
    shrubs: [0x6f7440, 0x7d7a44, 0x65703c, 0x84804a],
    stars: 0,
    exposure: 1,
  },
  // A clear moonlit night: a deep blue sky that lightens to the horizon, cool light from a high
  // moon that still models the ridges, a meadow and fields lighter than the woods so the clearing
  // reads, and warm windows. Dark, but never mud.
  night: {
    skyTop: 0x0a1330,
    skyHorizon: 0x41587f,
    fog: 0x2a3a58,
    hemiSky: 0x9db4e2,
    hemiGround: 0x1b2620,
    hemi: 1.5,
    sun: 0xc9d8ff,
    sunI: 2.8,
    exposure: 1.3,
    forestFloor: 0x27372d,
    slope: 0x2f3f33,
    grass: 0x56664c,
    grassSteep: 0x4b5a43,
    shrub: 0x4a5340,
    crop: 0x646548,
    cropB: 0x5a6447,
    built: 0x4d4741,
    yards: 0x4c5444,
    bare: 0x6b6758,
    snow: 0xb9c3d6,
    wetland: 0x3f5248,
    moss: 0x5b5d4c,
    canopy: 0x2d4535,
    water: 0x5d86ad,
    fieldA: 0x6d6a4c,
    fieldB: 0x4f6046,
    fieldC: 0x5e6c4b,
    village: 0x5a684e,
    walls: 0xd6cdb6,
    roof: 0x3b434b,
    townWalls: 0xa59d8b,
    townRoofs: [0x3d3b3c, 0x34383d, 0x403a38, 0x383a3a],
    window: 0xffc777,
    panel: 0x1d2a4a,
    frame: 0x6d7076,
    trees: [0x2b4334, 0x314b39, 0x38553f, 0x2e4636, 0x3d5642],
    shrubs: [0x3a4636, 0x40493a, 0x37412f],
    stars: 1,
  },
} as const;
type Palette = (typeof PALETTE)["day"] | (typeof PALETTE)["night"];

export async function createVillageScene(
  canvas: HTMLCanvasElement,
  opts: SceneOptions,
): Promise<VillageScene> {
  const t = await loadTerrain(opts.terrain);
  const { n, cell } = t;
  // Vertical exaggeration: hill country of about 100 m reads flat from the air at true scale, so it
  // is raised 1.6 times; steeper ground less, down to none for 160 m of relief or more.
  const relief = Math.max(...t.h);
  const EX = Math.min(1.6, Math.max(1, 160 / Math.max(relief, 1)));
  const side = (n - 1) * cell;
  const small = Math.min(canvas.clientWidth, canvas.clientHeight) < 520;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, small ? 1.5 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(opts.mode === "hero" ? 34 : 40, 1, 5, 30000);
  // The equator side: +1 where the sun crosses the south (the northern hemisphere), -1 the north.
  const eq = t.lat >= 0 ? 1 : -1;

  // Grid helpers: cell (col, row) to world x, z; terrain height anywhere by bilinear sampling.
  const wx = (col: number) => col * cell - side / 2;
  const wz = (row: number) => row * cell - side / 2;
  const heightAt = (x: number, z: number) => {
    const c = Math.max(0, Math.min(n - 1.001, (x + side / 2) / cell));
    const r = Math.max(0, Math.min(n - 1.001, (z + side / 2) / cell));
    const c0 = Math.floor(c);
    const r0 = Math.floor(r);
    const fc = c - c0;
    const fr = r - r0;
    const i = r0 * n + c0;
    const top = at(t.h, i) * (1 - fc) + at(t.h, i + 1) * fc;
    const bot = at(t.h, i + n) * (1 - fc) + at(t.h, i + n + 1) * fc;
    return (top * (1 - fr) + bot * fr) * EX;
  };
  const b = t.bench;
  const center = new THREE.Vector3(wx(b.x + b.cells / 2), 0, wz(b.y + b.cells / 2));
  center.y = heightAt(center.x, center.z);

  // Sky dome: a gradient sphere, drawn behind everything and outside the fog, larger than the ring.
  const SKY = 20000;
  const skyGeo = new THREE.SphereGeometry(SKY, 32, 48);
  const skyColors = new Float32Array(skyGeo.getAttribute("position").count * 3);
  const skyColorAttr = new THREE.BufferAttribute(skyColors, 3);
  skyGeo.setAttribute("color", skyColorAttr);
  const sky = new THREE.Mesh(
    skyGeo,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }),
  );
  scene.add(sky);

  const starGeo = new THREE.BufferGeometry();
  {
    const r = rng(7);
    const pts: number[] = [];
    for (let i = 0; i < 1600; i++) {
      const u = r() * Math.PI * 2;
      const v = Math.acos(r() * 0.95);
      const d = SKY * 0.9;
      pts.push(d * Math.sin(v) * Math.cos(u), d * Math.cos(v), d * Math.sin(v) * Math.sin(u));
    }
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  }
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false }),
  );
  scene.add(stars);

  const hemi = new THREE.HemisphereLight();
  scene.add(hemi);
  const sun = new THREE.DirectionalLight();
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
  const sc = sun.shadow.camera;
  sc.left = -260;
  sc.right = 260;
  sc.top = 260;
  sc.bottom = -260;
  sc.near = 10;
  sc.far = 3000;
  sun.shadow.bias = -0.0006;
  sun.target.position.copy(center);
  scene.add(sun, sun.target);

  // Terrain mesh: one vertex a cell, coloured per cell.
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * n * 3);
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      const i = r * n + c;
      pos[i * 3] = wx(c);
      pos[i * 3 + 1] = at(t.h, i) * EX - (at(t.flow, i) > CREEK ? 1.2 : 0);
      pos[i * 3 + 2] = wz(r);
    }
  const index: number[] = [];
  for (let r = 0; r < n - 1; r++)
    for (let c = 0; c < n - 1; c++) {
      const i = r * n + c;
      index.push(i, i + n, i + 1, i + 1, i + n, i + n + 1);
    }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const colors = new Float32Array(n * n * 3);
  const colorAttr = new THREE.BufferAttribute(colors, 3);
  geo.setAttribute("color", colorAttr);
  const ground = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  ground.receiveShadow = true;
  scene.add(ground);
  const normals = geo.attributes.normal as THREE.BufferAttribute;
  const steep = (i: number) => 1 - normals.getY(i); // 0 flat, larger steeper

  // The land around: the ring's cells, one vertex each, with the square cut out. Its edge vertices
  // on the square's border take the square's own heights there, and a skirt hangs from the
  // square's edge, so no gap opens between the two.
  const rg = t.ring;
  const rc = (rg.n - 1) / 2;
  const half = side / 2;
  const inner = Math.round(half / rg.cell); // ring cells from the centre to the square's edge
  const ringPos = new Float32Array(rg.n * rg.n * 3);
  for (let r = 0; r < rg.n; r++)
    for (let c = 0; c < rg.n; c++) {
      const i = r * rg.n + c;
      const dc = c - rc;
      const dr = r - rc;
      const onEdge =
        Math.max(Math.abs(dc), Math.abs(dr)) === inner &&
        Math.min(Math.abs(dc), Math.abs(dr)) <= inner;
      const x = onEdge ? Math.max(-half, Math.min(half, dc * rg.cell)) : dc * rg.cell;
      const z = onEdge ? Math.max(-half, Math.min(half, dr * rg.cell)) : dr * rg.cell;
      ringPos[i * 3] = x;
      ringPos[i * 3 + 1] = onEdge ? heightAt(x, z) : at(rg.h, i) * EX;
      ringPos[i * 3 + 2] = z;
    }
  const ringIndex: number[] = [];
  for (let r = 0; r < rg.n - 1; r++)
    for (let c = 0; c < rg.n - 1; c++) {
      const inside =
        c >= rc - inner && c + 1 <= rc + inner && r >= rc - inner && r + 1 <= rc + inner;
      if (inside) continue;
      const i = r * rg.n + c;
      ringIndex.push(i, i + rg.n, i + 1, i + 1, i + rg.n, i + rg.n + 1);
    }
  const ringGeo = new THREE.BufferGeometry();
  ringGeo.setAttribute("position", new THREE.BufferAttribute(ringPos, 3));
  ringGeo.setIndex(ringIndex);
  ringGeo.computeVertexNormals();
  const ringColors = new Float32Array(rg.n * rg.n * 3);
  const ringColorAttr = new THREE.BufferAttribute(ringColors, 3);
  ringGeo.setAttribute("color", ringColorAttr);
  const ringMesh = new THREE.Mesh(ringGeo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  scene.add(ringMesh);
  const ringNormals = ringGeo.attributes.normal as THREE.BufferAttribute;
  const skirtMat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  {
    // The square's border, clockwise from the north-west corner, as cell indices.
    const border: number[] = [];
    for (let k = 0; k < n - 1; k++) border.push(k);
    for (let k = 0; k < n - 1; k++) border.push(k * n + n - 1);
    for (let k = n - 1; k > 0; k--) border.push((n - 1) * n + k);
    for (let k = n - 1; k > 0; k--) border.push(k * n);
    border.push(0);
    const sk: number[] = [];
    for (let k = 0; k < border.length - 1; k++) {
      const a = (border[k] ?? 0) * 3;
      const b2 = (border[k + 1] ?? 0) * 3;
      const A = [at(pos, a), at(pos, a + 1), at(pos, a + 2)] as const;
      const B = [at(pos, b2), at(pos, b2 + 1), at(pos, b2 + 2)] as const;
      const A0 = [A[0], A[1] - 40, A[2]] as const;
      const B0 = [B[0], B[1] - 40, B[2]] as const;
      sk.push(...A, ...A0, ...B, ...B, ...A0, ...B0);
    }
    const skirtGeo = new THREE.BufferGeometry();
    skirtGeo.setAttribute("position", new THREE.Float32BufferAttribute(sk, 3));
    skirtGeo.computeVertexNormals();
    scene.add(new THREE.Mesh(skirtGeo, skirtMat));
  }

  // What each cell is (K): its WorldCover class, the creek where the flow gathers, then the
  // village's own ground.
  const kind = new Uint8Array(n * n);
  let villageGroup: THREE.Group | null = null;
  let trees: THREE.InstancedMesh | null = null;
  let treeCount = 0; // trees first in the instances, then shrubs
  let townRoofs: THREE.InstancedMesh | null = null;
  let windows: THREE.InstancedMesh | null = null;
  let glow: THREE.Points | null = null;
  const glowTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d");
    if (x) {
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(255,200,120,0.9)");
      g.addColorStop(0.35, "rgba(255,170,80,0.35)");
      g.addColorStop(1, "rgba(255,150,60,0)");
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
    }
    return new THREE.CanvasTexture(c);
  })();
  const glowMat = new THREE.PointsMaterial({
    size: 70,
    map: glowTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const mats = {
    walls: new THREE.MeshLambertMaterial(),
    roof: new THREE.MeshLambertMaterial(),
    window: new THREE.MeshBasicMaterial(),
    panel: new THREE.MeshPhongMaterial({ shininess: 80, specular: 0x8899aa }),
    frame: new THREE.MeshLambertMaterial(),
    tree: new THREE.MeshLambertMaterial({ vertexColors: false }),
    townWalls: new THREE.MeshLambertMaterial(),
    townRoof: new THREE.MeshLambertMaterial(),
  };
  let palette: Palette = opts.dark ? PALETTE.night : PALETTE.day;

  const footprint = (x: number, z: number, rx: number, rz: number, k: number) => {
    const c0 = Math.max(0, Math.floor((x - rx + side / 2) / cell));
    const c1 = Math.min(n - 1, Math.ceil((x + rx + side / 2) / cell));
    const r0 = Math.max(0, Math.floor((z - rz + side / 2) / cell));
    const r1 = Math.min(n - 1, Math.ceil((z + rz + side / 2) / cell));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) kind[r * n + c] = k;
  };

  function buildVillage(sizes: VillageSizes) {
    if (villageGroup) {
      scene.remove(villageGroup);
      villageGroup.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.InstancedMesh) o.geometry.dispose();
      });
    }
    for (let i = 0; i < n * n; i++)
      kind[i] = at(t.flow, i) > CREEK ? K.water : kindOf(at(t.cover, i));
    const g = new THREE.Group();
    const r = rng(42);

    // Homes on rings around a common green, the common house at its heart.
    const homes: { x: number; z: number; a: number }[] = [];
    let ring = 0;
    while (homes.length < sizes.households) {
      const radius = 34 + ring * 20;
      const fit = Math.floor((2 * Math.PI * radius) / 17);
      for (let k = 0; k < fit && homes.length < sizes.households; k++) {
        const a = (k / fit) * Math.PI * 2 + ring * 0.37;
        homes.push({ x: center.x + Math.cos(a) * radius, z: center.z + Math.sin(a) * radius, a });
      }
      ring++;
    }
    const outer = 34 + ring * 20;
    const shared = [
      { w: 18, d: 11, h: 6.5, x: 0, z: 0 }, // common house
      { w: 10, d: 7, h: 5, x: -15, z: -16 }, // workshop
      { w: 7, d: 6, h: 4.5, x: 15, z: -15 }, // clinic
      { w: 8, d: 6, h: 4.5, x: -14, z: 15 }, // school
      { w: 12, d: 7, h: 4.5, x: 14, z: 16 }, // stores and root cellar
    ];
    // The village green: a disc of mown ground under the homes.
    for (let i = 0; i < n * n; i++) {
      const dx = wx(i % n) - center.x;
      const dz = wz(Math.floor(i / n)) - center.z;
      if (dx * dx + dz * dz <= (outer + 8) ** 2) kind[i] = K.village;
    }

    const wallGeo = new THREE.BoxGeometry(1, 1, 1);
    wallGeo.translate(0, 0.5, 0);
    const roofShape = new THREE.Shape([
      new THREE.Vector2(-0.56, 0),
      new THREE.Vector2(0.56, 0),
      new THREE.Vector2(0, 0.42),
    ]);
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 1.08, bevelEnabled: false });
    roofGeo.translate(0, 0, -0.54);
    const all = [
      ...homes.map((h) => ({ x: h.x, z: h.z, w: 10, d: 7.5, h: 4.2, a: -h.a + Math.PI / 2 })),
      ...shared.map((s) => ({
        x: center.x + s.x,
        z: center.z + s.z,
        w: s.w,
        d: s.d,
        h: s.h,
        a: 0,
      })),
    ];
    const walls = new THREE.InstancedMesh(wallGeo, mats.walls, all.length);
    const roofs = new THREE.InstancedMesh(roofGeo, mats.roof, all.length);
    const winGeo = new THREE.PlaneGeometry(1.4, 1.2);
    windows = new THREE.InstancedMesh(winGeo, mats.window, all.length * 4);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    let wi = 0;
    all.forEach((bld, i) => {
      const y = Math.min(
        heightAt(bld.x - bld.w / 2, bld.z),
        heightAt(bld.x + bld.w / 2, bld.z),
        heightAt(bld.x, bld.z - bld.d / 2),
        heightAt(bld.x, bld.z + bld.d / 2),
      );
      const top = Math.max(heightAt(bld.x, bld.z), y) + bld.h;
      q.setFromAxisAngle(up, bld.a);
      m.compose(
        new THREE.Vector3(bld.x, y - 1, bld.z),
        q,
        new THREE.Vector3(bld.w, top - y + 1, bld.d),
      );
      walls.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(bld.x, top, bld.z), q, new THREE.Vector3(bld.w, bld.w, bld.d));
      roofs.setMatrixAt(i, m);
      for (const s of [-1, 1])
        for (const off of [-0.25, 0.25]) {
          const local = new THREE.Vector3(off * bld.w, top - 2.2, (s * bld.d) / 2 + s * 0.05);
          local.applyAxisAngle(up, bld.a);
          const qq = q
            .clone()
            .multiply(new THREE.Quaternion().setFromAxisAngle(up, s < 0 ? Math.PI : 0));
          m.compose(
            new THREE.Vector3(bld.x + local.x, local.y, bld.z + local.z),
            qq,
            new THREE.Vector3(1, 1, 1),
          );
          windows?.setMatrixAt(wi++, m);
        }
    });
    // At night each building's windows pool warm light around it.
    const glowPos = new Float32Array(all.length * 3);
    all.forEach((bld, i) => {
      glowPos.set([bld.x, heightAt(bld.x, bld.z) + 3, bld.z], i * 3);
    });
    const glowGeo = new THREE.BufferGeometry();
    glowGeo.setAttribute("position", new THREE.BufferAttribute(glowPos, 3));
    glow = new THREE.Points(glowGeo, glowMat);
    glow.visible = opts.dark;
    g.add(glow);
    walls.castShadow = roofs.castShadow = true;
    walls.receiveShadow = roofs.receiveShadow = true;
    g.add(walls, roofs, windows);

    // Solar rows on the equator side of the village (south in the northern hemisphere, north in
    // the southern), tilted to face the sun, as many panels as the area needs.
    const panels = Math.max(0, Math.round(sizes.panelM2 / PANEL_M2));
    const perRow = Math.min(24, Math.max(8, Math.ceil(Math.sqrt(panels * 2))));
    const rows = Math.ceil(panels / perRow);
    const pw = 1.15;
    const ph = 1.8;
    const startZ = center.z + eq * (outer + 12);
    const panelGeo = new THREE.BoxGeometry(pw, 0.06, ph);
    const solar = new THREE.InstancedMesh(panelGeo, mats.panel, Math.max(1, panels));
    solar.count = panels;
    const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), eq * 0.6);
    for (let p = 0; p < panels; p++) {
      const row = Math.floor(p / perRow);
      const col = p % perRow;
      const x = center.x + (col - perRow / 2) * (pw + 0.15);
      const z = startZ + eq * row * 5.5;
      m.compose(new THREE.Vector3(x, heightAt(x, z) + 1.4, z), tilt, new THREE.Vector3(1, 1, 1));
      solar.setMatrixAt(p, m);
    }
    solar.castShadow = true;
    g.add(solar);
    footprint(
      center.x,
      startZ + (eq * (rows * 5.5)) / 2,
      (perRow * (pw + 0.15)) / 2 + 6,
      (rows * 5.5) / 2 + 6,
      K.solar,
    );

    // Fields: the gentlest cells nearest the village, open ground before woods (a village clears
    // trees only where open land nearby runs out), never water or built land, until the cropland
    // is drawn.
    const want = Math.round((sizes.cropAcres * M2_PER_ACRE) / (cell * cell));
    const cand: { i: number; s: number }[] = [];
    const ci = (center.x + side / 2) / cell;
    const cj = (center.z + side / 2) / cell;
    for (let i = 0; i < n * n; i++) {
      const k = kind[i];
      if (k === K.water || k === K.village || k === K.solar || k === K.built) continue;
      const c = i % n;
      const rr = (i - c) / n;
      const woods = k === K.woods ? 1.6 : 1;
      cand.push({ i, s: Math.hypot(c - ci, rr - cj) * (1 + steep(i) * 40) * woods });
    }
    cand.sort((a, b2) => a.s - b2.s);
    for (let k = 0; k < Math.min(want, cand.length); k++)
      kind[(cand[k] as { i: number }).i] = K.field;

    // Trees where WorldCover has tree cover and shrubs where it has shrubland, as many in each
    // block of cells as its share of them. A smooth-shaded crown reads as canopy from the air; a
    // faceted one reads as a toy.
    const crown = mergeVertices(new THREE.IcosahedronGeometry(1, 0).deleteAttribute("normal"));
    crown.computeVertexNormals();
    crown.translate(0, 0.9, 0);
    // Towns where WorldCover has built-up land: a small house in most blocks built up throughout,
    // a garden tree in some of the rest, so a town reads as homes among gardens, not pavement. A
    // block only partly built, a road or a lone farmyard crossing it, gets neither.
    const step = small ? 3 : 2;
    const tree: number[] = [];
    const bush: number[] = [];
    const town: number[] = [];
    for (let rr = 0; rr < n; rr += step)
      for (let c = 0; c < n; c += step) {
        const woods: number[] = [];
        const scrub: number[] = [];
        const built: number[] = [];
        for (let y = rr; y < Math.min(n, rr + step); y++)
          for (let x = c; x < Math.min(n, c + step); x++) {
            const i = y * n + x;
            if (kind[i] === K.woods) woods.push(i);
            else if (kind[i] === K.shrub) scrub.push(i);
            else if (kind[i] === K.built) built.push(i);
          }
        const pick = (list: number[]) => list[Math.floor(r() * list.length)] ?? 0;
        if (woods.length && r() < (0.88 * woods.length) / (step * step)) tree.push(pick(woods));
        else if (scrub.length && r() < (0.6 * scrub.length) / (step * step)) bush.push(pick(scrub));
        if (built.length >= Math.ceil(0.75 * step * step)) {
          if (r() < 0.55) town.push(pick(built));
          else if (r() < 0.35) tree.push(pick(built));
        }
      }
    treeCount = tree.length;
    trees = new THREE.InstancedMesh(crown, mats.tree, Math.max(1, tree.length + bush.length));
    trees.count = tree.length + bush.length;
    [...tree, ...bush].forEach((i, k) => {
      const c = (i % n) + r() - 0.5;
      const rr = Math.floor(i / n) + r() - 0.5;
      const x = wx(c);
      const z = wz(rr);
      // Shrubs are under 5 m (WorldCover's definition); these crowns are 3 to 4.5 m tall.
      const shrub = k >= tree.length;
      const s = shrub ? 2 + r() * 1.5 : 6 + r() * 4;
      m.compose(
        new THREE.Vector3(x, heightAt(x, z) - (shrub ? 0.4 : 1), z),
        new THREE.Quaternion().setFromAxisAngle(up, r() * 6),
        new THREE.Vector3(s, s * (shrub ? 0.75 : 0.9 + r() * 0.5), s),
      );
      trees?.setMatrixAt(k, m);
    });
    g.add(trees);
    // The town's houses: smaller than the village's, set square to one another as streets set
    // them, each on the ground at its own centre.
    const townWalls = new THREE.InstancedMesh(wallGeo, mats.townWalls, Math.max(1, town.length));
    townRoofs = new THREE.InstancedMesh(roofGeo, mats.townRoof, Math.max(1, town.length));
    townWalls.count = townRoofs.count = town.length;
    town.forEach((i, k) => {
      const x = wx((i % n) + r() - 0.5);
      const z = wz(Math.floor(i / n) + r() - 0.5);
      const w = 7 + r() * 4;
      const d = 6 + r() * 2.5;
      const h = 3 + r() * 0.8;
      const y = heightAt(x, z);
      q.setFromAxisAngle(up, (r() < 0.5 ? 0 : Math.PI / 2) + (r() - 0.5) * 0.12);
      m.compose(new THREE.Vector3(x, y - 1, z), q, new THREE.Vector3(w, h + 1, d));
      townWalls.setMatrixAt(k, m);
      m.compose(new THREE.Vector3(x, y + h, z), q, new THREE.Vector3(w, w * 0.8, d));
      townRoofs?.setMatrixAt(k, m);
    });
    townWalls.castShadow = townRoofs.castShadow = true;
    townWalls.receiveShadow = townRoofs.receiveShadow = true;
    g.add(townWalls, townRoofs);
    villageGroup = g;
    scene.add(g);
    paint();
  }

  /** Colours that follow the theme: sky, light, ground, materials and the woods. */
  function paint() {
    const p = palette;
    const top = new THREE.Color(p.skyTop);
    const hor = new THREE.Color(p.skyHorizon);
    const haze = new THREE.Color(p.fog);
    const sp = skyGeo.getAttribute("position");
    for (let i = 0; i < sp.count; i++) {
      const y = sp.getY(i);
      const k = Math.max(0, Math.min(1, y / (SKY * 0.4)));
      const c = hor.clone().lerp(top, k ** 0.6);
      // The sky meets the land in the haze's own colour, so the ring's far edge melts into it.
      c.lerp(haze, Math.max(0, Math.min(1, 1 - y / (SKY * 0.12))));
      skyColors.set([c.r, c.g, c.b], i * 3);
    }
    skyColorAttr.needsUpdate = true;
    // Haze that thickens with distance: the square clear, the ring's hills fading, its edge gone.
    scene.fog = new THREE.FogExp2(p.fog, 0.00021);
    hemi.color.setHex(p.hemiSky);
    hemi.groundColor.setHex(p.hemiGround);
    hemi.intensity = p.hemi;
    sun.color.setHex(p.sun);
    sun.intensity = p.sunI;
    renderer.toneMappingExposure = p.exposure;
    // By day the equinox sun four hours after noon at the square's own latitude, so it stands to
    // the south in the northern hemisphere and to the north in the southern; by night the full
    // moon four hours before it is highest. Both are low enough to model the ridges.
    const dir = skyDir(t.lat, opts.dark ? -4 : 4);
    sun.position.copy(center).addScaledVector(dir, 1500);
    skirtMat.color.setHex(p.slope);
    stars.visible = p.stars > 0;
    if (glow) glow.visible = p.stars > 0;
    mats.walls.color.setHex(p.walls);
    mats.roof.color.setHex(p.roof);
    mats.window.color.setHex(p.window);
    mats.panel.color.setHex(p.panel);
    mats.frame.color.setHex(p.frame);
    const c = new THREE.Color();
    const tints = [p.fieldA, p.fieldB, p.fieldC];
    /** The colour of open land of kind `k`; woods are left to the caller. */
    const open = (k: number, isSteep: boolean, col: number, row: number) => {
      switch (k) {
        case K.water:
          return p.water;
        case K.shrub:
          return p.shrub;
        case K.crop:
          // Crops in blocks of two tints, so farmland reads as fields, not lawn.
          return (Math.floor(col / 9) + Math.floor(row / 6)) % 2 ? p.crop : p.cropB;
        case K.built:
          return p.built;
        case K.bare:
          return p.bare;
        case K.snow:
          return p.snow;
        case K.wetland:
          return p.wetland;
        case K.moss:
          return p.moss;
        default:
          return isSteep ? p.grassSteep : p.grass;
      }
    };
    for (let i = 0; i < n * n; i++) {
      const col = i % n;
      const row = (i - col) / n;
      const k = kind[i] ?? K.grass;
      if (k === K.village || k === K.solar) c.setHex(p.village);
      else if (k === K.field)
        c.setHex(tints[(Math.floor(col / 3) * 7 + Math.floor(row / 2) * 3) % 3] ?? p.fieldA);
      else if (k === K.woods) c.setHex(steep(i) > 0.06 ? p.slope : p.forestFloor);
      else if (k === K.built) c.setHex(p.yards);
      else c.setHex(open(k, steep(i) > 0.06, col, row));
      colors.set([c.r, c.g, c.b], i * 3);
    }
    colorAttr.needsUpdate = true;
    // The ring: woods as their canopy (no single tree is drawn so far out), the rest as above.
    for (let i = 0; i < rg.n * rg.n; i++) {
      const k = kindOf(at(rg.cover, i));
      const col = i % rg.n;
      const isSteep = 1 - ringNormals.getY(i) > 0.06;
      c.setHex(k === K.woods ? p.canopy : open(k, isSteep, col * 16, ((i - col) / rg.n) * 16));
      ringColors.set([c.r, c.g, c.b], i * 3);
    }
    ringColorAttr.needsUpdate = true;
    if (trees) {
      const r = rng(99);
      for (let k = 0; k < trees.count; k++) {
        const set = k < treeCount ? p.trees : p.shrubs;
        trees.setColorAt(k, c.setHex(set[Math.floor(r() * set.length)] ?? 0));
      }
      if (trees.instanceColor) trees.instanceColor.needsUpdate = true;
    }
    mats.townWalls.color.setHex(p.townWalls);
    if (townRoofs) {
      const r = rng(7);
      for (let k = 0; k < townRoofs.count; k++)
        townRoofs.setColorAt(k, c.setHex(p.townRoofs[Math.floor(r() * p.townRoofs.length)] ?? 0));
      if (townRoofs.instanceColor) townRoofs.instanceColor.needsUpdate = true;
    }
  }

  // Camera: a slow circle round the village; in explore mode the reader can also drag it. Low
  // enough, and looking far enough ahead, that the land around the village shows out to the haze
  // above it. `village` and `horizon` are where each sits in the frame, as a share of its height
  // from the top: the words and their scrim take the left and the lower half of a wide hero, and
  // the bottom of a tall one.
  const pose = () => {
    const portrait = camera.aspect < 1;
    const f =
      opts.mode === "hero"
        ? portrait
          ? { radius: 600, village: 0.32, horizon: 0.05 }
          : { radius: 560, village: 0.55, horizon: 0.1 }
        : { radius: portrait ? 560 : 470, village: 0.6, horizon: 0.12 };
    const rad = Math.PI / 180;
    const pitch = (camera.fov / 2 - f.horizon * camera.fov) * rad; // the view's centre, below level
    const down = pitch + (f.village - 0.5) * camera.fov * rad; // the village, below level
    const height = f.radius * Math.tan(down);
    // The view's centre passes this far above the village.
    return { radius: f.radius, height, lift: height - f.radius * Math.tan(pitch) };
  };
  let angle = 2.3;
  const place = () => {
    const { radius, height, lift } = pose();
    const x = center.x + Math.cos(angle) * radius;
    const z = center.z + Math.sin(angle) * radius;
    camera.position.set(x, Math.max(center.y + height, heightAt(x, z) + 30), z);
    const aim = new THREE.Vector3(center.x, center.y + lift, center.z);
    if (opts.mode === "hero" && camera.aspect > 1.3) {
      // Aim beside the village, so it sits in the open right third of a wide frame (a phone's
      // band above the words is about square and keeps it in the middle).
      const half = aim.distanceTo(camera.position) * Math.tan((camera.fov * Math.PI) / 360);
      const fwd = aim.clone().sub(camera.position).normalize();
      const right = new THREE.Vector3().crossVectors(fwd, camera.up).normalize();
      aim.addScaledVector(right, -half * camera.aspect * 0.4);
    }
    camera.lookAt(aim);
  };
  let controls: OrbitControls | null = null;
  const explore = () => {
    controls = new OrbitControls(camera, canvas);
    controls.target.set(center.x, center.y + pose().lift, center.z);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.minPolarAngle = 0.5;
    controls.maxPolarAngle = 1.45;
    controls.autoRotate = !opts.reducedMotion;
    controls.autoRotateSpeed = 0.35;
    controls.update();
  };

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // A tall phone frame needs a wider view to keep the village in it.
    camera.fov = (opts.mode === "hero" ? 34 : 40) * (w / h < 0.9 ? 1.45 : 1);
    camera.updateProjectionMatrix();
    if (!controls) place();
  };
  const render = () => renderer.render(scene, camera);
  const ro = new ResizeObserver(() => {
    resize();
    render();
  });
  ro.observe(canvas);
  place();
  resize();
  if (opts.mode === "explore") explore();

  let visible = true;
  const io = new IntersectionObserver(([e]) => {
    visible = !!e?.isIntersecting;
    if (visible) loop();
  });
  io.observe(canvas);

  let raf = 0;
  let last = performance.now();
  const animate = !opts.reducedMotion;
  function loop() {
    cancelAnimationFrame(raf);
    if (!visible) return;
    const now = performance.now();
    // The slow orbit needs no more than 30 frames a second; fewer frames spare the battery.
    if (!controls && now - last < 32) {
      raf = requestAnimationFrame(loop);
      return;
    }
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (controls) {
      controls.update();
      // Dragged low, the camera stays above the hill it would otherwise sink into.
      const p = camera.position;
      p.y = Math.max(p.y, heightAt(p.x, p.z) + 30);
    } else if (animate) {
      angle += dt * 0.025;
      place();
    }
    render();
    if (animate || controls) raf = requestAnimationFrame(loop);
  }

  buildVillage(opts.sizes);
  loop();

  return {
    update(sizes) {
      buildVillage(sizes);
      render();
    },
    setDark(dark) {
      opts.dark = dark;
      palette = dark ? PALETTE.night : PALETTE.day;
      paint();
      render();
    },
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      controls?.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points) o.geometry.dispose();
      });
      for (const mat of Object.values(mats)) mat.dispose();
      skirtMat.dispose();
      (ringMesh.material as THREE.Material).dispose();
      glowMat.dispose();
      glowTex.dispose();
      renderer.dispose();
    },
  };
}
