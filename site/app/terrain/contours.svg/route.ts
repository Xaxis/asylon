import { readFileSync } from "node:fs";
import path from "node:path";
import { contours } from "d3-contour";
import { geoPath } from "d3-geo";
import { choice } from "@/lib/choice";
import { ROOT } from "@/lib/repo";
import { ground } from "@/lib/terrain";
import { readSettings } from "@/server/settings";

// Built once and served as a file: contour lines of the real ground the home page's village stands
// on, the chosen primary region's square (scripts/geo-terrain.ts), or the research's choice's where
// the chosen region has none, drawn faintly behind each page's heading. A saved setting regenerates it.
export const dynamic = "force-static";

const STEP_DM = 60; // a line every 6 m of height
const INDEX_EVERY = 5; // every fifth line drawn heavier, as on a topographic map

export async function GET() {
  const dir = path.join(ROOT, "site", "public", "terrain");
  const c = choice(await readSettings());
  const chosen = c.regions[0]?.id;
  const id = chosen && ground(chosen) ? chosen : c.published.primary;
  const meta = JSON.parse(readFileSync(path.join(dir, `${id}.json`), "utf8")) as { n: number };
  const bin = readFileSync(path.join(dir, `${id}.bin`));
  const n = meta.n;
  // Average 2 by 2 cells: smoother lines and a smaller file.
  const m = n / 2;
  const z = new Float64Array(m * m);
  for (let y = 0; y < m; y++)
    for (let x = 0; x < m; x++) {
      let s = 0;
      for (const [dx, dy] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ] as const)
        s += bin.readUInt16LE(((2 * y + dy) * n + 2 * x + dx) * 2);
      z[y * m + x] = s / 4;
    }
  const max = Math.max(...z);
  const levels: number[] = [];
  for (let t = STEP_DM; t < max; t += STEP_DM) levels.push(t);
  const draw = geoPath();
  const round = (d: string) => d.replace(/\d+\.\d+/g, (v) => String(Math.round(+v * 10) / 10));
  const paths = contours()
    .size([m, m])
    .thresholds(levels)(Array.from(z))
    .map((c, i) => {
      const d = round(draw(c) ?? "");
      return d ? `<path d="${d}"${(i + 1) % INDEX_EVERY === 0 ? ' class="i"' : ""}/>` : "";
    })
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${m} ${m}" preserveAspectRatio="xMidYMid slice"><style>path{fill:none;stroke:#000;stroke-width:1;vector-effect:non-scaling-stroke}.i{stroke-width:2}</style>${paths}</svg>`;
  return new Response(svg, {
    headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600" },
  });
}
