// The public test networks the contract lab and the watch page use, and the lab's store of the
// contracts a visitor built in this browser. Both pages ask the network's explorer directly; nothing
// goes through Asylon.
import type { LabContract } from "./contract";

/** Public test networks with an Esplora explorer (mempool-style API) that answers a browser directly. */
export const CHAINS = {
  mutinynet: {
    label: "Mutinynet",
    note: "a public signet with a block every 30 seconds",
    api: "https://mutinynet.com/api",
    explorer: "https://mutinynet.com",
    faucet: "https://faucet.mutinynet.com",
    seconds: 30,
  },
  signet: {
    label: "Signet",
    note: "Bitcoin's standard test signet, a block about every 10 minutes",
    api: "https://mempool.space/signet/api",
    explorer: "https://mempool.space/signet",
    faucet: "https://signetfaucet.com",
    seconds: 600,
  },
} as const;
export type Chain = keyof typeof CHAINS;
export const isChain = (s: string): s is Chain => Object.hasOwn(CHAINS, s);

/** A contract the lab built, on the network it was built for. */
export type Built = LabContract & { chain: Chain };

const STORE = "asylon-lab-v1";

/** What the lab keeps in this browser: the last network chosen and the contracts built, by id. */
export function loadLab(): { chain?: Chain; built?: Record<string, Built> } {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "{}");
  } catch {
    return {};
  }
}

export function saveLab(v: { chain: Chain; built: Record<string, Built> }) {
  try {
    localStorage.setItem(STORE, JSON.stringify(v));
  } catch {}
}

/** The contracts built in this browser that another page can read: on a known network, with a descriptor. */
export function builtContracts(): Record<string, Built> {
  return Object.fromEntries(
    Object.entries(loadLab().built ?? {}).filter(([, v]) => v && isChain(v.chain) && v.descriptor),
  );
}
