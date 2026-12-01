// Writes the places the founder featured or handed to research (asylon.proposals) to
// data/proposals.json, so research can start from them in the repository like any other region.
// Only what the public site already shows goes in: name, the point to one decimal place (about
// 11 km), country, the proposer's case and leads, the founder's reason. Never who proposed it.
//
//   DATABASE_URL=... node scripts/pull-proposals.ts      (or node --env-file=.env ...)
//
// Text is written as the member and the founder wrote it, except that a long dash is turned into a
// comma, which the repository's text rules call for.
import { createRequire } from "node:module";
import { join } from "node:path";
import { SUPABASE_ROOT_CA } from "../site/server/supabase-ca.ts";
import { DATA, ROOT, writeJson } from "./lib/repo.ts";

// pg is the site's dependency, not the model's (which type-checks scripts/), so only the few calls
// made here are typed.
interface PgClient {
  connect(): Promise<void>;
  query<R>(sql: string, params?: unknown[]): Promise<{ rows: R[] }>;
  end(): Promise<void>;
}
const pg = createRequire(join(ROOT, "site/package.json"))("pg") as {
  Client: new (config: {
    connectionString: string;
    ssl: false | { ca: string; rejectUnauthorized: boolean };
  }) => PgClient;
};

const url = process.env.DATABASE_URL;
if (!url)
  throw new Error("DATABASE_URL must be set (node --env-file=.env scripts/pull-proposals.ts).");

interface Row {
  id: string;
  name: string;
  lat: number;
  lon: number;
  country: string;
  status: "featured" | "researching";
  why: string;
  public_reason: string;
  featured_at: Date | null;
  sources: { url: string; says: string }[];
}

// The en and em dash, by code point: the text rules keep the characters themselves out of the repository.
const LONG_DASH = /\s*[\u2013\u2014]\s*/g;
const tidy = (s: string) => s.replace(LONG_DASH, ", ").trim();
const tenth = (x: number) => Math.round(x * 10) / 10;

const db = new pg.Client({
  connectionString: url,
  ssl: /@(localhost|127\.0\.0\.1)[:/]/.test(url)
    ? false
    : { ca: SUPABASE_ROOT_CA, rejectUnauthorized: true },
});
await db.connect();
try {
  const { rows } = await db.query<Row>(
    `select id, name, lat, lon, country, status, why, public_reason, featured_at, sources
       from asylon.proposals where status in ('featured', 'researching')
      order by featured_at asc nulls last, id asc`,
  );
  const proposals = rows.map((r) => ({
    id: r.id,
    name: tidy(r.name),
    lat: tenth(r.lat),
    lon: tenth(r.lon),
    country: r.country,
    status: r.status,
    featured: r.featured_at ? r.featured_at.toISOString().slice(0, 10) : null,
    reason: tidy(r.public_reason),
    why: tidy(r.why),
    leads: r.sources.map((s) => ({ url: s.url, says: tidy(s.says) })),
  }));
  await writeJson(join(DATA, "proposals.json"), {
    pulled: new Date().toISOString().slice(0, 10),
    note: "Places members proposed and the founder featured or handed to research. Not regions: none is scored until its research is written in data/sites/ with sources and pnpm data has run. Leads are the proposer's pages, unread until research reads them; they are not citations.",
    proposals,
  });
  console.log(
    `pull-proposals: ${proposals.length} featured or researching places written to data/proposals.json`,
  );
} finally {
  await db.end();
}
