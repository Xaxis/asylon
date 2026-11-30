// Checks an Asylon ledger receipt without trusting Asylon: the record and salt give the leaf, the
// Merkle path gives the batch's tree root, the tree root chained to the previous batch's root gives
// the anchored root, and the OpenTimestamps proof commits to that root. If the proof has reached
// Bitcoin, each attested block's Merkle root is fetched from two independent block explorers and
// compared. Nothing is sent anywhere but the block height.
//
//   node scripts/verify-receipt.ts receipt.json
//
// Exits 0 when everything present checks out (a proof still pending on the calendars is reported,
// not failed), 1 when anything does not.
import { readFileSync } from "node:fs";
import { verifyReceipt } from "../model/src/merkle.ts";
import { bitcoinAttestations, parseDetachedFile, pendingNodes } from "../model/src/ots.ts";

const EXPLORERS = ["https://mempool.space/api", "https://blockstream.info/api"];

const file = process.argv[2];
if (!file) {
  console.error("usage: node scripts/verify-receipt.ts receipt.json");
  process.exit(2);
}
const r = JSON.parse(readFileSync(file, "utf8"));
let ok = true;
const say = (good: boolean, line: string) => {
  if (!good) ok = false;
  console.log(`${good ? "ok  " : "FAIL"} ${line}`);
};

if (r.format !== "asylon-receipt/1") say(false, `unknown receipt format ${r.format}`);
console.log(`entry ${r.seq} (${r.kind}), batch ${r.batch ?? "not yet sealed"}`);

if (!r.batch || !r.root) {
  // Not sealed yet: only the leaf can be checked.
  const { leafHash } = await import("../model/src/merkle.ts");
  say(leafHash(r.record, r.salt) === r.leaf, "the record and salt give the leaf");
  console.log("     the entry is not in a batch yet; batches are sealed daily");
  process.exit(ok ? 0 : 1);
}

const v = verifyReceipt(r);
say(
  v.ok,
  v.ok
    ? `the record is in batch ${r.batch}, whose anchored root is ${r.root}`
    : (v.reason ?? "the receipt does not hold together"),
);

if (!r.ots) {
  console.log("     no timestamp proof yet");
  process.exit(ok ? 0 : 1);
}
const { digest, timestamp } = parseDetachedFile(Buffer.from(r.ots, "base64"));
say(digest.toString("hex") === r.root, "the timestamp proof is for that root");

const pending = pendingNodes(timestamp).map((p) => p.uri);
const anchors = bitcoinAttestations(timestamp);
if (!anchors.length) {
  console.log(`     pending on ${pending.length} calendar(s): ${pending.join(", ")}`);
  console.log(
    "     Bitcoin confirmation usually takes a few hours; download the receipt again later",
  );
}

for (const a of anchors) {
  const roots: string[] = [];
  for (const api of EXPLORERS) {
    try {
      const hash = (await (await fetch(`${api}/block-height/${a.height}`)).text()).trim();
      const block = (await (await fetch(`${api}/block/${hash}`)).json()) as { merkle_root: string };
      roots.push(block.merkle_root);
      say(
        block.merkle_root === a.merkleRoot,
        `${new URL(api).host}: block ${a.height} has this Merkle root`,
      );
    } catch (e) {
      console.log(`     ${new URL(api).host} could not be reached (${(e as Error).message})`);
    }
  }
  if (!roots.length) say(false, `no explorer could confirm block ${a.height}`);
}

console.log(ok ? "\nThe receipt checks out." : "\nThe receipt does NOT check out.");
process.exit(ok ? 0 : 1);
