/**
 * "Places the founder is considering": the proposals the founder featured, on /location. The page
 * is prerendered; this reads the database when it is built and again whenever a decision changes
 * what the public sees (server/proposals.ts revalidates /location), so the page stays static and
 * needs no script. If the database cannot be read, the section is left out.
 *
 * A featured place is not a scored region: it shows the founder's reason, its point to one decimal
 * place and only the criteria its point gives by the published rules, never an overall score or a
 * rank.
 */
import Link from "next/link";
import { PointMap } from "@/components/PointMap";
import { siteData } from "@/lib/location";
import { pointReport } from "@/lib/point";
import { countryName, STATUS_LABEL } from "@/lib/proposals";
import { type PublicPlace, publicPlaces } from "@/server/proposals";

async function read(): Promise<PublicPlace[]> {
  try {
    return await publicPlaces();
  } catch (e) {
    console.error(
      "ProposedPlaces: the database could not be read:",
      e instanceof Error ? e.message : e,
    );
    return [];
  }
}

const day = new Intl.DateTimeFormat("en", { dateStyle: "long", timeZone: "UTC" });

/** The published point in words: "about 34.0°S, 54.9°W". */
const where = (p: { lat: number; lon: number }) =>
  `about ${Math.abs(p.lat).toFixed(1)}°${p.lat < 0 ? "S" : "N"}, ${Math.abs(p.lon).toFixed(1)}°${p.lon < 0 ? "W" : "E"}`;

function Place({ p, total }: { p: PublicPlace; total: number }) {
  const report = pointReport(p);
  return (
    <article className="card stack" data-place={p.id} aria-labelledby={`place-${p.id}`}>
      <div>
        <h3 id={`place-${p.id}`} style={{ margin: 0 }}>
          {p.name}
        </h3>
        <p className="muted" style={{ margin: "0.2rem 0 0", fontSize: "0.9rem" }}>
          {`${countryName(p.country) ?? p.country} · ${where(p)} · `}
          <span className="tag quiet">{STATUS_LABEL[p.status]}</span>
        </p>
      </div>
      {p.status === "scored" && p.region_id ? (
        <p style={{ margin: 0 }}>
          Researched and scored like every other region:{" "}
          <Link href={`/location/${p.region_id}`}>see its page</Link>.
        </p>
      ) : (
        <>
          <p style={{ margin: 0 }}>
            <span className="muted">Why the founder is looking: </span>
            {p.reason}
          </p>
          <PointMap id={p.id} lat={p.lat} lon={p.lon} name={p.name} />
          <div>
            <p style={{ margin: 0, fontSize: "0.9rem" }}>
              What its point alone gives, {report.computed.length} of {total} criteria, by the
              published rules (0 to 10):
            </p>
            <ul style={{ margin: "0.35rem 0 0", fontSize: "0.9rem" }}>
              {report.computed.map((c) => (
                <li key={c.id}>
                  {c.label}: {c.score.toFixed(1)}
                  {c.nearest_target
                    ? ` (${c.nearest_target.km.toLocaleString("en-US")} km from the nearest listed target)`
                    : ""}
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
      {p.featured_at ? (
        <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>
          Featured {day.format(new Date(p.featured_at))}.
        </p>
      ) : null}
    </article>
  );
}

export async function ProposedPlaces() {
  const places = await read();
  if (!places.length) return null;
  const total = siteData().criteria.length;
  return (
    <section className="section" aria-labelledby="considering">
      <div className="wrap stack" style={{ "--stack": "1.25rem" } as React.CSSProperties}>
        <div className="prose">
          <h2 id="considering">Places the founder is considering</h2>
          <p>
            Members propose places; the founder features the ones worth a closer look. These are not
            ranked and have no overall score: a place is scored only once its research is written
            down with sources, like every region above. Until then each shows only what its point
            gives by the published rules, and its point to about 11 km.
          </p>
        </div>
        <div className="grid grid-2">
          {places.map((p) => (
            <Place key={p.id} p={p} total={total} />
          ))}
        </div>
      </div>
    </section>
  );
}
