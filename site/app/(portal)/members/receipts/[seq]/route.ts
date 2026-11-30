import { apiViewer } from "@/server/auth/viewer";
import { receiptFor } from "@/server/ledger";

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
  return new Response(`${JSON.stringify(receipt, null, 2)}\n`, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="asylon-receipt-${n}.json"`,
      "cache-control": "private, no-store",
    },
  });
}
