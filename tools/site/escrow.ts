// Drives /treasury/escrow in Chromium against a running server (no database, no network needed):
//
//   ORIGIN=http://localhost:4651 ~/.claude/claude-core/bin/heavy node tools/site/escrow.ts
//
// Runs a sample round end to end: a circle of three made in the page, each party's wallet file
// downloaded and read back against the escrows it names, the escrows funded, the closing built and
// downloaded, then signed party by party until it is a valid transaction, and voided by leaving one
// member's coin out. Then a circle of public keys made here: the refusals, the escrows at the
// addresses this script derives, a stray funding transaction left out, and the closing carried to
// the spend checker, which must read it as matching its terms across both escrows. The pages must
// send nothing anywhere once loaded. Photographs them at phone and desk widths, checked with axe,
// for sideways scroll, and for blocks touching the edge.
import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { chromium, type Page } from "playwright-core";
import { readPsbt, readSpend, readTerms } from "../../site/lib/check.ts";
import { escrows, type PolicyFile, sampleFunding } from "../../site/lib/escrow.ts";
import { testAddress } from "../../site/lib/lab/contract.ts";
import { axeViolations, fails } from "../lib/axe.ts";
import { CHROMIUM_ARGS, hydrated, withoutHotReload } from "../lib/chromium.ts";
import { touchingEdges } from "../lib/gutter.ts";

const siteRequire = createRequire(resolve(import.meta.dirname, "../../site/package.json"));
const { BIP32, networks } = siteRequire(
  "@bitcoinerlab/descriptors",
) as typeof import("@bitcoinerlab/descriptors");
const { Transaction } = siteRequire("bitcoinjs-lib") as typeof import("bitcoinjs-lib");

const ORIGIN = process.env.ORIGIN ?? "http://localhost:4651";
const SHOTS = process.env.SHOTS ?? join(process.env.TMPDIR ?? "/tmp", "asylon-escrow-shots");
mkdirSync(SHOTS, { recursive: true });
const NET = networks.testnet;
const ROOT = resolve(import.meta.dirname, "../..");
const POLICY = (
  JSON.parse(readFileSync(join(ROOT, "data/contracts.json"), "utf8")) as {
    id: string;
    onchain: { miniscript: string };
  }[]
).find((c) => c.id === "founding-escrow")?.onchain.miniscript as string;
const REFUND = Number(/after\((\d+)\)/.exec(POLICY)?.[1]);

let step = 0;
function check(cond: unknown, what: string): asserts cond {
  if (!cond) throw new Error(`FAILED: ${what}`);
  console.log(`ok ${++step} ${what}`);
}

// 1. The page needs no network: its policy names no explorer.
const csp = (await fetch(`${ORIGIN}/treasury/escrow`)).headers.get("content-security-policy") ?? "";
check(
  /connect-src/.test(csp) && !/mutinynet|mempool\.space/.test(csp),
  "the escrow page's policy lets it reach no explorer",
);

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
    const url = new URL(r.url());
    if (url.protocol === "blob:") return; // a file handed to the visitor, made in the page
    if (r.method() !== "GET" || url.host !== host) sent.push(`${r.method()} ${r.url()}`);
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

/** Clicks a button that hands the visitor a file, and returns the file's bytes. */
async function download(page: Page, name: string | RegExp): Promise<Buffer> {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name }).click(),
  ]);
  return readFileSync((await file.path()) as string);
}

const text = async (page: Page, selector: string) =>
  (await page.locator(selector).first().textContent()) ?? "";

try {
  // 2. A sample round.
  const ctx = await withoutHotReload(await browser.newContext({ baseURL: ORIGIN }));
  const page = await ctx.newPage();
  watch(page);
  await page.goto("/treasury/escrow");
  const make = page.getByRole("button", { name: "Make a sample circle" });
  await hydrated(make);
  listen(page);
  check(
    await page.getByLabel("A sample circle, with test keys made in this browser").isChecked(),
    "a sample circle is offered first",
  );
  await make.click();
  await page.locator("[data-escrows='3']").waitFor();
  const shown = await page
    .locator("[data-escrows] tbody tr")
    .evaluateAll((rows) =>
      rows.map((r) => [...r.querySelectorAll("td")].map((d) => d.textContent)),
    );
  check(
    shown.length === 3 && shown.map((r) => r[0]).join() === "Ada,Bo,Cy",
    "three members' escrows",
  );
  check(
    shown.every((r) => /^tb1q\w{58}$/.test(r[1] ?? "")),
    "each funded at a P2WSH address on a test network",
  );
  check(
    (await page.locator("[data-file]").count()) === 5,
    "five wallet files: the cooperative's, the agent's and each member's",
  );
  const coopFile = JSON.parse(
    (await download(page, "The cooperative's file")).toString("utf8"),
  ) as PolicyFile;
  check(
    coopFile.format === "asylon-escrow-policy/1" && coopFile.wallets.length === 3,
    "the cooperative's file holds every escrow",
  );
  check(
    coopFile.wallets.every((w, i) => w.first_address === shown[i]?.[1] && w.yours === "@1"),
    "its first addresses are the ones the page shows, and it marks the cooperative's key",
  );
  const rebuilt = escrows(
    POLICY,
    {
      coop: coopFile.wallets[0]?.policy.keys[1] as string,
      agent: coopFile.wallets[0]?.policy.keys[2] as string,
      refundAt: REFUND,
      members: coopFile.wallets.map((w, i) => ({
        name: ["Ada", "Bo", "Cy"][i] as string,
        key: w.policy.keys[0] as string,
        refund: w.policy.keys[3] as string,
      })),
    },
    "signet",
  );
  check(
    rebuilt.every((e, i) => e.descriptor === coopFile.wallets[i]?.descriptor),
    "the file's keys rebuild the same descriptors, by this script's own reading of the policy",
  );
  check(!JSON.stringify(coopFile).includes("tprv"), "the file holds public keys only");
  const adaFile = JSON.parse((await download(page, "Ada's file")).toString("utf8")) as PolicyFile;
  check(
    adaFile.wallets.length === 1 && adaFile.wallets[0]?.yours === "@0",
    "a member's file holds their own escrow, with their key marked",
  );
  const descriptors = (await text(page, "[data-descriptors]")).split("\n");
  check(
    descriptors.join() === coopFile.wallets.map((w) => w.descriptor).join(),
    "the descriptors on the page are the files'",
  );

  await page.getByRole("button", { name: "Fund the sample escrows" }).click();
  await page.locator("[data-coins='3']").waitFor();
  check(
    (await page.locator("[data-total]").getAttribute("data-total")) === "1050000",
    "the escrows hold 1,050,000 sats",
  );

  await page.getByRole("button", { name: "Build the closing" }).click();
  const closingCard = page.locator("[data-closing]");
  await closingCard.waitFor();
  const txid = (await closingCard.getAttribute("data-closing")) as string;
  const roles = await page
    .locator("[data-closing] tbody tr")
    .evaluateAll((rows) => rows.map((r) => r.getAttribute("data-role")));
  check(
    roles.join() === "pay,return,return,return",
    "the closing pays the goal and returns the excess to three escrows",
  );
  const fee = Number(await page.locator("[data-fee]").getAttribute("data-fee"));
  const returns = await page
    .locator("[data-closing] tbody tr[data-role='return'] td.num")
    .evaluateAll((cells) => cells.map((c) => Number(c.textContent?.replace(/\D/g, ""))));
  check(
    1_000_000 + fee + returns.reduce((s, x) => s + x, 0) === 1_050_000,
    `goal, fee and returns add up to what the escrows hold (fee ${fee})`,
  );
  check(
    (returns[0] as number) > (returns[1] as number) &&
      (returns[1] as number) > (returns[2] as number),
    "each member gets back in proportion to what they put in",
  );
  const psbtText = await page.locator("textarea[name='closing']").inputValue();
  const psbtFile = await download(page, "Download the PSBT");
  check(psbtFile.toString("base64") === psbtText, "the downloaded .psbt is the PSBT on the page");
  const termsText = await text(page, "[data-terms]");
  const terms = readTerms(termsText);
  if (!terms.ok) throw new Error(terms.error);
  const reading = await readSpend({ descriptors, psbt: readPsbt(psbtFile), terms: terms.terms });
  check(
    reading.problems.length === 0 && reading.txid === txid,
    "this script's own reading of the downloaded PSBT matches its terms and id",
  );

  // 3. Signing the sample, party by party.
  const verdict = page.locator(".check-verdict");
  const rows = page.locator("[data-signing] tbody tr");
  await verdict.waitFor();
  check((await verdict.getAttribute("data-verdict")) === "short", "unsigned, it is not valid yet");
  /** Signs as `who`, then waits for coin `row` to read `expect`. */
  const sign = async (who: string, row: number, expect: string) => {
    await page.locator(`[data-sign='${who}']`).click();
    await rows.nth(row).filter({ hasText: expect }).waitFor({ timeout: 20_000 });
  };
  await sign("coop", 0, "Needs one more, from Ada or the agent");
  check(
    (await rows.nth(0).textContent())?.startsWith("Ada'sthe cooperativeNeeds one more"),
    "signed by the cooperative, Ada's coin needs one more, from Ada or the agent",
  );
  await sign("Ada", 0, "Ada and the cooperativeReady");
  await sign("Bo", 1, "Bo and the cooperativeReady");
  check(
    (await rows.nth(0).getAttribute("data-ready")) === "yes" &&
      (await rows.nth(2).getAttribute("data-ready")) === "no",
    "Ada's and Bo's coins are ready, Cy's is not",
  );
  check(
    (await verdict.textContent())?.includes("One coin is still short of signatures"),
    "so the closing moves nothing",
  );
  await page.getByRole("button", { name: "Leave Cy's coin out" }).click();
  await page.locator(".check-verdict[data-verdict='void']").waitFor({ timeout: 20_000 });
  const problems = await page
    .locator("[data-problem]")
    .evaluateAll((els) => els.map((e) => e.getAttribute("data-problem")));
  check(
    problems.filter((p) => p === "bad-signature").length === 4,
    "with Cy's coin left out, all four signatures already made stop holding",
  );
  await layout(page, "escrow-void");
  await page.getByRole("button", { name: "Start again" }).click();
  await page.locator(".check-verdict[data-verdict='short']").waitFor({ timeout: 20_000 });
  check(
    (await rows.nth(0).textContent())?.includes("Nobody yet"),
    "starting again brings back the unsigned closing",
  );
  for (const [who, row, expect] of [
    ["coop", 2, "Needs one more, from Cy or the agent"],
    ["Ada", 0, "Ada and the cooperativeReady"],
    ["Bo", 1, "Bo and the cooperativeReady"],
    ["Cy", 2, "Cy and the cooperativeReady"],
  ] as const)
    await sign(who, row, expect);
  await page.locator(".check-verdict[data-verdict='valid']").waitFor({ timeout: 20_000 });
  check(
    (await verdict.textContent())?.includes(txid.slice(0, 16)),
    "signed by every member and the cooperative, it is valid, with the id it had unsigned",
  );
  const signedHex = await page.locator(".check-verdict details pre").textContent();
  const signedTx = Transaction.fromHex(signedHex ?? "");
  check(
    signedTx.getId() === txid && signedTx.ins.every((x) => x.witness.length === 4),
    "the signed transaction's every coin carries two signatures and its script",
  );
  await layout(page, "escrow-sample");
  await ctx.close();

  // 4. A circle of public keys made here.
  const root = () => BIP32.fromSeed(randomBytes(32), NET);
  const keyOf = (r: ReturnType<typeof root>) =>
    `[${Buffer.from(r.fingerprint).toString("hex")}/48'/1'/0'/2']${r.derivePath("m/48'/1'/0'/2'").neutered().toBase58()}`;
  const circle = {
    coop: keyOf(root()),
    agent: keyOf(root()),
    refundAt: REFUND,
    members: ["Dee", "Eli"].map((name) => ({ name, key: keyOf(root()), refund: keyOf(root()) })),
  };
  const mine = escrows(POLICY, circle, "signet");
  const own = await withoutHotReload(await browser.newContext({ baseURL: ORIGIN }));
  const p2 = await own.newPage();
  watch(p2);
  await p2.goto("/treasury/escrow");
  await hydrated(p2.getByRole("button", { name: "Make a sample circle" }));
  listen(p2);
  await p2.getByLabel("Your circle's public keys").check();
  const alert = p2.locator("[data-escrow-page] .lab-error");
  const build = p2.getByRole("button", { name: "Build the escrows" });
  const refused = async (what: RegExp) => {
    await build.click();
    await alert.waitFor();
    return what.test((await alert.textContent()) ?? "");
  };
  await p2.getByLabel("The cooperative's key").fill(root().toBase58());
  await p2.getByLabel("The agent's key").fill(circle.agent);
  await p2
    .getByLabel("Members, one per line: name, key, refund key")
    .fill(circle.members.map((m) => `${m.name}, ${m.key}, ${m.refund}`).join("\n"));
  check(await refused(/The cooperative: that is a private key/), "a private key is refused");
  await p2
    .getByLabel("The cooperative's key")
    .fill(BIP32.fromSeed(randomBytes(32), networks.bitcoin).neutered().toBase58());
  check(await refused(/The cooperative: that is a mainnet key/), "a mainnet key is refused");
  await p2.getByLabel("The cooperative's key").fill(circle.coop);
  await p2
    .getByLabel("Members, one per line: name, key, refund key")
    .fill(`Dee, ${circle.members[0]?.key}`);
  check(
    await refused(/Line 1: write a member as their name/),
    "a member line missing a key is refused",
  );
  await p2
    .getByLabel("Members, one per line: name, key, refund key")
    .fill(circle.members.map((m) => `${m.name}, ${m.key}, ${m.refund}`).join("\n"));
  await build.click();
  await p2.locator("[data-escrows='2']").waitFor();
  const ownShown = await p2
    .locator("[data-escrows] tbody tr td code")
    .evaluateAll((cells) => cells.map((c) => c.textContent));
  check(
    ownShown.join() === mine.map((e) => e.address).join(),
    "the circle's escrows are at the addresses this script derives",
  );
  check((await p2.locator("[data-sign]").count()) === 0, "a real circle gets no signing buttons");

  const fundDee = sampleFunding(mine[0] as (typeof mine)[number], 700_000, "signet", 7);
  const fundEli = sampleFunding(mine[1] as (typeof mine)[number], 500_000, "signet", 8);
  const stray = new Transaction();
  stray.addInput(new Uint8Array(32).fill(5), 0);
  stray.addOutput(Buffer.from(`0014${"11".repeat(20)}`, "hex"), 1_000n);
  await p2
    .getByLabel("Funding transactions, in hex, one per line")
    .fill(`${fundDee}\n${stray.toHex()}`);
  await p2.getByLabel("Or open funding transaction files").setInputFiles({
    name: "eli.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(fundEli),
  });
  await p2.waitForFunction(
    () =>
      (document.querySelector<HTMLTextAreaElement>("textarea[name='fundings']")?.value.split("\n")
        .length ?? 0) === 3,
  );
  await p2.getByRole("button", { name: "Find the coins" }).click();
  await p2.locator("[data-coins='2']").waitFor();
  check(
    (await text(p2, "[data-total]")).includes("One transaction pays no escrow of this circle"),
    "a pasted and an opened funding transaction are found, and a stray one left out",
  );
  const seller = testAddress("signet");
  await p2.getByLabel("The goal, in sats").fill("1,150,000");
  await p2.getByLabel("Paid to").fill(seller);
  await p2.getByRole("button", { name: "Build the closing" }).click();
  await p2.locator("[data-closing]").waitFor();
  const ownPsbt = await p2.locator("textarea[name='closing']").inputValue();
  const ownTerms = await text(p2, "[data-terms]");
  const ownDescriptors = await text(p2, "[data-descriptors]");
  check(
    ownTerms.startsWith(`Pay 1,150,000 sats to ${seller}\nFee at most `),
    "the terms name the goal and the closing's fee",
  );
  check(
    (await p2.locator("[data-escrow-page]").textContent())?.includes(
      "Pass the PSBT among the parties as a file",
    ),
    "a real circle is told to sign on its own devices",
  );
  await layout(p2, "escrow-own");

  // 5. The closing on the spend checker, read against both escrows at once. A fresh page,
  // listened to once hydrated like the first two: loading a page fetches the site's own
  // visit counter in production, which is the site's, not something this page sends.
  // The round's own link carries all three in its fragment, so the checker opens filled in.
  const link = (await p2.locator("[data-check-closing]").getAttribute("href")) ?? "";
  check(
    link.startsWith("/treasury/check#") && !link.slice(0, link.indexOf("#")).includes("?"),
    "the round's Check it link carries the closing only in its fragment",
  );
  const p3 = await own.newPage();
  watch(p3);
  await p3.goto(link);
  const checkIt = p3.getByRole("button", { name: "Check it" });
  await hydrated(checkIt);
  listen(p3);
  const psbtField = p3.getByLabel("PSBT, in base64 or hex");
  // The fields fill in an effect just after hydration.
  await p3.waitForFunction(
    () => document.querySelector<HTMLTextAreaElement>("textarea[name='psbt']")?.value,
  );
  check(
    (await p3.getByLabel("Descriptors, with public keys only, one per line").inputValue()) ===
      ownDescriptors &&
      (await p3.getByLabel("The terms, one per line").inputValue()) === ownTerms &&
      (await psbtField.inputValue()) === ownPsbt,
    "the checker opens with the escrows' descriptors, the terms and the PSBT filled in",
  );
  await checkIt.click();
  await p3.locator("[data-check]").waitFor({ timeout: 30_000 });
  check(
    (await p3.locator(".check-verdict").getAttribute("data-verdict")) === "matches",
    "the spend checker reads the closing as doing what its terms say",
  );
  // A verdict is of what it read: an edit takes it away until the spend is checked again.
  await psbtField.fill(`${ownPsbt} `);
  check(
    (await p3.locator("[data-check]").count()) === 0 &&
      (await p3.locator("[data-stale]").count()) === 1,
    "an edit to the PSBT takes the verdict away and asks for a new check",
  );
  await psbtField.fill(ownPsbt);
  await checkIt.click();
  await p3.locator("[data-check]").waitFor({ timeout: 30_000 });
  const inputs = await p3
    .locator(".check-table")
    .nth(1)
    .locator("tbody tr")
    .evaluateAll((r) => r.map((x) => x.textContent ?? ""));
  check(
    inputs[0]?.includes("Contract 1, receive address 0") &&
      inputs[1]?.includes("Contract 2, receive address 0"),
    "each coin is named by the escrow that holds it",
  );
  const outs = await p3
    .locator(".check-table")
    .first()
    .locator("tbody tr")
    .evaluateAll((r) => r.map((x) => x.textContent ?? ""));
  check(
    outs[1]?.includes("back to contract 1 (change address 0)") &&
      outs[2]?.includes("back to contract 2 (change address 0)"),
    "and each return by the escrow it goes back to",
  );
  await layout(p3, "escrow-checked");
  await own.close();

  check(sent.length === 0, `once loaded, the pages sent nothing anywhere ${sent.join(" | ")}`);
  check(errors.length === 0, `no console errors or blocked requests ${errors.join(" | ")}`);
  console.log(`all ${step} checks passed; shots in ${SHOTS}`);
} finally {
  await browser.close();
}
