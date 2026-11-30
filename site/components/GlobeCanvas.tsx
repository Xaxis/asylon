"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { GlobeRegion, GlobeScene } from "@/lib/three/globe-scene";

/**
 * The scored regions on a 3D globe that turns by itself and by drag. Hover names a region and a
 * click opens it. The ranking itself, keyboard and screen reader friendly, is the explorer below.
 */
export function GlobeCanvas({ regions, label }: { regions: GlobeRegion[]; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const c = canvas.current;
    const l = layer.current;
    if (!c || !l) return;
    let gone = false;
    let scene: GlobeScene | null = null;
    const repaint = () => scene?.repaint();
    const watch = new MutationObserver(repaint);
    const dark = matchMedia("(prefers-color-scheme: dark)");
    import("@/lib/three/globe-scene")
      .then(({ createGlobeScene }) =>
        createGlobeScene(c, l, regions, {
          reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
          onPick: (id) => router.push(`/location/${id}`),
        }),
      )
      .then((s) => {
        if (gone) return s.dispose();
        scene = s;
        setReady(true);
        watch.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["data-theme"],
        });
        dark.addEventListener("change", repaint);
      })
      .catch(() => {
        // No WebGL: the explorer and the flat map below carry the same information.
      });
    return () => {
      gone = true;
      watch.disconnect();
      dark.removeEventListener("change", repaint);
      scene?.dispose();
    };
  }, [regions, router]);

  return (
    <div className={`globe${ready ? " ready" : ""}`}>
      <canvas ref={canvas} role="img" aria-label={label} />
      <div ref={layer} className="globe-layer" aria-hidden="true" />
    </div>
  );
}
