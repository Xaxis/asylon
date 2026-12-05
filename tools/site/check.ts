// Drives /treasury/check in Chromium against a running server (no database, no network needed):
//
//   ORIGIN=http://localhost:4651 ~/.claude/claude-core/bin/heavy node tools/site/check.ts
//
// Builds spends here, with the same libraries a wallet uses, of a ranged 2-of-3 multisig on a test
// network: one that does what its terms say, opened as a file; one with the payee swapped; and one
// partly signed. Checks the page's verdict, outputs, fee, signatures and spend dossier against what
// this script computed, and that it refuses a private key, a mainnet key, terms with no fee cap and
// a PSBT it cannot read. Then a contract the lab built in this browser makes its own samples. The
// page must send nothing anywhere once loaded. Photographs it at phone and desk widths, checked with
// axe, for sideways scroll, and for blocks touching the edge.
import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { chromium, type Page } from "playwright-core";
import { readTerms } from "../../site/lib/check.ts";
import { build, testAddress } from "../../site/lib/lab/contract.ts";
import { axeViolations, fails } from "../lib/axe.ts";
import { CHROMIUM_ARGS, hydrated, withoutHotReload } from "../lib/chromium.ts";
import { touchingEdges } from "../lib/gutter.ts";

const siteRequire = createRequire(resolve(import.meta.dirname, "../../site/package.json"));
const { BIP32, networks, Output, Psbt, signers } = siteRequire(
  "@bitcoinerlab/descriptors",
) as typeof import("@bitcoinerlab/descriptors");
const { Transaction } = siteRequire("bitcoinjs-lib") as typeof import("bitcoinjs-lib");

const ORIGIN = process.env.ORIGIN ?? "http://localhost:4651";
const SHOTS = process.env.SHOTS ?? join(process.env.TMPDIR ?? "/tmp", "asylon-check-shots");
mkdirSync(SHOTS, { recursive: true });
const NET = networks.testnet;

let step = 0;
function check(cond: unknown, what: string): asserts cond {
  if (!cond) throw new Error(`FAILED: ${what}`);
  console.log(`ok ${++step} ${what}`);
}

const ROOT = resolve(import.meta.dirname, "../..");
const treasury = (
  JSON.parse(readFileSync(join(ROOT, "data/contracts.json"), "utf8")) as {
    id: string;
    name: string;
    onchain: { miniscript?: string };
  }[]
).find((c) => c.id === "treasury");
if (!treasury?.onchain.miniscript) throw new Error("no treasury miniscript");

// 1. The page needs no network: its policy names no explorer.
const csp = (await fetch(`${ORIGIN}/treasury/check`)).headers.get("content-security-policy") ?? "";
check(
  /connect-src/.test(csp) && !/mutinynet|mempool\.space/.test(csp),
  "the check page's policy lets it reach no explorer",
);

// A wallet's ranged 2-of-3, with key origins, and spends of one of its coins.
const roots = [1, 2, 3].map(() => BIP32.fromSeed(randomBytes(32), NET));
const prints = roots.map((r) => Buffer.from(r.fingerprint).toString("hex"));
const DESC = `wsh(multi(2,${roots
  .map(
    (r, i) =>
      `[${prints[i]}/48'/1'/0'/2']${r.derivePath("m/48'/1'/0'/2'").neutered().toBase58()}/<0;1>/*`,
  )
  .join(",")}))`;
const at = (change: number, index: number) =>
  new Output({ descriptor: DESC, change, index, network: NET });
const PAYEE = testAddress("signet");
const TERMS = `Pay 20,000 sats to ${PAYEE}\nFee at most 400 sats`;
const terms = readTerms(TERMS);
if (!terms.ok) throw new Error(terms.error);

function spendOf(to: string, signBy?: (typeof roots)[number]) {
  const coin = new Transaction();
  coin.addInput(new Uint8Array(32).fill(9), 0);
  coin.addOutput(at(0, 4).getScriptPubKey(), 50_000n);
  const p = new Psbt({ network: NET });
  at(0, 4).updatePsbtAsInput({ psbt: p, txHex: coin.toHex(), vout: 0 });
  new Output({ descriptor: `addr(${to})`, network: NET }).updatePsbtAsOutput({
    psbt: p,
    value: 20_000n,
  });
  at(1, 2).updatePsbtAsOutput({ psbt: p, value: 29_700n });
  if (signBy) signers.signBIP32({ psbt: p, masterNode: signBy });
  const unsigned = Transaction.fromBuffer(
    (p.data.globalMap.unsignedTx as unknown as { toBuffer(): Uint8Array }).toBuffer(),
  );
  return { psbt: p, txid: unsigned.getId() };
}
const good = spendOf(PAYEE);
const swapped = spendOf(testAddress("signet"));
const signed = spendOf(PAYEE, roots[1]);
check(signed.txid === good.txid, "a signature does not change the transaction's id");

const browser = await chromium.launch({ args: CHROMIUM_ARGS });
const errors: string[] = [];
const sent: string[] = [];
const host = new URL(ORIGIN).host;
const watch = (page: Page) => {
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
};
/** Records every request the page makes from now on that is not a read of the site itself. */
const listen = (page: Page) =>
  page.on("request", (r) => {
    if (r.method() !== "GET" || new URL(r.url()).host !== host)
      sent.push(`${r.method()} ${r.url()}`);
  });

async function layout(page: Page, name: string) {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(300);
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    check(sideways <= 0, `${name} at ${width}px: no sideways scroll (${sideways})`);
    const edges = await page.evaluate(touchingEdges);
    check(
      edges.length === 0,
      `${name} at ${width}px: no block touches the edge ${edges.join(", ")}`,
    );
    const bad = (await axeViolations(page)).filter(fails);
    check(bad.length === 0, `${name} at ${width}px: axe clean ${bad.map((v) => v.id).join(", ")}`);
    await page.screenshot({ path: join(SHOTS, `${name}-${width}.png`), fullPage: true });
  }
}

try {
  // 2. A fresh browser: nothing built in the lab, so the paste is chosen and there are no samples.
  const ctx = await withoutHotReload(await browser.newContext({ baseURL: ORIGIN }));
  const page = await ctx.newPage();
  watch(page);
  await page.goto("/treasury/check");
  const button = page.getByRole("button", { name: "Check it" });
  await hydrated(button);
  listen(page);
  check(
    await page.getByLabel("One you paste").isChecked(),
    "with nothing built, the paste is chosen",
  );
  check(
    (await page.getByRole("button", { name: "As the terms say" }).count()) === 0,
    "no samples without a lab contract",
  );

  // 3. Refusals.
  const desc = page.getByLabel("Descriptors, with public keys only, one per line");
  const termsBox = page.getByLabel("The terms, one per line");
  const psbtBox = page.getByLabel("PSBT, in base64 or hex");
  const alert = page.locator("[data-check-page] .lab-error");
  const refused = async (what: RegExp) => {
    await button.click();
    return what.test((await alert.textContent()) ?? "");
  };
  await desc.fill(`wpkh(${BIP32.fromSeed(randomBytes(32), NET).toBase58()}/0/*)`);
  check(await refused(/private key/), "a private key is refused");
  const xpub = BIP32.fromSeed(randomBytes(32), networks.bitcoin).neutered().toBase58();
  await desc.fill(`wpkh(${xpub}/0/*)`);
  check(await refused(/mainnet/), "a mainnet key is refused");
  await desc.fill(DESC);
  await termsBox.fill(`Pay 20,000 sats to ${PAYEE}`);
  check(await refused(/fee cap/), "terms with no fee cap are refused");
  await termsBox.fill(
    "Pay 5 sats to bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4\nFee at most 1 sat",
  );
  check(await refused(/Line 1: .*mainnet address/), "a mainnet payee is refused, by line");
  await termsBox.fill(TERMS);
  await psbtBox.fill("cHNidP8Bnotreally");
  check(await refused(/not a PSBT this page can read/), "a PSBT it cannot read is refused");

  // 4. The matching spend, opened as a binary file.
  await page.getByLabel("Or open a PSBT file").setInputFiles({
    name: "spend.psbt",
    mimeType: "application/octet-stream",
    buffer: Buffer.from(good.psbt.toBuffer()),
  });
  // The file is read asynchronously, so wait for the box to hold it.
  await page.waitForFunction(
    (v) => document.querySelector<HTMLTextAreaElement>('textarea[name="psbt"]')?.value === v,
    good.psbt.toBase64(),
    { timeout: 10_000 },
  );
  check((await psbtBox.inputValue()) === good.psbt.toBase64(), "a .psbt file is read into the box");
  await button.click();
  const card = page.locator(`[data-check][data-txid="${good.txid}"]`);
  await card.waitFor();
  const verdict = page.locator(".check-verdict");
  check((await verdict.getAttribute("data-verdict")) === "matches", "it does what the terms say");
  const rows = page.locator(".check-table").first().locator("tbody tr");
  check(
    (await rows.count()) === 2 &&
      (await rows.nth(0).getAttribute("data-role")) === "pay" &&
      (await rows.nth(1).getAttribute("data-role")) === "change",
    "two outputs: the payment and change",
  );
  check(
    (await rows.nth(1).textContent())?.includes("back to the contract (change address 2)"),
    "the change is found where the PSBT says, change address 2",
  );
  check(
    (await page.locator("[data-fee]").textContent())?.includes(
      "Fee: 300 sats, against a cap of 400 sats",
    ),
    "the fee and its cap",
  );
  const inputRow = page.locator(".check-table").nth(1).locator("tbody tr").first();
  check(
    (await inputRow.textContent())?.includes("The contract's, receive address 4"),
    "the coin is the contract's, receive address 4",
  );
  check(
    (await inputRow.textContent())?.includes("None yet. Needs 2 more signatures"),
    "it needs two signatures",
  );
  check(
    (await page.locator("[data-terms-hash]").textContent()) === terms.hash,
    "the dossier's terms hash is the one this script computes",
  );
  check((await card.textContent())?.includes(good.txid), "and its transaction id");
  check(
    (await card.textContent())?.includes("this one does for every input"),
    "each coin's amount can be checked against its transaction",
  );
  await layout(page, "check-matches");

  // 5. The same spend with the payee swapped.
  await psbtBox.fill(swapped.psbt.toBase64());
  await button.click();
  await page.locator(`[data-check][data-txid="${swapped.txid}"]`).waitFor();
  check((await verdict.getAttribute("data-verdict")) === "differs", "a swapped payee differs");
  const problems = await page
    .locator("[data-problem]")
    .evaluateAll((els) => els.map((e) => e.getAttribute("data-problem")).sort());
  check(
    JSON.stringify(problems) === JSON.stringify(["missing-payment", "unexpected-output"]),
    "it names the output the terms do not, and the payment missing",
  );
  check((await verdict.textContent())?.includes("Do not sign it"), "and says not to sign it");
  await layout(page, "check-differs");

  // 6. Partly signed: one key's signature, named by its fingerprint.
  await psbtBox.fill(signed.psbt.toBase64());
  await button.click();
  await page.locator("[data-check]", { hasText: `Signed so far by` }).waitFor();
  await page.getByText(`key ${prints[1]}`).first().waitFor();
  check(
    (await page.locator(".check-dossier").textContent())?.includes(
      `Signed so far bykey ${prints[1]}`,
    ),
    `signed so far by key ${prints[1]}, its fingerprint`,
  );
  check(
    (await inputRow.textContent())?.includes("Needs one more signature, from"),
    "one more signature needed",
  );
  await ctx.close();

  // 7. A contract the lab built in this browser makes its own samples.
  const lab = build("treasury", treasury.onchain.miniscript, 1000, "signet");
  const labCtx = await withoutHotReload(await browser.newContext({ baseURL: ORIGIN }));
  await labCtx.addInitScript(
    (store) => localStorage.setItem("asylon-lab-v1", store),
    JSON.stringify({
      chain: "mutinynet",
      built: { "mutinynet:treasury": { ...lab, chain: "mutinynet" } },
    }),
  );
  const labPage = await labCtx.newPage();
  watch(labPage);
  await labPage.goto("/treasury/check");
  await hydrated(labPage.getByRole("button", { name: "Check it" }));
  listen(labPage);
  check(
    await labPage.getByLabel("A contract you built in the lab").isChecked(),
    "a built contract is chosen first",
  );
  await labPage.getByRole("button", { name: "As the terms say" }).click();
  const labVerdict = labPage.locator(".check-verdict");
  await labVerdict.waitFor();
  check(
    (await labVerdict.getAttribute("data-verdict")) === "matches",
    "the matching sample matches",
  );
  const labInput = labPage.locator(".check-table").nth(1).locator("tbody tr").first();
  check(
    (await labInput.textContent())?.includes("Needs 3 more signatures, from C1, C2, C3, C4 or C5"),
    "it needs any three of the council, named as the lab names them",
  );
  const sampleTerms = await labPage.getByLabel("The terms, one per line").inputValue();
  check(
    /^Pay 40,000 sats to tb1q\w+\nFee at most 1,000 sats$/.test(sampleTerms),
    "the sample's terms are filled in",
  );
  await labPage.getByRole("button", { name: "Partly signed" }).click();
  await labPage.locator("[data-check]", { hasText: "Signed so far byC1 and C2" }).waitFor();
  check(
    (await labInput.textContent())?.includes("Needs one more signature, from C3, C4 or C5"),
    "signed by C1 and C2, it needs one more of C3, C4 or C5",
  );
  await labPage.getByRole("button", { name: "With the payee swapped" }).click();
  await labPage.locator('.check-verdict[data-verdict="differs"]').waitFor();
  check(
    (await labPage.getByLabel("The terms, one per line").inputValue()) === sampleTerms,
    "the swapped sample keeps the same terms",
  );
  check(
    (await labPage.locator("[data-problem]").count()) === 2,
    "and differs from them in two ways",
  );
  await layout(labPage, "check-lab");
  await labCtx.close();

  check(sent.length === 0, `once loaded, the page sent nothing anywhere ${sent.join(" | ")}`);
  check(errors.length === 0, `no console errors or blocked requests ${errors.join(" | ")}`);
  console.log(`all ${step} checks passed; shots in ${SHOTS}`);
} finally {
  await browser.close();
}
