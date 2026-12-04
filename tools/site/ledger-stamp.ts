// Drives the ledger's OC Stamps end to end against a running local server on a local database, with
// a throwaway stamp key (never the ledger's: a local server refuses that one):
//
//   ASYLON_STAMP_KEY=<the same throwaway hex> CRON_SECRET=... pnpm dev      (in another terminal)
//   DATABASE_URL=postgres://postgres:postgres@127.0.0.1:54644/postgres ORIGIN=http://localhost:4644 \
//     CRON_SECRET=... ASYLON_STAMP_KEY=... node tools/site/ledger-stamp.ts
//
// Writes three ledger entries, runs the daily job, and checks that the batch it sealed was signed as
// an OC Stamp by the server's key and sent to the public OpenTimestamps calendars; that the .json
// served is byte for byte the document signed and the .stamp verifies against it with stamp-core and
// BIP-322; that a second run signs nothing again; that a stamp no calendar took is sent again; and
// that /ledger links each stamp to stamp.ochk.io and names the ledger's own address. Then it opens
// that link on stamp.ochk.io, which checks the stamp in the browser. Photographs /ledger at phone
// and desk widths, checked with axe.
import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { addressFromPrivateKey, verifySignature } from "@orangecheck/bip322";
import { chromium } from "playwright-core";
import { leafHash } from "../../model/src/merkle.ts";
import { LEDGER_SIGNERS } from "../../site/server/oc/stamp.ts";
import { axeViolations, fails } from "../lib/axe.ts";
import { CHROMIUM_ARGS, withoutHotReload } from "../lib/chromium.ts";

const siteRequire = createRequire(resolve(import.meta.dirname, "../../site/package.json"));
const pg = siteRequire("pg") as typeof import("pg");
const { parseStamp, verify } = siteRequire(
  "@orangecheck/stamp-core",
) as typeof import("@orangecheck/stamp-core");

const ORIGIN = process.env.ORIGIN ?? "http://localhost:4644";
const DATABASE_URL = process.env.DATABASE_URL;
const CRON_SECRET = process.env.CRON_SECRET;
const KEY = process.env.ASYLON_STAMP_KEY;
const SHOTS = process.env.SHOTS ?? join(process.env.TMPDIR ?? "/tmp", "asylon-stamp-shots");
if (!DATABASE_URL || !CRON_SECRET || !KEY)
  throw new Error("DATABASE_URL, CRON_SECRET and ASYLON_STAMP_KEY must be set.");
// Never production: this run seals and signs batches of test entries.
if (!/@(localhost|127\.0\.0\.1):\d+\//.test(DATABASE_URL))
  throw new Error("DATABASE_URL must be a local database: this run never touches production.");
mkdirSync(SHOTS, { recursive: true });

const ADDRESS = addressFromPrivateKey(
  Uint8Array.from(Buffer.from(KEY, "hex")),
  "p2wpkh",
  "mainnet",
);
if (LEDGER_SIGNERS.some((s) => s.address === ADDRESS))
  throw new Error("ASYLON_STAMP_KEY must be a throwaway key, never the ledger's.");

let step = 0;
function check(cond: unknown, what: string): asserts cond {
  if (!cond) throw new Error(`FAILED: ${what}`);
  console.log(`ok ${++step} ${what}`);
}

type Envelope = ReturnType<typeof parseStamp>;
interface StampRun {
  upgraded: { id: string; confirmed: number | null }[];
  anchored: string[];
  signed: { id: string; anchored: boolean }[];
  off?: string;
}
async function daily(): Promise<{ status: number; sealed?: { id: string }; stamps?: StampRun }> {
  const r = await fetch(`${ORIGIN}/api/cron/daily`, {
    headers: { authorization: `Bearer ${CRON_SECRET}` },
  });
  const body = (await r.json()) as {
    sealed?: { id: string };
    ledger_stamps?: StampRun;
    ledger_stamp_error?: string;
  };
  if (body.ledger_stamp_error)
    throw new Error(`FAILED: the job's stamp step: ${body.ledger_stamp_error}`);
  return { status: r.status, sealed: body.sealed, stamps: body.ledger_stamps };
}
const verifyBip322 = async (msg: string, sig: string, addr: string) =>
  verifySignature(addr, msg, sig);

const db = new pg.Client({ connectionString: DATABASE_URL, ssl: false });
await db.connect();
const browser = await chromium.launch({ args: CHROMIUM_ARGS });
try {
  // Three entries waiting to be sealed.
  for (let i = 0; i < 3; i++) {
    const record = { test: "ledger-stamp", n: i, at: new Date().toISOString() };
    const salt = randomBytes(32).toString("hex");
    await db.query(
      "insert into asylon.ledger_entries (kind, ref_id, record, salt, leaf) values ('document', $1, $2, $3, $4)",
      [`test-stamp-${Date.now()}-${i}`, record, salt, leafHash(record, salt)],
    );
  }

  const first = await daily();
  const id = first.sealed?.id;
  check(first.status === 200 && id, `the daily job sealed batch ${id}`);
  const signed = first.stamps?.signed.find((s) => s.id === id);
  check(signed, "the same run signed it as an OC Stamp");
  check(signed.anchored, "and at least two OpenTimestamps calendars took the stamp's id");

  const [row] = (
    await db.query<{ stamp_doc: string; stamp: Envelope; root: string }>(
      "select stamp_doc, stamp, root from asylon.ledger_batches where id = $1",
      [id],
    )
  ).rows;
  check(row?.stamp_doc && row.stamp, "the batch row holds the document and the envelope");

  const json = await fetch(`${ORIGIN}/api/ledger/${id}.json`);
  const docBytes = Buffer.from(await json.arrayBuffer());
  check(
    json.status === 200 && docBytes.equals(Buffer.from(row.stamp_doc, "utf8")),
    "the .json served is byte for byte the document stored",
  );
  check(json.headers.get("access-control-allow-origin") === "*", "any page may fetch the .json");
  const doc = JSON.parse(docBytes.toString("utf8")) as { batch: string; root: string };
  check(
    doc.batch === id && doc.root === row.root,
    "the document names the batch and its chained root",
  );

  const stampRes = await fetch(`${ORIGIN}/api/ledger/${id}.stamp`);
  const stampText = await stampRes.text();
  check(
    stampRes.status === 200 && stampText.endsWith("}\n"),
    ".stamp downloads as canonical envelope bytes (one final LF)",
  );
  const env = parseStamp(stampText);
  check(
    env.signer.address === ADDRESS,
    "the stamp is signed by the server's key, as its own address",
  );
  check(env.content.ref === `${ORIGIN}/api/ledger/${id}.json`, "content.ref points at the .json");
  check(
    env.content.hash === `sha256:${createHash("sha256").update(docBytes).digest("hex")}` &&
      env.content.length === docBytes.length,
    "the stamp's content hash and length are the .json's",
  );
  const good = await verify({ envelope: env, content: new Uint8Array(docBytes), verifyBip322 });
  check(
    good.ok,
    "stamp-core verifies the .stamp against the .json (id, BIP-322 signature, content)",
  );
  const forged = Buffer.from(docBytes.toString("utf8").replace(row.root, "0".repeat(64)));
  const bad = await verify({ envelope: env, content: new Uint8Array(forged), verifyBip322 });
  check(!bad.ok, `a changed document fails (${bad.ok ? "" : bad.code})`);
  check(env.ots?.status === "pending" && env.ots.calendars.length >= 2, "its timestamp is pending");
  check(
    (await fetch(`${ORIGIN}/api/ledger/2000-01-01-0000.stamp`)).status === 404,
    "a batch with no stamp answers 404",
  );

  // The next run signs nothing again and asks about the pending stamp.
  const second = await daily();
  check(
    !second.stamps?.signed.some((s) => s.id === id),
    "a second run does not sign the batch again",
  );
  check(
    second.stamps?.upgraded.some((u) => u.id === id),
    "it asks the calendars about the pending stamp",
  );
  const [after] = (
    await db.query<{ stamp: Envelope }>("select stamp from asylon.ledger_batches where id = $1", [
      id,
    ])
  ).rows;
  check(
    after?.stamp.id === env.id && after.stamp.sig.value === env.sig.value,
    "the stamp itself is unchanged",
  );

  // A stamp no calendar took is sent again.
  await db.query(
    "update asylon.ledger_batches set stamp = jsonb_set(stamp, '{ots}', 'null'::jsonb) where id = $1",
    [id],
  );
  const third = await daily();
  check(third.stamps?.anchored.includes(id), "a stamp no calendar took is sent to them again");
  const [again] = (
    await db.query<{ stamp: Envelope }>("select stamp from asylon.ledger_batches where id = $1", [
      id,
    ])
  ).rows;
  check(
    again?.stamp.ots?.status === "pending" && again.stamp.id === env.id,
    "and is pending again, same id",
  );

  // The public page.
  const context = await withoutHotReload(await browser.newContext({ baseURL: ORIGIN }));
  const page = await context.newPage();
  await page.goto("/ledger");
  const link = page.getByRole("link", { name: "Check the signature" }).first();
  const href = (await link.getAttribute("href")) ?? "";
  check(href.startsWith("https://stamp.ochk.io/v#"), "/ledger links the stamp to stamp.ochk.io/v");
  const linked = parseStamp(Buffer.from(href.split("#")[1] ?? "", "base64url").toString("utf8"));
  check(linked.id === env.id, "the link carries this batch's envelope");
  check(
    (await page.getByText(LEDGER_SIGNERS[0]?.address ?? "-").count()) === 1,
    "/ledger names the ledger's own address under Who signs",
  );
  const violations = (await axeViolations(page)).filter(fails);
  check(
    violations.length === 0,
    `/ledger has no serious axe findings (${violations.map((v) => `${v.id}: ${v.targets.join(" | ")}`).join("; ")})`,
  );
  for (const [name, width] of [
    ["phone", 390],
    ["desk", 1280],
  ] as const) {
    await page.setViewportSize({ width, height: 900 });
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    check(!wide, `/ledger does not scroll sideways at ${width}px`);
    await page.getByRole("heading", { name: "Who signs" }).scrollIntoViewIfNeeded();
    await page.screenshot({ path: join(SHOTS, `ledger-${name}.png`), fullPage: true });
  }

  // stamp.ochk.io checks it in the browser; the fragment never reaches a server.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(href);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(3000);
  const text = (await page.locator("body").textContent()) ?? "";
  writeFileSync(join(SHOTS, "stamp-ochk.txt"), text);
  await page.screenshot({ path: join(SHOTS, "stamp-ochk.png"), fullPage: true });
  check(
    text.includes(ADDRESS),
    "stamp.ochk.io reads the envelope from the link and shows its signer",
  );
  console.log(`all ${step} checks passed; shots in ${SHOTS}`);
} finally {
  await browser.close();
  await db.end();
}
