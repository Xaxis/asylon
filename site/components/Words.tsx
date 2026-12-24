/**
 * The Bitcoin words a treasury tool uses, each in a sentence, folded away until asked for. A page
 * names only the words it uses, in the order a reader meets them.
 */
const WORDS = {
  sats: ["sats", "The smallest unit of bitcoin: one bitcoin is 100,000,000 sats."],
  "test network": [
    "test network",
    "A copy of Bitcoin whose coins have no value, for trying things out: this site uses Mutinynet and Signet.",
  ],
  faucet: [
    "faucet",
    "A web page that hands out free test coins, so anyone can try a test network without buying anything.",
  ],
  "SegWit and Taproot": [
    "SegWit and Taproot",
    "Two ways Bitcoin can write a contract's rules into an address. SegWit shows every rule when the coin is spent; Taproot shows only the one used.",
  ],
  "assurance contract": [
    "assurance contract",
    "Pledges toward a goal that move only if enough are pledged to reach it. Short of the goal, every pledge stays with its maker.",
  ],
  descriptor: [
    "descriptor",
    "One line of text naming a wallet's keys and the rules for spending from it. Every address of the wallet follows from it. With public keys only, it can watch and check, never spend.",
  ],
  timelock: [
    "timelock",
    "A rule that lets a coin move one way only after a given block or date, or once it has sat unmoved for a number of blocks.",
  ],
  PSBT: [
    "PSBT",
    "A partially signed Bitcoin transaction: the spend as proposed, passed from signer to signer as a file, each adding their signature, until it has enough to be sent.",
  ],
  terms: [
    "terms",
    "The payments a decision allows, one per line, and the most the fee may be. The checker compares a spend with them.",
  ],
  receipt: [
    "receipt",
    "A small file a member keeps for each record of theirs: the record, and what is needed to show it sits in the ledger unchanged.",
  ],
  salt: [
    "salt",
    "A random number kept with a record, so its fingerprint in the public ledger reveals nothing about what it says.",
  ],
  "Merkle tree": [
    "Merkle tree",
    "A way of folding a day's records into one fingerprint, the root, so that any one record can be shown to be inside it without showing the others.",
  ],
  OpenTimestamps: [
    "OpenTimestamps",
    "A free public service that writes a fingerprint into a Bitcoin block, which proves the fingerprint existed by that block's time.",
  ],
  "change address": [
    "change address",
    "An address of the same contract that takes back whatever a spend does not pay out.",
  ],
} as const;

export type Word = keyof typeof WORDS;

export function Words({ words }: { words: Word[] }) {
  return (
    <details className="words" data-words="">
      <summary>What the words mean</summary>
      <dl>
        {words.map((w) => (
          <div key={w}>
            <dt>{WORDS[w][0]}</dt>
            <dd>{WORDS[w][1]}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
