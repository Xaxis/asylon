// How the village's systems feed each other: where each flow comes from, what it feeds, and what
// the village gets. Drawn as a diagram from 720 px; below that the same flows read top to bottom.

// Sources run in the order of the systems they feed, so their links cross twice, gently.
const SOURCES = [
  { id: "fields", label: "Fields and pasture", tone: "lichen", to: ["food"] },
  { id: "rain", label: "Rain and groundwater", tone: "water", to: ["food", "water"] },
  { id: "sun", label: "Sun", tone: "btc", to: ["food", "power"] },
  { id: "stream", label: "A stream, if the land has one", tone: "water", to: ["water", "power"] },
  { id: "woodlot", label: "Woodlot", tone: "earth", to: ["heat"] },
] as const;
// Power sits between the two systems it drives, so its arrows are short and cross nothing.
const SYSTEMS = [
  { id: "food", label: "Food", sub: "gardens, fields, stores" },
  { id: "water", label: "Water", sub: "well, storage, treatment" },
  { id: "power", label: "Power", sub: "solar, batteries, hydro" },
  { id: "heat", label: "Heat", sub: "wood and heat pumps" },
] as const;
const POWERS = [
  { to: "water", label: "pumps it" },
  { to: "heat", label: "runs the heat pumps" },
] as const;
const VILLAGE = [
  "Homes and the common house",
  "A health post",
  "Workshop and school",
  "Radio, satellite, library",
];
const SYSTEM_LABEL: Record<string, string> = Object.fromEntries(
  SYSTEMS.map((s) => [s.id, s.label.toLowerCase()]),
);

const W = 960;
const ROW = 64;
const H = 40 + SOURCES.length * ROW;
const COL = { src: 20, sys: 390, out: 720 };
const BOX = { src: 250, sys: 220, out: 220, srcH: 36, sysH: 48 };
const srcY = (i: number) => 30 + i * ROW;
const sysY = (j: number) => 22 + (j * (SOURCES.length * ROW - 44)) / (SYSTEMS.length - 1);
const sysMid = (j: number) => sysY(j) + BOX.sysH / 2;

export function SystemDiagram() {
  const sysIndex = new Map<string, number>(SYSTEMS.map((s, i) => [s.id, i]));
  // Links into one box arrive spread down its edge, so their heads never stack.
  const into = new Map<string, string[]>(
    SYSTEMS.map((t) => [
      t.id,
      SOURCES.filter((s) => (s.to as readonly string[]).includes(t.id)).map((s) => s.id),
    ]),
  );
  const outTop = 22;
  const outH = SOURCES.length * ROW - 4;
  const p = sysIndex.get("power") ?? 1;
  return (
    <figure className="plate flow">
      <div className="flow-wide">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-labelledby="flow-title flow-desc"
          className="flow-svg"
        >
          <title id="flow-title">How the village&apos;s systems feed each other</title>
          <desc id="flow-desc">
            Fields and pasture feed food. Rain and groundwater feed food and water. Sun feeds food
            and power. A stream, where the land has one, feeds water and power. The woodlot feeds
            heat. Power pumps the water and runs the heat pumps. Water, power, heat and food all
            supply the village: homes, the common house, the health post, the workshop, the school,
            radio and the library.
          </desc>
          <defs>
            <marker
              id="flow-arrow"
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="7"
              markerHeight="7"
              orient="auto"
            >
              <path d="M0 0 L8 4 L0 8 z" className="flow-head" />
            </marker>
            <marker
              id="flow-arrow-power"
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="7"
              markerHeight="7"
              orient="auto"
            >
              <path d="M0 0 L8 4 L0 8 z" className="flow-head power" />
            </marker>
          </defs>
          {SOURCES.flatMap((s, i) =>
            s.to.map((t) => {
              const j = sysIndex.get(t) ?? 0;
              const x1 = COL.src + BOX.src;
              const y1 = srcY(i) + BOX.srcH / 2;
              const x2 = COL.sys - 4;
              const peers = into.get(t) ?? [];
              const y2 = sysMid(j) + (peers.indexOf(s.id) - (peers.length - 1) / 2) * 11;
              const mx = (x1 + x2) / 2;
              return (
                <path
                  key={`${s.id}-${t}`}
                  d={`M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}`}
                  className={`flow-link ${s.tone}`}
                  markerEnd="url(#flow-arrow)"
                />
              );
            }),
          )}
          {/* Power drives the systems either side of it: short arrows inside the column. */}
          {POWERS.map((pw) => {
            const j = sysIndex.get(pw.to) ?? 0;
            const up = j < p;
            const x = COL.sys + 36;
            const y1 = up ? sysY(p) : sysY(p) + BOX.sysH;
            const y2 = up ? sysY(j) + BOX.sysH + 3 : sysY(j) - 3;
            return (
              <g key={pw.to}>
                <path
                  d={`M${x} ${y1} L${x} ${y2}`}
                  className="flow-link power"
                  markerEnd="url(#flow-arrow-power)"
                />
                <text x={x + 12} y={(y1 + y2) / 2 + 4} className="flow-note">
                  {pw.label}
                </text>
              </g>
            );
          })}
          {/* Every system supplies the village: straight across. */}
          {SYSTEMS.map((s, j) => (
            <path
              key={`out-${s.id}`}
              d={`M${COL.sys + BOX.sys} ${sysMid(j)} L${COL.out - 4} ${sysMid(j)}`}
              className="flow-link out"
              markerEnd="url(#flow-arrow)"
            />
          ))}
          {SOURCES.map((s, i) => (
            <g key={s.id} transform={`translate(${COL.src} ${srcY(i)})`}>
              <rect
                width={BOX.src}
                height={BOX.srcH}
                rx={8}
                className={`flow-node src ${s.tone}`}
              />
              <text x={14} y={23} className="flow-label">
                {s.label}
              </text>
            </g>
          ))}
          {SYSTEMS.map((s, j) => (
            <g key={s.id} transform={`translate(${COL.sys} ${sysY(j)})`}>
              <rect width={BOX.sys} height={BOX.sysH} rx={8} className="flow-node sys" />
              <text x={14} y={21} className="flow-label strong">
                {s.label}
              </text>
              <text x={14} y={38} className="flow-sub">
                {s.sub}
              </text>
            </g>
          ))}
          <g transform={`translate(${COL.out} ${outTop})`}>
            <rect width={BOX.out} height={outH} rx={10} className="flow-node out" />
            <text x={18} y={36} className="flow-label strong">
              The village
            </text>
            {VILLAGE.map((line, k) => (
              <text key={line} x={18} y={82 + k * 40} className="flow-sub">
                {line}
              </text>
            ))}
          </g>
        </svg>
      </div>
      {/* The same flows, top to bottom, for a narrow screen. */}
      <ol className="flow-tall">
        <li>
          <p className="label">From the land and the sky</p>
          <ul className="flow-tall-sources">
            {SOURCES.map((s) => (
              <li key={s.id}>
                <span className={`flow-dot ${s.tone}`} aria-hidden="true" />
                <span>
                  {s.label}{" "}
                  <span className="muted">
                    feeds {s.to.map((t) => SYSTEM_LABEL[t]).join(" and ")}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </li>
        <li>
          <p className="label">The systems</p>
          <ul className="flow-tall-systems">
            {SYSTEMS.map((s) => (
              <li key={s.id}>
                <strong>{s.label}</strong> <span className="muted">{s.sub}</span>
                {s.id === "power" ? (
                  <span className="flow-tall-power">
                    It pumps the water and runs the heat pumps.
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </li>
        <li>
          <p className="label">The village</p>
          <ul className="flow-tall-village">
            {VILLAGE.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </li>
      </ol>
      <figcaption>
        Everything starts from the land and the sky. Power is the system the others lean on most: it
        pumps the water and runs the heat pumps, so it is built first and built with spare.
      </figcaption>
    </figure>
  );
}
