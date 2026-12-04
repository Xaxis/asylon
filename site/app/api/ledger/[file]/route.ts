import { canonicalEnvelopeBytes } from "@orangecheck/stamp-core";
import { otsFile, stampOf } from "@/server/ledger";

export const dynamic = "force-dynamic";

const notFound = () => new Response("Not found", { status: 404 });

/**
 * The public proofs of a ledger batch:
 * - <batch>.ots: the OpenTimestamps proof of its root, for `ots verify -d <root>`.
 * - <batch>.json: the document its OC Stamp signs, byte for byte as signed (the stamp's content.ref).
 * - <batch>.stamp: the OC Stamp envelope (canonical bytes, SPEC section 5), for stamp.ochk.io/v or
 *   stamp-core's verify() with the .json beside it.
 * Public data, so any page may fetch the JSON and the stamp.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const m = /^(\d{4}-\d{2}-\d{2}-\d{4})\.(ots|json|stamp)$/.exec(file);
  const id = m?.[1];
  if (!id) return notFound();
  if (m[2] === "ots") {
    const bytes = await otsFile(id);
    if (!bytes) return notFound();
    return new Response(new Uint8Array(bytes), {
      headers: {
        "content-type": "application/vnd.opentimestamps.v1",
        "content-disposition": `attachment; filename="asylon-ledger-${id}.ots"`,
        "cache-control": "public, max-age=300",
      },
    });
  }
  const stamped = await stampOf(id);
  if (!stamped) return notFound();
  const shared = { "access-control-allow-origin": "*", "x-content-type-options": "nosniff" };
  if (m[2] === "json") {
    // The signed bytes never change, so they may be cached for good.
    return new Response(new TextEncoder().encode(stamped.doc), {
      headers: {
        ...shared,
        "content-type": "application/json",
        "content-disposition": `inline; filename="asylon-ledger-${id}.json"`,
        "cache-control": "public, max-age=31536000, immutable",
      },
    });
  }
  // The envelope's proof is upgraded in place, so it is cached briefly.
  return new Response(new Uint8Array(canonicalEnvelopeBytes(stamped.stamp)), {
    headers: {
      ...shared,
      "content-type": "application/json",
      "content-disposition": `attachment; filename="asylon-ledger-${id}.stamp"`,
      "cache-control": "public, max-age=300",
    },
  });
}
