import { apiViewer } from "@/server/auth/viewer";
import { answerForEntry } from "@/server/consent";
import { receiptFor } from "@/server/ledger";
import { signedPledgeText } from "@/server/pledges";
import { ballotForEntry } from "@/server/vote";

export const dynamic = "force-dynamic";

/** /members/receipts/<seq>: the member's receipt for one ledger entry, as a JSON file. */
export async function GET(req: Request, { params }: { params: Promise<{ seq: string }> }) {
  const viewer = await apiViewer(req);
  if (viewer instanceof Response) return viewer;
  const { seq } = await params;
  const n = Number(seq.replace(/\.json$/, ""));
  if (!Number.isSafeInteger(n) || n <= 0) return new Response("Not found", { status: 404 });
  const receipt = await receiptFor(viewer.memberId, n);
  if (!receipt) return new Response("Not found", { status: 404 });
  // A ballot's receipt also carries the ballot and its own salt, which only its voter holds, so they
  // can show anyone that the hash in the record, and the leaf on the round's public page, is theirs.
  const ballot = receipt.kind === "ballot" ? await ballotForEntry(viewer.memberId, n) : null;
  // A signed pledge's receipt carries the text the key signed, which the record holds only by hash.
  const pledgeText =
    receipt.kind === "pledge" && typeof receipt.record.key_signature === "string"
      ? await signedPledgeText(viewer.memberId, String(receipt.record.pledge))
      : null;
  // An answer's receipt carries the answer, its reason and its salt, which rebuild the record's hash.
  const answer = receipt.kind === "response" ? await answerForEntry(viewer.memberId, n) : null;
  const body =
    receipt.kind === "response"
      ? {
          ...receipt,
          answer: answer ?? null,
          how_to_check_the_answer: answer
            ? `The record's response_sha256 is SHA-256 of the canonical JSON of {"reason": answer.reason, "response": answer.response, "round": answer.round, "salt": answer.salt} (keys sorted, no spaces, as the ledger hashes records). The proposal's page at https://asylon.space/ledger/decisions/${answer.round} gives its count once it closes.`
            : "This answer was changed later: the newer one is the one counted, and has its own receipt.",
        }
      : receipt.kind !== "ballot"
        ? pledgeText
          ? {
              ...receipt,
              pledge: { statement: pledgeText },
              how_to_check_the_pledge:
                "The pledge is signed with a key: pledge.statement is the exact text signed (the record's statement_sha256 is its SHA-256), and the record's key_signature is a BIP-322 signature of it by key_address, which any BIP-322 verifier checks. The text names the amount and the conditions the record holds, and says the pledge binds no one.",
            }
          : receipt
        : {
            ...receipt,
            ballot: ballot ?? null,
            how_to_check_the_ballot: ballot
              ? `The record's ballot_sha256 is SHA-256 of the canonical JSON of {"ranking": ballot.ranking, "round": ballot.round, "salt": ballot.salt} (keys sorted, no spaces, as the ledger hashes records). The round's page at https://asylon.space/location/vote/${ballot.round} lists this receipt's leaf among the ballots counted once the round closes, and its count can be checked against the ballots voters choose to show.${ballot.statement ? " The ballot is also signed with a key: ballot.statement is the exact text signed (the record's statement_sha256 is its SHA-256), and the record's key_signature is a BIP-322 signature of it by key_address, which any BIP-322 verifier checks. The text names every region with its id and the salt, so it rebuilds ballot_sha256 by itself." : ""}`
              : "This version of the ballot was changed later: the newer one is the one counted, and has its own receipt.",
          };
  return new Response(`${JSON.stringify(body, null, 2)}\n`, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="asylon-receipt-${n}.json"`,
      "cache-control": "private, no-store",
    },
  });
}
