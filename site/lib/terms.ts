// Spend terms: what a resolution lets a treasury spend do, one term per line, "Pay 40,000 sats to
// <address>" for each payment and one "Fee at most 1,000 sats". The spend checker (lib/check.ts)
// reads a PSBT against them in the visitor's browser; a decision by consent can carry them
// (lib/consent.ts), so the register holds their hash and a signer checks a spend against what the
// circle adopted. Test networks only, as the public checker is.
import * as ecc from "@bitcoinerlab/secp256k1";
import { address as baddress, crypto as bcrypto, initEccLib, networks } from "bitcoinjs-lib";

// A Taproot address is checked as a point on the curve, which bitcoinjs does only with this.
initEccLib(ecc);

/** The amounts a payment term may name: up to every bitcoin there will be. */
const MAX_SATS = 21_000_000 * 100_000_000;

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
const amount = (s: string) => Number(s.replace(/[,_]/g, ""));

/** SHA-256 of terms' canonical text, as the checker shows it and the register holds it. */
export const termsHash = (text: string) => hex(bcrypto.sha256(new TextEncoder().encode(text)));

/** What a spend may do, as the resolution adopted it: these payments, and at most this fee. */
export type Terms = { pays: { address: string; sats: number; script: string }[]; feeMax: number };
export type TermsRead =
  | { ok: true; terms: Terms; text: string; hash: string }
  | { ok: false; error: string };

/** An address on a test network (testnet and signet, or regtest), or why not. */
function testScript(address: string): Uint8Array | string {
  for (const n of [networks.testnet, networks.regtest])
    try {
      return baddress.toOutputScript(address, n);
    } catch {}
  return /^(bc1|[13])/i.test(address)
    ? `${address} is a mainnet address. Spend terms are read on test networks only, as the checker reads them.`
    : `${address} is not an address on a test network.`;
}

/**
 * The terms, one per line. Their canonical text, the same terms however they were spaced or
 * punctuated, is what the hash covers.
 */
export function readTerms(input: string): TermsRead {
  const pays: Terms["pays"] = [];
  let feeMax: number | undefined;
  for (const [i, raw] of input.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line) continue;
    const pay = /^pay\s+(\d[\d,_]*)\s+sats?\s+to\s+(\S+?)\.?$/i.exec(line);
    const fee = /^fee\s+at\s+most\s+(\d[\d,_]*)\s+sats?\.?$/i.exec(line);
    if (pay) {
      const n = amount(pay[1] as string);
      const raw = pay[2] as string;
      const address = /^(tb1|bcrt1)/i.test(raw) ? raw.toLowerCase() : raw;
      const script = testScript(address);
      if (typeof script === "string") return { ok: false, error: `Line ${i + 1}: ${script}` };
      if (!(n >= 1 && n <= MAX_SATS && Number.isInteger(n)))
        return { ok: false, error: `Line ${i + 1} pays an amount no transaction can.` };
      if (pays.some((p) => p.address === address))
        return {
          ok: false,
          error: `Line ${i + 1} pays ${address} a second time. Write one line for each address.`,
        };
      pays.push({ address, sats: n, script: hex(script) });
    } else if (fee) {
      if (feeMax !== undefined)
        return { ok: false, error: `Line ${i + 1} sets the fee cap a second time.` };
      feeMax = amount(fee[1] as string);
    } else
      return {
        ok: false,
        error: `Line ${i + 1} is not a term this page reads. Write "Pay 40,000 sats to <address>" or "Fee at most 1,000 sats".`,
      };
  }
  if (feeMax === undefined)
    return {
      ok: false,
      error:
        'The terms need a fee cap, a line such as "Fee at most 1,000 sats": without one, a spend could pay any fee.',
    };
  const text = [
    ...pays.map((p) => `Pay ${p.sats} sats to ${p.address}`),
    `Fee at most ${feeMax} sats`,
  ].join("\n");
  return {
    ok: true,
    terms: { pays, feeMax },
    text,
    hash: termsHash(text),
  };
}
