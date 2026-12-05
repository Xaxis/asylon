// An escrow round (research/bitcoin-contracts.md 2.2), on test networks: each member's own escrow,
// built from the circle's public keys and the founding escrow's policy; the file each party's wallet
// imports to recognize and sign for it; and the closing, one PSBT that spends every member's escrow
// to the purchase and is valid only once every coin in it is signed. It builds and reads; it signs
// only the sample circle's throwaway keys, in the browser that made them.
import { BIP32, checksum, Output, Psbt, signers } from "@bitcoinerlab/descriptors";
import { verify } from "@bitcoinerlab/secp256k1";
import { address as baddress, script as bscript, Transaction } from "bitcoinjs-lib";
import { type LabNetwork, net } from "./lab/contract.ts";
import { LOCKTIME_THRESHOLD, refusal } from "./watch.ts";

/** Each escrow's addresses searched on each chain for a funding coin. */
export const GAP = 20;
/** The smallest output the network relays to a P2WSH script; a smaller share goes to the fee. */
export const DUST = 330;
/** The roles a key plays in the founding escrow's policy, by the names data/contracts.json uses. */
const ROLES = ["member", "coop", "agent", "member_r"] as const;
/** Where the sample circle's keys sit under each root, as a multisig wallet would put them. */
const ACCOUNT = "m/48'/1'/0'/2'";

type Out = InstanceType<typeof Output>;

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const sats = (n: number) => `${n.toLocaleString("en-US")} sats`;
const KEY = /^(\[[0-9a-f]{8}(\/\d+'?)*\])?tpub[1-9A-HJ-NP-Za-km-z]{100,}$/;

export type Member = { name: string; key: string; refund: string };
/** The circle: the cooperative's and the agent's keys, the refund date, and each member's two keys. */
export type Circle = { coop: string; agent: string; refundAt: number; members: Member[] };
/** One member's escrow: its descriptor, and the same as a BIP-388 wallet policy. */
export type Escrow = {
  member: string;
  /** With receive and change paths in one (BIP-389) and its checksum. */
  descriptor: string;
  template: string;
  /** In the template's order: member, cooperative, agent, the member's refund key. */
  keys: string[];
  /** Receive address 0, the one a member funds and every device should show. */
  address: string;
};

/**
 * Each member's escrow, from the policy in data/contracts.json with the circle's keys and refund
 * date. Throws, with a reason a person can act on, when the circle cannot make one.
 */
export function escrows(policy: string, circle: Circle, network: LabNetwork): Escrow[] {
  const names = [...new Set(policy.match(/[a-z_]+(?=[,)])/g) ?? [])];
  if (names.join() !== ROLES.join() || !/after\(\d+\)/.test(policy))
    throw new Error("That is not the founding escrow's policy.");
  if (!circle.members.length) throw new Error("A round needs at least one member.");
  if (!Number.isInteger(circle.refundAt) || circle.refundAt < LOCKTIME_THRESHOLD)
    throw new Error("The refund date must be a date.");
  const seen = new Map<string, string>();
  const key = (text: string, whose: string) => {
    // The origin as a wallet may write it: hardened steps marked h, the fingerprint in capitals.
    const k = text.trim().replace(/^\[[^\]]*\]/, (o) => o.toLowerCase().replaceAll("h", "'"));
    const refused = refusal(k);
    if (refused)
      throw new Error(
        refused.includes("private")
          ? `${whose}: that is a private key. Never paste one anywhere; a round is built from public keys only.`
          : `${whose}: that is a mainnet key. This page builds escrows on test networks only.`,
      );
    if (!KEY.test(k))
      throw new Error(
        `${whose}: a key is an account's tpub, with its origin in brackets if the wallet gives one, such as [d34db33f/48'/1'/0'/2']tpub...`,
      );
    const other = seen.get(k);
    if (other) throw new Error(`${whose} uses the same key as ${other}. Every key must differ.`);
    seen.set(k, whose);
    return k;
  };
  const coop = key(circle.coop, "The cooperative");
  const agent = key(circle.agent, "The agent");
  const named = new Set<string>();
  return circle.members.map((m, i) => {
    const name = m.name.trim();
    if (!name) throw new Error(`Member ${i + 1} needs a name.`);
    if (named.has(name)) throw new Error(`Two members are called ${name}.`);
    named.add(name);
    const byRole: Record<(typeof ROLES)[number], string> = {
      member: key(m.key, name),
      coop,
      agent,
      member_r: key(m.refund, `${name}'s refund key`),
    };
    const fill = (as: (role: (typeof ROLES)[number], i: number) => string) =>
      policy
        .replace(/[a-z_]+(?=[,)])/g, (w) =>
          as(w as (typeof ROLES)[number], ROLES.indexOf(w as never)),
        )
        .replace(/after\(\d+\)/, `after(${circle.refundAt})`);
    const bare = `wsh(${fill((r) => `${byRole[r]}/<0;1>/*`)})`;
    const descriptor = `${bare}#${checksum(bare)}`;
    let address: string;
    try {
      address = new Output({
        descriptor: bare,
        change: 0,
        index: 0,
        network: net(network),
      }).getAddress();
    } catch (e) {
      throw new Error(`${name}'s escrow cannot be built: ${e instanceof Error ? e.message : e}`);
    }
    return {
      member: name,
      descriptor,
      template: `wsh(${fill((_, i) => `@${i}/**`)})`,
      keys: ROLES.map((r) => byRole[r]),
      address,
    };
  });
}

// What each party's wallet imports

export type Wallet = {
  name: string;
  /** Which of the policy's keys is this party's. */
  yours: string;
  descriptor: string;
  policy: { template: string; keys: string[] };
  first_address: string;
  bitcoin_core: {
    desc: string;
    internal: boolean;
    active: false;
    range: [number, number];
    timestamp: "now";
  }[];
};
export type PolicyFile = {
  format: "asylon-escrow-policy/1";
  party: string;
  network: LabNetwork;
  note: string;
  wallets: Wallet[];
};

/** A single-path descriptor from a multipath one: receive (0) or change (1), with its checksum. */
const single = (descriptor: string, chain: 0 | 1) => {
  const bare = descriptor.replace(/#[a-z0-9]{8}$/, "").replaceAll("/<0;1>/*", `/${chain}/*`);
  return `${bare}#${checksum(bare)}`;
};

/**
 * The file each party's wallet imports: the cooperative and the agent hold a key in every escrow, a
 * member in their own. Public keys only: a signer adds its own private key in its own wallet.
 */
export function policyFiles(
  all: Escrow[],
  network: LabNetwork,
): { file: string; party: string; body: PolicyFile }[] {
  const wallet = (e: Escrow, role: number): Wallet => ({
    name: `Asylon escrow: ${e.member}`.slice(0, 64),
    yours: `@${role}`,
    descriptor: e.descriptor,
    policy: { template: e.template, keys: e.keys },
    first_address: e.address,
    bitcoin_core: ([0, 1] as const).map((chain) => ({
      desc: single(e.descriptor, chain),
      internal: chain === 1,
      active: false,
      range: [0, 99],
      timestamp: "now",
    })),
  });
  const note =
    "Register each wallet on your signing device, then check that the device shows first_address before anyone funds it. policy is a BIP-388 wallet policy; descriptor is the same with receive and change in one (BIP-389); bitcoin_core is for importdescriptors in a Bitcoin Core wallet, where a signer puts its own private key in place of its public one.";
  const file = (party: string, slug: string, wallets: Wallet[]) => ({
    file: `asylon-escrow-${slug}.json`,
    party,
    body: { format: "asylon-escrow-policy/1" as const, party, network, note, wallets },
  });
  const slug = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "member";
  return [
    file(
      "The cooperative",
      "cooperative",
      all.map((e) => wallet(e, 1)),
    ),
    file(
      "The agent",
      "agent",
      all.map((e) => wallet(e, 2)),
    ),
    ...all.map((e, i) => file(e.member, `member-${i + 1}-${slug(e.member)}`, [wallet(e, 0)])),
  ];
}

// The coins

export type Coin = {
  member: number;
  txid: string;
  vout: number;
  value: number;
  change: 0 | 1;
  index: number;
  hex: string;
};

const at = (e: Escrow, change: 0 | 1, index: number, network: LabNetwork) =>
  new Output({ descriptor: e.descriptor, change, index, network: net(network) });

/**
 * The escrow coins in the funding transactions given, searched on each escrow's first GAP addresses
 * on each chain. A transaction that pays no escrow is named in `strays`.
 */
export function findCoins(
  all: Escrow[],
  fundings: string[],
  network: LabNetwork,
): { coins: Coin[]; strays: string[] } {
  const where = new Map<string, Omit<Coin, "txid" | "vout" | "value" | "hex">>();
  all.forEach((e, member) => {
    for (const change of [0, 1] as const)
      for (let index = 0; index < GAP; index++)
        where.set(hex(at(e, change, index, network).getScriptPubKey()), { member, change, index });
  });
  const coins: Coin[] = [];
  const strays: string[] = [];
  const seen = new Set<string>();
  for (const [n, text] of fundings.entries()) {
    let tx: Transaction;
    try {
      tx = Transaction.fromHex(text.trim());
    } catch {
      throw new Error(`Funding transaction ${n + 1} is not a transaction in hex.`);
    }
    const txid = tx.getId();
    const before = coins.length;
    tx.outs.forEach((o, vout) => {
      const w = where.get(hex(o.script));
      if (!w || seen.has(`${txid}:${vout}`)) return;
      seen.add(`${txid}:${vout}`);
      coins.push({ ...w, txid, vout, value: Number(o.value), hex: text.trim() });
    });
    if (coins.length === before) strays.push(txid);
  }
  return { coins, strays };
}

// The closing

export type Closing = {
  /** Unsigned, in base64. */
  psbt: string;
  /** The transaction's id, fixed before anyone signs. */
  txid: string;
  vsize: number;
  /** What the closing pays in fees, including any share too small to return. */
  fee: number;
  pay: { address: string; sats: number };
  /** The excess over the goal and fee, back to each member's own escrow. */
  returns: { member: number; address: string; sats: number }[];
  /** Of the fee, what was excess too small to return. */
  kept: number;
  /** The terms to check it against on the spend checker. */
  terms: string;
};

/** The keys that sign an escrow coin in the normal release: the member's and the cooperative's. */
function closer(e: Escrow, c: { change: 0 | 1; index: number }, network: LabNetwork) {
  const map = at(e, c.change, c.index, network).expand().expansionMap ?? {};
  const pub = (k: string) => map[k]?.pubkey as Uint8Array;
  return new Output({
    descriptor: e.descriptor,
    change: c.change,
    index: c.index,
    network: net(network),
    signersPubKeys: [pub("@0"), pub("@1")],
  });
}

type KeyInfo = { pubkey?: Uint8Array; masterFingerprint?: Uint8Array; path?: string };
/** Each key's origin and full path, for the keys whose descriptor gives them. */
const derivations = (o: Out) =>
  Object.values((o.expand().expansionMap ?? {}) as Record<string, KeyInfo>).flatMap((k) =>
    k.pubkey && k.masterFingerprint && k.path
      ? [{ pubkey: k.pubkey, masterFingerprint: k.masterFingerprint, path: k.path }]
      : [],
  );

const compact = (n: number) => (n < 253 ? 1 : n <= 0xffff ? 3 : 5);
const compactBytes = (n: number) => (n < 253 ? [n] : [253, n & 0xff, (n >> 8) & 0xff]); // witness items here are far below 65,536 bytes
/** A witness stack serialized as BIP-141 writes it. */
const witness = (stack: Uint8Array[]) =>
  Uint8Array.from([
    ...compactBytes(stack.length),
    ...stack.flatMap((item) => [...compactBytes(item.length), ...item]),
  ]);

/**
 * The closing: every coin given, paying `pay` and returning what is left after the fee to each
 * member's own escrow (its next change address) in proportion to what each put in, so excess stays
 * in escrow rather than becoming fee. A share below the dust limit cannot be an output; it goes to
 * the fee and `kept` says how much. Signed with the default SIGHASH_ALL, each signature covers every
 * coin and output, so the closing is valid only once every coin in it is signed, and a closing with
 * any coin left out or changed is a different transaction that every signer must sign again.
 */
export function closing(args: {
  escrows: Escrow[];
  coins: Coin[];
  pay: { address: string; sats: number };
  feeRate: number;
  network: LabNetwork;
}): Closing {
  const { escrows: all, coins, pay, feeRate, network } = args;
  const n = net(network);
  if (!coins.length) throw new Error("There are no escrow coins to close.");
  if (!(feeRate >= 1) || feeRate > 1000) throw new Error("The fee rate is from 1 to 1,000 sat/vB.");
  if (!Number.isSafeInteger(pay.sats) || pay.sats < DUST)
    throw new Error(`The goal must be a whole number of sats, at least ${DUST}.`);
  let payScript: Uint8Array;
  try {
    payScript = baddress.toOutputScript(pay.address.trim(), n);
  } catch {
    throw new Error(`${pay.address} is not an address on this network.`);
  }

  const closers = coins.map((c) => closer(all[c.member] as Escrow, c, network));
  const inputWeight = closers.reduce(
    (s, o) => s + o.inputWeight(true, "DANGEROUSLY_USE_FAKE_SIGNATURES"),
    0,
  );
  const outWeight = (script: Uint8Array) => 4 * (8 + compact(script.length) + script.length);
  const total = coins.reduce((s, c) => s + c.value, 0);
  const put = all.map((_, m) =>
    coins.filter((c) => c.member === m).reduce((s, c) => s + c.value, 0),
  );
  // Excess goes to each escrow's next change address: one past any change coin this closing spends.
  const back = all.map((e, m) => {
    const used = coins.filter((c) => c.member === m && c.change === 1).map((c) => c.index);
    return at(e, 1, used.length ? Math.max(...used) + 1 : 0, network);
  });

  // Which members get excess back depends on the fee, which depends on how many outputs there are.
  let members = put.flatMap((v, m) => (v > 0 ? [m] : []));
  for (;;) {
    const weight =
      4 * (4 + 4 + compact(coins.length) + compact(1 + members.length)) +
      2 +
      inputWeight +
      outWeight(payScript) +
      members.reduce((s, m) => s + outWeight((back[m] as Out).getScriptPubKey()), 0);
    const vsize = Math.ceil(weight / 4);
    const fee = Math.ceil(vsize * feeRate);
    const excess = total - pay.sats - fee;
    if (excess < 0)
      throw new Error(
        `The escrows hold ${sats(total)}; closing needs ${sats(pay.sats + fee)} (the goal and a fee of ${sats(fee)}). The round has not reached its goal, so nothing can close.`,
      );
    const shares = members.map((m) => Math.floor((excess * (put[m] as number)) / total));
    const kept = members.filter((_, i) => (shares[i] as number) >= DUST);
    if (kept.length !== members.length) {
      members = kept;
      continue;
    }

    const psbt = new Psbt({ network: n });
    coins.forEach((c, i) => {
      (closers[i] as Out).updatePsbtAsInput({ psbt, txHex: c.hex, vout: c.vout });
    });
    psbt.addOutput({ script: payScript, value: BigInt(pay.sats) });
    const returns = members.map((m, i) => {
      const o = back[m] as Out;
      o.updatePsbtAsOutput({ psbt, value: BigInt(shares[i] as number) });
      // The script and each key's path, so every signer's wallet knows this output as its own escrow
      // and not as a payment out.
      psbt.updateOutput(psbt.txOutputs.length - 1, {
        witnessScript: o.getWitnessScript() as Uint8Array,
        bip32Derivation: derivations(o),
      });
      return { member: m, address: o.getAddress(), sats: shares[i] as number };
    });
    const returned = returns.reduce((s, r) => s + r.sats, 0);
    const unsigned = Transaction.fromBuffer(
      (psbt.data.globalMap.unsignedTx as unknown as { toBuffer(): Uint8Array }).toBuffer(),
    );
    const paid = total - pay.sats - returned;
    const terms = [
      `Pay ${pay.sats.toLocaleString("en-US")} sats to ${baddress.fromOutputScript(payScript, n)}`,
      `Fee at most ${paid.toLocaleString("en-US")} sats`,
    ].join("\n");
    return {
      psbt: psbt.toBase64(),
      txid: unsigned.getId(),
      vsize,
      fee: paid,
      pay: { address: pay.address.trim(), sats: pay.sats },
      returns,
      kept: paid - fee,
      terms,
    };
  }
}

/**
 * The same closing with one coin left out, every other coin's signatures carried over as they are:
 * what a closing looks like when one member's coin is withdrawn after others have signed. Each
 * carried signature covered the coin now missing, so none of them holds.
 */
export function withoutCoin(psbtText: string, drop: number, network: LabNetwork): string {
  const from = Psbt.fromBase64(psbtText, { network: net(network) });
  const to = new Psbt({ network: net(network) });
  to.setVersion(from.version);
  to.setLocktime(from.locktime);
  const kept = from.txInputs.flatMap((x, i) => (i === drop ? [] : [{ x, d: from.data.inputs[i] }]));
  for (const { x, d } of kept) {
    const { partialSig: _, ...rest } = d ?? {};
    to.addInput({ hash: x.hash, index: x.index, sequence: x.sequence, ...rest });
  }
  from.txOutputs.forEach((o, j) => {
    to.addOutput({ script: o.script, value: o.value, ...from.data.outputs[j] });
  });
  // Signatures go on last: a PSBT with any signature refuses new inputs and outputs.
  kept.forEach(({ d }, i) => {
    if (d?.partialSig?.length) to.updateInput(i, { partialSig: d.partialSig });
  });
  return to.toBase64();
}

// The sample circle: throwaway test keys made in this browser

export type SampleCircle = {
  circle: Circle;
  /** Each party's root, by name: "coop", "agent", then each member's name and name + " refund". */
  roots: Record<string, ReturnType<typeof BIP32.fromSeed>>;
};

/** A circle of `names.length` members, every key fresh and random. Test networks only. */
export function sampleCircle(names: string[], refundAt: number, network: LabNetwork): SampleCircle {
  const roots: SampleCircle["roots"] = {};
  const make = (who: string) => {
    const root = BIP32.fromSeed(
      globalThis.crypto.getRandomValues(new Uint8Array(32)),
      net(network),
    );
    roots[who] = root;
    return `[${hex(root.fingerprint)}${ACCOUNT.slice(1)}]${root.derivePath(ACCOUNT).neutered().toBase58()}`;
  };
  return {
    circle: {
      coop: make("coop"),
      agent: make("agent"),
      refundAt,
      members: names.map((name) => ({ name, key: make(name), refund: make(`${name} refund`) })),
    },
    roots,
  };
}

/** A made-up transaction funding an escrow's first address with `value` sats; it can never be broadcast. */
export function sampleFunding(e: Escrow, value: number, network: LabNetwork, seed: number): string {
  const tx = new Transaction();
  tx.version = 2;
  tx.addInput(new Uint8Array(32).fill(seed & 0xff), 0);
  tx.addOutput(at(e, 0, 0, network).getScriptPubKey(), BigInt(value));
  return tx.toHex();
}

/** Signs every coin in the closing that `root` holds a key for, with SIGHASH_ALL. */
export function signAs(
  psbtText: string,
  root: ReturnType<typeof BIP32.fromSeed>,
  network: LabNetwork,
): string {
  const psbt = Psbt.fromBase64(psbtText, { network: net(network) });
  signers.signBIP32({ psbt, masterNode: root });
  return psbt.toBase64();
}

/**
 * The signed transaction, once every coin has the two signatures of one way to release it: member
 * and cooperative, member and agent, or cooperative and agent. Null while any coin is short.
 */
export function finish(
  psbtText: string,
  all: Escrow[],
  coins: Coin[],
  network: LabNetwork,
): { hex: string; txid: string } | null {
  const psbt = Psbt.fromBase64(psbtText, { network: net(network) });
  if (psbt.txInputs.length !== coins.length) return null;
  for (const [i, c] of coins.entries()) {
    const e = all[c.member] as Escrow;
    const map = at(e, c.change, c.index, network).expand().expansionMap ?? {};
    const signed = new Set((psbt.data.inputs[i]?.partialSig ?? []).map((s) => hex(s.pubkey)));
    const keys = ["@0", "@1", "@2"]
      .map((k) => map[k]?.pubkey as Uint8Array)
      .filter((p) => signed.has(hex(p)));
    if (keys.length < 2) return null;
    try {
      if (!psbt.validateSignaturesOfInput(i, (pub, msg, sig) => verify(msg, pub, sig))) return null;
    } catch {
      return null;
    }
    const output = new Output({
      descriptor: e.descriptor,
      change: c.change,
      index: c.index,
      network: net(network),
      signersPubKeys: keys.slice(0, 2),
    });
    const sigs = psbt.data.inputs[i]?.partialSig ?? [];
    const { scriptSatisfaction } = output.getScriptSatisfaction(sigs);
    // The satisfaction is a script of pushes; the witness is those items, then the script itself.
    const items = (bscript.decompile(scriptSatisfaction) ?? []).map((x) =>
      typeof x === "number" ? new Uint8Array() : x,
    );
    const stack = [...items, output.getWitnessScript() as Uint8Array];
    psbt.finalizeInput(i, () => ({
      finalScriptSig: undefined,
      finalScriptWitness: witness(stack),
    }));
  }
  const tx = psbt.extractTransaction(true);
  return { hex: tx.toHex(), txid: tx.getId() };
}

/** Names for the circle's keys at the coins' places, by public key, for the spend checker. */
export function keyLabels(all: Escrow[], coins: Coin[], network: LabNetwork): Map<string, string> {
  const out = new Map<string, string>();
  for (const c of coins) {
    const e = all[c.member] as Escrow;
    const map = at(e, c.change, c.index, network).expand().expansionMap ?? {};
    const names = [e.member, "the cooperative", "the agent", `${e.member}'s refund key`];
    names.forEach((name, i) => {
      const p = map[`@${i}`]?.pubkey;
      if (p) out.set(hex(p), name);
    });
  }
  return out;
}
