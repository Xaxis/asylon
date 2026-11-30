"use client";

import { useEffect, useRef, useState } from "react";
import type { VillageScene } from "@/lib/three/village-scene";

/** Dark when the reader chose dark, or chose nothing and their system is dark. */
function isDark() {
  const set = document.documentElement.dataset.theme;
  return set ? set === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
}

/**
 * The 3D village on real Ozark ground. three.js loads only here, after the page has rendered;
 * without WebGL the canvas stays empty and the page's own backdrop shows.
 */
export function VillageCanvas({
  households,
  panelM2,
  cropAcres,
  mode,
  label,
  className,
}: {
  households: number;
  panelM2: number;
  cropAcres: number;
  mode: "hero" | "explore";
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scene = useRef<VillageScene | null>(null);
  const sizes = useRef({ households, panelM2, cropAcres });
  sizes.current = { households, panelM2, cropAcres };
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    let gone = false;
    const dark = matchMedia("(prefers-color-scheme: dark)");
    const onTheme = () => scene.current?.setDark(isDark());
    const watch = new MutationObserver(onTheme);
    import("@/lib/three/village-scene")
      .then(({ createVillageScene }) =>
        createVillageScene(canvas, {
          mode,
          sizes: sizes.current,
          dark: isDark(),
          reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
        }),
      )
      .then((s) => {
        if (gone) return s.dispose();
        scene.current = s;
        setReady(true);
        watch.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ["data-theme"],
        });
        dark.addEventListener("change", onTheme);
      })
      .catch(() => {
        // No WebGL, or the terrain did not load: the backdrop behind the canvas stays.
      });
    return () => {
      gone = true;
      watch.disconnect();
      dark.removeEventListener("change", onTheme);
      scene.current?.dispose();
      scene.current = null;
    };
  }, [mode]);

  useEffect(() => {
    scene.current?.update({ households, panelM2, cropAcres });
  }, [households, panelM2, cropAcres]);

  return (
    <canvas
      ref={ref}
      className={`village-canvas${ready ? " ready" : ""}${className ? ` ${className}` : ""}`}
      role="img"
      aria-label={label}
    />
  );
}
