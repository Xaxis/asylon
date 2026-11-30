// Every scored region on a turning globe: land as dots (Natural Earth, app/globe/land), each region a
// spike as tall as its overall score, the chosen region and its backups lit and labelled. Colours
// come from the page's CSS tokens, so the globe follows the theme. Browser only.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

export interface GlobeRegion {
  id: string;
  name: string;
  lat: number;
  lon: number;
  overall: number;
  rank: number;
  role: "primary" | "backup" | null;
}
export interface GlobeScene {
  repaint(): void;
  dispose(): void;
}

const R = 1;
const toVec = (lat: number, lon: number, r = R) => {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lon + 180) * Math.PI) / 180;
  return new THREE.Vector3(
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta),
  );
};
const token = (name: string) =>
  new THREE.Color(
    getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#888",
  );

export async function createGlobeScene(
  canvas: HTMLCanvasElement,
  layer: HTMLElement,
  regions: GlobeRegion[],
  opts: { reducedMotion: boolean; onPick: (id: string) => void },
): Promise<GlobeScene> {
  const land = (await fetch("/globe/land").then((r) => r.json())) as number[];
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  const globe = new THREE.Group();
  scene.add(globe);

  const ocean = new THREE.Mesh(
    new THREE.SphereGeometry(R * 0.995, 64, 48),
    new THREE.MeshBasicMaterial(),
  );
  globe.add(ocean);

  // A soft rim of light round the edge: brighter where the surface turns away from the eye.
  const rimMat = new THREE.ShaderMaterial({
    uniforms: { glow: { value: new THREE.Color() } },
    vertexShader:
      "varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }",
    fragmentShader:
      "uniform vec3 glow; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), 3.0); gl_FragColor = vec4(glow, f * 0.55); }",
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
  });
  const rim = new THREE.Mesh(new THREE.SphereGeometry(R * 1.08, 64, 48), rimMat);
  scene.add(rim);

  const dotPos = new Float32Array((land.length / 2) * 3);
  for (let i = 0; i < land.length; i += 2) {
    const v = toVec(land[i] ?? 0, land[i + 1] ?? 0, R * 1.001);
    dotPos.set([v.x, v.y, v.z], (i / 2) * 3);
  }
  const dotGeo = new THREE.BufferGeometry();
  dotGeo.setAttribute("position", new THREE.BufferAttribute(dotPos, 3));
  const dotMat = new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false });
  globe.add(new THREE.Points(dotGeo, dotMat));

  // Spikes: height from the overall score; the chosen three stand out in colour and with a halo.
  const spikeGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 1, 6);
  spikeGeo.translate(0, 0.5, 0);
  const capGeo = new THREE.SphereGeometry(0.011, 10, 8);
  const plainMat = new THREE.MeshBasicMaterial();
  const chosenMat = new THREE.MeshBasicMaterial();
  const backupMat = new THREE.MeshBasicMaterial();
  const up = new THREE.Vector3(0, 1, 0);
  const hits: THREE.Mesh[] = [];
  const hitGeo = new THREE.SphereGeometry(0.035, 8, 6);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const tips: { r: GlobeRegion; tip: THREE.Vector3; label: HTMLElement; width: number }[] = [];
  const halos: THREE.Mesh[] = [];
  for (const r of regions) {
    const base = toVec(r.lat, r.lon);
    const h = 0.02 + 0.011 * Math.max(0, r.overall);
    const mat = r.role === "primary" ? chosenMat : r.role === "backup" ? backupMat : plainMat;
    const q = new THREE.Quaternion().setFromUnitVectors(up, base.clone().normalize());
    const spike = new THREE.Mesh(spikeGeo, mat);
    spike.position.copy(base);
    spike.quaternion.copy(q);
    spike.scale.set(r.role ? 1.8 : 1, h, r.role ? 1.8 : 1);
    const tip = base.clone().multiplyScalar(1 + h);
    const cap = new THREE.Mesh(capGeo, mat);
    cap.position.copy(tip);
    if (r.role) cap.scale.setScalar(1.6);
    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.position.copy(tip);
    hit.userData = { id: r.id };
    hits.push(hit);
    globe.add(spike, cap, hit);
    if (r.role) {
      const halo = new THREE.Mesh(
        new THREE.RingGeometry(0.022, 0.03, 40),
        new THREE.MeshBasicMaterial({
          transparent: true,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      halo.position.copy(base.clone().multiplyScalar(1.002));
      halo.lookAt(base.clone().multiplyScalar(2));
      halo.userData = { mat: halo.material, role: r.role };
      halos.push(halo);
      globe.add(halo);
      const label = document.createElement("span");
      label.className = `globe-label ${r.role}`;
      label.textContent = `${r.role === "primary" ? "Chosen" : "Backup"} · ${r.name}`;
      layer.appendChild(label);
      tips.push({ r, tip, label, width: 0 });
    }
  }
  const tooltip = document.createElement("span");
  tooltip.className = "globe-tip";
  tooltip.hidden = true;
  layer.appendChild(tooltip);

  function repaint() {
    const accent = token("--accent");
    const ink = token("--ink-3");
    ocean.material.color.copy(token("--bg-sunk"));
    dotMat.color.copy(accent).lerp(token("--ink-2"), 0.25);
    rimMat.uniforms.glow?.value.copy(accent);
    plainMat.color.copy(ink);
    chosenMat.color.copy(token("--btc"));
    backupMat.color.copy(token("--water"));
    for (const h of halos) {
      const m = h.material as THREE.MeshBasicMaterial;
      m.color.copy(h.userData.role === "primary" ? token("--btc") : token("--water"));
    }
    render();
  }

  // Start facing the chosen region, a little from the south and west.
  const primary = regions.find((r) => r.role === "primary") ?? regions[0];
  const start = toVec((primary?.lat ?? 30) - 16, (primary?.lon ?? 0) + 22).normalize();
  camera.position.copy(start.multiplyScalar(4.7));
  camera.lookAt(0, 0, 0);
  const controls = new OrbitControls(camera, canvas);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = !opts.reducedMotion;
  controls.rotateSpeed = 0.5;
  controls.autoRotate = !opts.reducedMotion;
  controls.autoRotateSpeed = 0.45;

  const render = () => {
    renderer.render(scene, camera);
    // Labels follow their spikes and hide on the far side.
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const eye = camera.position.clone().normalize();
    for (const t of tips) {
      const facing = t.tip.clone().normalize().dot(eye);
      const p = t.tip.clone().project(camera);
      const x = ((p.x + 1) / 2) * w;
      const y = ((1 - p.y) / 2) * h;
      // Beside its spike, on the side with more room, and never past the edge of the globe's box.
      t.width ||= t.label.offsetWidth;
      const side = x > w * 0.58 ? x - t.width - 10 : x + 10;
      const left = Math.max(4, Math.min(w - t.width - 4, side));
      t.label.style.transform = `translate(${left}px, ${y - 32}px)`;
      t.label.style.opacity = facing > 0.15 ? "1" : "0";
    }
  };

  const resize = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    render();
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  // Hover names a region; a click opens its page.
  const ray = new THREE.Raycaster();
  const ptr = new THREE.Vector2();
  let hover: GlobeRegion | null = null;
  const pick = (e: PointerEvent) => {
    const b = canvas.getBoundingClientRect();
    ptr.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(hits, false)[0];
    hover = hit ? (regions.find((r) => r.id === hit.object.userData.id) ?? null) : null;
    canvas.style.cursor = hover ? "pointer" : "grab";
    tooltip.hidden = !hover;
    if (hover) {
      tooltip.textContent = `${hover.rank}. ${hover.name} · ${hover.overall.toFixed(1)}`;
      tooltip.style.transform = `translate(${e.clientX - b.left + 12}px, ${e.clientY - b.top + 12}px)`;
    }
  };
  let down = { x: 0, y: 0 };
  const onDown = (e: PointerEvent) => {
    down = { x: e.clientX, y: e.clientY };
  };
  const onUp = (e: PointerEvent) => {
    if (hover && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) opts.onPick(hover.id);
  };
  canvas.addEventListener("pointermove", pick);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);

  // About 30 frames a second while on screen; with reduced motion, a still globe drawn only when
  // the reader turns it.
  let visible = true;
  let raf = 0;
  let t0 = performance.now();
  let last = 0;
  if (opts.reducedMotion) controls.addEventListener("change", render);
  const loop = () => {
    cancelAnimationFrame(raf);
    if (!visible || opts.reducedMotion) return;
    raf = requestAnimationFrame(loop);
    const now = performance.now();
    if (now - last < 32) return;
    last = now;
    const pulse = 0.5 + 0.5 * Math.sin((now - t0) / 600);
    for (const h of halos) {
      h.scale.setScalar(1 + pulse * 0.6);
      (h.material as THREE.MeshBasicMaterial).opacity = 0.75 - pulse * 0.5;
    }
    controls.update();
    render();
  };
  const io = new IntersectionObserver(([e]) => {
    visible = !!e?.isIntersecting;
    if (visible) {
      t0 = performance.now();
      loop();
    }
  });
  io.observe(canvas);
  repaint();
  loop();

  return {
    repaint,
    dispose() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      controls.removeEventListener("change", render);
      controls.dispose();
      canvas.removeEventListener("pointermove", pick);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      for (const t of tips) t.label.remove();
      tooltip.remove();
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
          o.geometry.dispose();
          const m = o.material as THREE.Material | THREE.Material[];
          for (const x of Array.isArray(m) ? m : [m]) x.dispose();
        }
      });
      renderer.dispose();
    },
  };
}
