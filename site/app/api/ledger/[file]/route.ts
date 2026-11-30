import { otsFile } from "@/server/ledger";

export const dynamic = "force-dynamic";

/** /api/ledger/<batch>.ots: the batch's OpenTimestamps proof, for `ots verify -d <root>`. */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const m = /^(\d{4}-\d{2}-\d{2}-\d{4})\.ots$/.exec(file);
  if (!m?.[1]) return new Response("Not found", { status: 404 });
  const bytes = await otsFile(m[1]);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "content-type": "application/vnd.opentimestamps.v1",
      "content-disposition": `attachment; filename="asylon-ledger-${m[1]}.ots"`,
      "cache-control": "public, max-age=300",
    },
  });
}
