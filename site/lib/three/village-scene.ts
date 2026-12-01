// The village in 3D on real ground: a 2.4 km square of a candidate region's terrain (scripts/
// geo-terrain.ts: USGS 3DEP in the United States, Copernicus GLO-30 elsewhere), with homes, shared
// buildings, solar rows and fields drawn to the sizes the capacity model computes. Browser only;
// loaded after the page renders.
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
  bench: { x: number; y: number; cells: number };
}

const M2_PER_ACRE = 4046.8564224;
const PANEL_M2 = 1.998; // the 450 W module of data/inputs/parcel.json, 1762 x 1134 mm
const CREEK = 214;
const MEADOW = 170;

const terrainLoads = new Map<string, Promise<Terrain>>();
function loadTerrain(id: string): Promise<Terrain> {
  const known = terrainLoads.get(id);
  if (known) return known;
  const load = (async () => {
    const ok = (r: Response) => {
      if (!r.ok) throw new Error(`terrain ${id}: ${r.status}`);
      return r;
    };
    const [meta, bin] = await Promise.all([
      fetch(`/terrain/${id}.json`).then((r) => ok(r).json()),
      fetch(`/terrain/${id}.bin`).then((r) => ok(r).arrayBuffer()),
    ]);
    const n = meta.n as number;
    const dv = new DataView(bin);
    const h = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) h[i] = dv.getUint16(i * 2, true) / 10;
    return {
      n,
      cell: meta.cell_m,
      h,
      flow: new Uint8Array(bin, n * n * 2, n * n),
      bench: meta.bench,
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
    meadow: 0x8f9c58,
    slope: 0x56633a,
    water: 0x4f7f9a,
    fieldA: 0xb9a35a,
    fieldB: 0x7f9449,
    fieldC: 0xa1b064,
    village: 0x9fae62,
    walls: 0xe9e1cf,
    roof: 0x4a4f52,
    window: 0x2b3438,
    panel: 0x1d2a44,
    frame: 0xb9bcbf,
    trees: [0x3d5a2a, 0x4a6a2e, 0x587534, 0x4f6630, 0x5d7a34, 0x44602c, 0x6f7a34, 0x8a6f2e],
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
    meadow: 0x5b6b50,
    slope: 0x2f3f33,
    water: 0x5d86ad,
    fieldA: 0x6d6a4c,
    fieldB: 0x4f6046,
    fieldC: 0x5e6c4b,
    village: 0x5a684e,
    walls: 0xd6cdb6,
    roof: 0x3b434b,
    window: 0xffc777,
    panel: 0x1d2a4a,
    frame: 0x6d7076,
    trees: [0x2b4334, 0x314b39, 0x38553f, 0x2e4636, 0x3d5642],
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
  const camera = new THREE.PerspectiveCamera(opts.mode === "hero" ? 34 : 40, 1, 5, 12000);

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

  // Sky dome: a gradient sphere, drawn behind everything and outside the fog.
  const skyGeo = new THREE.SphereGeometry(9000, 32, 16);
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
      pts.push(
        8000 * Math.sin(v) * Math.cos(u),
        8000 * Math.cos(v),
        8000 * Math.sin(v) * Math.sin(u),
      );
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

  // What each cell is: 0 woods, 1 meadow, 2 water, 3 village, 4 field, 5 solar.
  const kind = new Uint8Array(n * n);
  let villageGroup: THREE.Group | null = null;
  let trees: THREE.InstancedMesh | null = null;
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
    for (let i = 0; i < n * n; i++) {
      const f = at(t.flow, i);
      kind[i] = f > CREEK ? 2 : f > MEADOW && steep(i) < 0.02 ? 1 : 0;
    }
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
      if (dx * dx + dz * dz <= (outer + 8) ** 2) kind[i] = 3;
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

    // Solar rows to the south (+z), tilted to face the sun, as many panels as the area needs.
    const panels = Math.max(0, Math.round(sizes.panelM2 / PANEL_M2));
    const perRow = Math.min(24, Math.max(8, Math.ceil(Math.sqrt(panels * 2))));
    const rows = Math.ceil(panels / perRow);
    const pw = 1.15;
    const ph = 1.8;
    const startZ = center.z + outer + 12;
    const panelGeo = new THREE.BoxGeometry(pw, 0.06, ph);
    const solar = new THREE.InstancedMesh(panelGeo, mats.panel, Math.max(1, panels));
    solar.count = panels;
    const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.6);
    for (let p = 0; p < panels; p++) {
      const row = Math.floor(p / perRow);
      const col = p % perRow;
      const x = center.x + (col - perRow / 2) * (pw + 0.15);
      const z = startZ + row * 5.5;
      m.compose(new THREE.Vector3(x, heightAt(x, z) + 1.4, z), tilt, new THREE.Vector3(1, 1, 1));
      solar.setMatrixAt(p, m);
    }
    solar.castShadow = true;
    g.add(solar);
    footprint(
      center.x,
      startZ + (rows * 5.5) / 2,
      (perRow * (pw + 0.15)) / 2 + 6,
      (rows * 5.5) / 2 + 6,
      5,
    );

    // Fields: the gentlest open cells nearest the village, until the cropland is drawn.
    const want = Math.round((sizes.cropAcres * M2_PER_ACRE) / (cell * cell));
    const cand: { i: number; s: number }[] = [];
    const ci = (center.x + side / 2) / cell;
    const cj = (center.z + side / 2) / cell;
    for (let i = 0; i < n * n; i++) {
      if (kind[i] === 2 || kind[i] === 3 || kind[i] === 5) continue;
      const c = i % n;
      const rr = (i - c) / n;
      cand.push({ i, s: Math.hypot(c - ci, rr - cj) * (1 + steep(i) * 40) });
    }
    cand.sort((a, b2) => a.s - b2.s);
    for (let k = 0; k < Math.min(want, cand.length); k++) kind[(cand[k] as { i: number }).i] = 4;

    // Woods everywhere else: oak and hickory crowns on the slopes and ridges.
    // A smooth-shaded crown reads as canopy from the air; a faceted one reads as a toy.
    const crown = mergeVertices(new THREE.IcosahedronGeometry(1, 0).deleteAttribute("normal"));
    crown.computeVertexNormals();
    crown.translate(0, 0.9, 0);
    const step = small ? 3 : 2;
    const spots: number[] = [];
    for (let rr = 0; rr < n; rr += step)
      for (let c = 0; c < n; c += step)
        if (kind[rr * n + c] === 0 && r() < 0.88) spots.push(rr * n + c);
    trees = new THREE.InstancedMesh(crown, mats.tree, spots.length);
    const col = new THREE.Color();
    spots.forEach((i, k) => {
      const c = (i % n) + (r() - 0.5) * step;
      const rr = Math.floor(i / n) + (r() - 0.5) * step;
      const x = wx(c);
      const z = wz(rr);
      const s = 6 + r() * 4;
      m.compose(
        new THREE.Vector3(x, heightAt(x, z) - 1, z),
        new THREE.Quaternion().setFromAxisAngle(up, r() * 6),
        new THREE.Vector3(s, s * (0.9 + r() * 0.5), s),
      );
      trees?.setMatrixAt(k, m);
      trees?.setColorAt(k, col.setHex(palette.trees[Math.floor(r() * palette.trees.length)] ?? 0));
    });
    g.add(trees);
    villageGroup = g;
    scene.add(g);
    paint();
  }

  /** Colours that follow the theme: sky, light, ground, materials and the woods. */
  function paint() {
    const p = palette;
    const top = new THREE.Color(p.skyTop);
    const hor = new THREE.Color(p.skyHorizon);
    const sp = skyGeo.getAttribute("position");
    for (let i = 0; i < sp.count; i++) {
      const k = Math.max(0, Math.min(1, sp.getY(i) / 3500));
      const c = hor.clone().lerp(top, k ** 0.6);
      skyColors.set([c.r, c.g, c.b], i * 3);
    }
    skyColorAttr.needsUpdate = true;
    scene.fog = new THREE.Fog(p.fog, 1400, 6000);
    hemi.color.setHex(p.hemiSky);
    hemi.groundColor.setHex(p.hemiGround);
    hemi.intensity = p.hemi;
    sun.color.setHex(p.sun);
    sun.intensity = p.sunI;
    renderer.toneMappingExposure = p.exposure;
    // The moon sits lower than noon so the ridges keep their shading at night.
    const dir = opts.dark
      ? new THREE.Vector3(0.45, 0.55, -0.4)
      : new THREE.Vector3(-0.55, 0.42, 0.72);
    sun.position.copy(center).addScaledVector(dir.normalize(), 1500);
    stars.visible = p.stars > 0;
    if (glow) glow.visible = p.stars > 0;
    mats.walls.color.setHex(p.walls);
    mats.roof.color.setHex(p.roof);
    mats.window.color.setHex(p.window);
    mats.panel.color.setHex(p.panel);
    mats.frame.color.setHex(p.frame);
    const c = new THREE.Color();
    const tints = [p.fieldA, p.fieldB, p.fieldC];
    for (let i = 0; i < n * n; i++) {
      const col = i % n;
      const row = (i - col) / n;
      switch (kind[i]) {
        case 2:
          c.setHex(p.water);
          break;
        case 1:
          c.setHex(p.meadow);
          break;
        case 3:
        case 5:
          c.setHex(p.village);
          break;
        case 4:
          c.setHex(tints[(Math.floor(col / 3) * 7 + Math.floor(row / 2) * 3) % 3] ?? p.fieldA);
          break;
        default:
          c.setHex(steep(i) > 0.06 ? p.slope : p.forestFloor);
      }
      colors.set([c.r, c.g, c.b], i * 3);
    }
    colorAttr.needsUpdate = true;
    if (trees) {
      const r = rng(99);
      for (let k = 0; k < trees.count; k++)
        trees.setColorAt(k, c.setHex(p.trees[Math.floor(r() * p.trees.length)] ?? 0));
      if (trees.instanceColor) trees.instanceColor.needsUpdate = true;
    }
  }

  // Camera: a slow circle round the village; in explore mode the reader can also drag it.
  const orbit = {
    radius: opts.mode === "hero" ? 440 : 430,
    height: 270,
  };
  let angle = 2.3;
  const place = () => {
    const portrait = camera.aspect < 1;
    const radius = orbit.radius * (portrait ? 1.3 : 1);
    // A tall phone frame looks down more steeply, so its lower edge falls on ground well away
    // from the camera and no near tree fills it.
    camera.position.set(
      center.x + Math.cos(angle) * radius,
      center.y + orbit.height * (portrait && opts.mode === "hero" ? 1.45 : 1),
      center.z + Math.sin(angle) * radius,
    );
    const aim = new THREE.Vector3(center.x, center.y + 10, center.z);
    if (opts.mode === "hero") {
      // The words take the left of a wide frame and the bottom of a tall one, so aim beside the
      // village: it then sits in the open right third, or the upper third on a phone.
      const half = aim.distanceTo(camera.position) * Math.tan((camera.fov * Math.PI) / 360);
      if (!portrait) {
        const fwd = aim.clone().sub(camera.position).normalize();
        const right = new THREE.Vector3().crossVectors(fwd, camera.up).normalize();
        aim.addScaledVector(right, -half * camera.aspect * 0.4);
      }
    }
    camera.lookAt(aim);
  };
  place();
  let controls: OrbitControls | null = null;
  if (opts.mode === "explore") {
    controls = new OrbitControls(camera, canvas);
    controls.target.set(center.x, center.y + 10, center.z);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.minPolarAngle = 0.5;
    controls.maxPolarAngle = 1.32;
    controls.autoRotate = !opts.reducedMotion;
    controls.autoRotateSpeed = 0.35;
    controls.update();
  }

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
  resize();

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
    if (controls) controls.update();
    else if (animate) {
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
      glowMat.dispose();
      glowTex.dispose();
      renderer.dispose();
    },
  };
}
