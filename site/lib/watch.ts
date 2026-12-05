// Watching a contract without its keys (research/bitcoin-contracts.md 6.1 item 5): from a
// descriptor alone, the coins it holds on a test network, how long each has sat, when each timelock
// opens on it, and when a refresh is due. Everything here runs in the visitor's browser; the
// descriptor never reaches Asylon. Pure functions, except `scan`, which reads an explorer through
// the `get` it is handed.
import { networks, Output } from "@bitcoinerlab/descriptors";

/** Bitcoin's target of a block every ten minutes. */
export const BLOCKS_PER_DAY = 144;
/** At or above this an absolute timelock is a Unix time, below it a block height (BIP-65). */
export const LOCKTIME_THRESHOLD = 500_000_000;
/** BIP-68: a relative lock with this bit set counts units of 512 seconds, not blocks. */
export const TIME_FLAG = 1 << 22;
/** Unused addresses in a row before a ranged descriptor's scan stops (BIP-44's gap limit is 20). */
export const GAP = 10;
/** The most addresses a scan derives on each chain of a ranged descriptor. */
export const MAX_INDEX = 200;

const base58 = "[1-9A-HJ-NP-Za-km-z]";

/**
 * Why a pasted descriptor is refused, or null. A private key is never accepted, and nor is a mainnet
 * key or address: a real treasury descriptor stays off public pages and hosts (research 6.3).
 */
export function refusal(text: string): string | null {
  const d = text.trim();
  if (!d) return "Paste a descriptor first.";
  if (
    new RegExp(`[xtyzuvYZUV]prv${base58}{20,}`).test(d) ||
    new RegExp(`(^|[^0-9A-Za-z])[5KLc9]${base58}{50,51}([^0-9A-Za-z]|$)`).test(d)
  )
    return "That descriptor holds a private key. Never paste one anywhere; a watching page needs public keys only.";
  if (new RegExp(`(^|[^0-9A-Za-z])[xyzYZ]pub${base58}{20,}`).test(d) || /addr\((bc1|[13])/i.test(d))
    return "That is a mainnet descriptor. This page watches test networks only: a real treasury descriptor stays off public pages and hosts.";
  return null;
}

/** A descriptor with one key path per address index (`/*`). */
export const isRanged = (d: string) => /\/\*/.test(d);
/** A descriptor with receive and change paths in one (`/<0;1>/*`). */
export const isMultipath = (d: string) => /<\d+;\d+>/.test(d);
/** The descriptor without its checksum, which a watcher does not need. */
export const withoutChecksum = (d: string) => d.trim().replace(/#[a-z0-9]{8}$/, "");

/** One timelock in a descriptor, read as Bitcoin reads it. */
export type Lock =
  | { kind: "older"; blocks: number }
  | { kind: "older-time"; seconds: number }
  | { kind: "after"; height: number }
  | { kind: "after-time"; unix: number };

/** Every distinct timelock in a descriptor: relative ones shortest first, then absolute ones. */
export function locks(descriptor: string): Lock[] {
  const out: Lock[] = [];
  const olders = [...new Set([...descriptor.matchAll(/older\((\d+)\)/g)].map((m) => Number(m[1])))];
  for (const n of olders.sort((a, b) => a - b))
    out.push(
      n & TIME_FLAG
        ? { kind: "older-time", seconds: (n & 0xffff) * 512 }
        : { kind: "older", blocks: n & 0xffff },
    );
  const afters = [...new Set([...descriptor.matchAll(/after\((\d+)\)/g)].map((m) => Number(m[1])))];
  for (const n of afters.sort((a, b) => a - b))
    out.push(
      n >= LOCKTIME_THRESHOLD ? { kind: "after-time", unix: n } : { kind: "after", height: n },
    );
  return out;
}

/** The shortest relative lock counted in blocks, the one a refresh keeps closed. */
export function shortestOlder(all: Lock[]): number | undefined {
  const blocks = all.flatMap((l) => (l.kind === "older" ? [l.blocks] : []));
  return blocks.length ? Math.min(...blocks) : undefined;
}

/** The village's refresh rule, from data/contracts.json (`refresh`). */
export type Refresh = { every_days: number; alert_days: number[]; older: number };
/** A point in a coin's life, in confirmations since it was mined. */
export type Mark = { at: number; kind: "planned" | "alert"; days: number };

/**
 * The rule scaled to a lock of `shortest` blocks: the treasury plans a refresh at `every_days` and
 * warns at each of `alert_days` of a `older`-block lock, so a lock of any length gets its marks at
 * the same fractions of it. A mark that would fall before the first confirmation, on the lock or
 * past it, or on the mark before it, is dropped: a lock of a few blocks has no room for them.
 */
export function marks(shortest: number, rule: Refresh): Mark[] {
  const out: Mark[] = [];
  const days = [rule.every_days, ...rule.alert_days];
  days.forEach((d, i) => {
    const at = Math.round((shortest * d * BLOCKS_PER_DAY) / rule.older);
    const last = out.at(-1)?.at ?? 0;
    if (at >= 1 && at < shortest && at > last)
      out.push({ at, kind: i === 0 ? "planned" : "alert", days: d });
  });
  return out;
}

export type Coin = {
  txid: string;
  vout: number;
  value: number;
  /** The block it was mined in, or null while it waits in the mempool. */
  height: number | null;
  address: string;
};

/** How urgent a coin is: from waiting for a block to a lock already open on it. */
export type Stage =
  | { kind: "unconfirmed" }
  | { kind: "fine"; next?: Mark }
  | { kind: "planned"; next?: Mark }
  | { kind: "alert"; n: number; next?: Mark }
  | { kind: "open" };

/**
 * Confirmations a coin mined at `height` has with the tip at `tip`. A relative lock of n blocks lets
 * a spend into the block after the coin's n-th confirmation (BIP-68), so it is open from n.
 */
export const confirmations = (height: number, tip: number) => Math.max(0, tip - height + 1);

export function stage(
  coin: Pick<Coin, "height">,
  tip: number,
  shortest: number | undefined,
  m: Mark[],
): Stage {
  if (coin.height === null) return { kind: "unconfirmed" };
  if (shortest === undefined) return { kind: "fine" };
  const c = confirmations(coin.height, tip);
  if (c >= shortest) return { kind: "open" };
  const passed = m.filter((x) => c >= x.at);
  const next = m.find((x) => c < x.at);
  const last = passed.at(-1);
  if (!last) return { kind: "fine", next };
  if (last.kind === "planned") return { kind: "planned", next };
  return { kind: "alert", n: passed.filter((x) => x.kind === "alert").length, next };
}

const RANK = { unconfirmed: 0, fine: 1, planned: 2, alert: 3, open: 4 } as const;

/** The most urgent of the coins' stages, which the page leads with. */
export function worst(stages: Stage[]): Stage | undefined {
  return stages.reduce<Stage | undefined>((w, s) => {
    if (!w) return s;
    if (RANK[s.kind] !== RANK[w.kind]) return RANK[s.kind] > RANK[w.kind] ? s : w;
    return s.kind === "alert" && w.kind === "alert" && s.n > w.n ? s : w;
  }, undefined);
}

/** The block a relative lock of `blocks` opens at for a coin mined at `height`: its first spend. */
export const opensAt = (height: number, blocks: number) => height + blocks;

/** One derived address: which chain (0 receive, 1 change) and index, or none for a fixed one. */
export type Derived = { address: string; change?: number; index?: number };

/**
 * The address at one position of a descriptor, on a test network. Throws on a descriptor the
 * library cannot read, with its own message.
 */
export function addressAt(descriptor: string, change?: number, index?: number): string {
  return new Output({
    descriptor: withoutChecksum(descriptor),
    network: networks.testnet,
    checksumRequired: false,
    ...(change !== undefined ? { change } : {}),
    ...(index !== undefined ? { index } : {}),
  }).getAddress();
}

/** What an Esplora explorer (mempool.space, mutinynet.com) says about one address. */
type Stats = { chain_stats: { tx_count: number }; mempool_stats: { tx_count: number } };
type Utxo = {
  txid: string;
  vout: number;
  value: number;
  status: { confirmed: boolean; block_height?: number };
};

/**
 * Every coin the descriptor holds, read from an Esplora explorer through `get` (a path such as
 * `/address/<a>`, answered as parsed JSON). A ranged descriptor is scanned on each of its chains
 * until GAP addresses in a row have never been used, up to MAX_INDEX; only a used address is asked
 * for its coins.
 */
export async function scan(
  descriptor: string,
  get: (path: string) => Promise<unknown>,
): Promise<{ coins: Coin[]; addresses: number }> {
  const coins: Coin[] = [];
  let addresses = 0;
  const read = async (address: string) => {
    addresses++;
    const s = (await get(`/address/${address}`)) as Stats;
    const used = s.chain_stats.tx_count + s.mempool_stats.tx_count > 0;
    if (used) {
      const list = (await get(`/address/${address}/utxo`)) as Utxo[];
      for (const u of list)
        coins.push({
          txid: u.txid,
          vout: u.vout,
          value: u.value,
          height: u.status.confirmed ? (u.status.block_height ?? null) : null,
          address,
        });
    }
    return used;
  };
  if (!isRanged(descriptor)) {
    await read(addressAt(descriptor, isMultipath(descriptor) ? 0 : undefined));
  } else {
    for (const change of isMultipath(descriptor) ? [0, 1] : [undefined]) {
      let unused = 0;
      for (let index = 0; index < MAX_INDEX && unused < GAP; index++)
        unused = (await read(addressAt(descriptor, change, index))) ? 0 : unused + 1;
    }
  }
  coins.sort(
    (a, b) => (a.height ?? Number.MAX_SAFE_INTEGER) - (b.height ?? Number.MAX_SAFE_INTEGER),
  );
  return { coins, addresses };
}
