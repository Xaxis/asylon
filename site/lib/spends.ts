// The spend dossier's edges (server/spends.ts records; lib/check.ts readRecord reads the PSBT): which
// test networks a spend may be on, where an explorer shows it, and the recording form read at the
// edge. Pure, for the portal's form, the public record and the tests.

export const NETWORKS = ["signet", "testnet4", "testnet", "regtest"] as const;
export type Network = (typeof NETWORKS)[number];

export const NETWORK_LABEL: Record<Network, string> = {
  signet: "Signet",
  testnet4: "Testnet4",
  testnet: "Testnet3",
  regtest: "Regtest (a private node)",
};

/** Where anyone can see the transaction, on a network a public explorer shows; none for regtest. */
export function explorerUrl(network: Network, txid: string): string | null {
  if (network === "regtest") return null;
  const path = network === "testnet" ? "testnet" : network;
  return `https://mempool.space/${path}/tx/${txid}`;
}

/** The largest PSBT the form takes, in bytes: a treasury spend of many coins is well under it. */
export const PSBT_MAX = 200_000;

/** What the recorder confirms: the register reads only what the PSBT shows on its own. */
export const ATTESTATION =
  "I read this spend in the spend checker against the treasury's contract: it named no difference, and every coin has the signatures it needs.";

/** The recording form, read at the edge: the PSBT pasted or as a file, its network, the attestation. */
export async function parseSpendForm(
  form: Pick<FormData, "get">,
): Promise<
  | { ok: true; round: number; network: Network; psbt: string | Uint8Array }
  | { ok: false; message: string }
> {
  const round = Number(form.get("round"));
  if (!Number.isSafeInteger(round) || round <= 0)
    return { ok: false, message: "That proposal does not exist." };
  const network = String(form.get("network") ?? "");
  if (!(NETWORKS as readonly string[]).includes(network))
    return { ok: false, message: "Choose the test network the spend is on." };
  if (form.get("attest") !== "on")
    return {
      ok: false,
      message:
        "Tick the box once the spend checker has read this spend against the treasury's contract.",
    };
  const file = form.get("file");
  let psbt: string | Uint8Array = String(form.get("psbt") ?? "").trim();
  if (file && typeof file === "object" && "arrayBuffer" in file && file.size > 0) {
    if (file.size > PSBT_MAX) return { ok: false, message: "That file is too large for a PSBT." };
    psbt = new Uint8Array(await file.arrayBuffer());
  }
  if (!psbt.length) return { ok: false, message: "Paste the signed PSBT, or open its file." };
  if (psbt.length > PSBT_MAX) return { ok: false, message: "That is too long for a PSBT." };
  return { ok: true, round, network: network as Network, psbt };
}
