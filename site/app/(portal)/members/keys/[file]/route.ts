import { createAttestationEnvelope } from "@orangecheck/sdk/canonical";
import { attestationId, isAttestation } from "@/lib/attest";
import { signatureFormat } from "@/lib/signature";
import { apiViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";

export const dynamic = "force-dynamic";

/**
 * /members/keys/<attestation id>.json: a member's own key proof as an OC Attest JSON envelope
 * (SPEC §5.3), for them to keep or show. Only the message and the signature are signed; the rest
 * copies what the message says. The envelope leaves out verification_url: the attestation is not
 * published, so a lookup by id would find nothing.
 */
export async function GET(req: Request, { params }: { params: Promise<{ file: string }> }) {
  const viewer = await apiViewer(req);
  if (viewer instanceof Response) return viewer;
  const id = /^([0-9a-f]{64})\.json$/.exec((await params).file)?.[1];
  if (!id) return new Response("Not found", { status: 404 });
  const keys = await pg()<{ address: string; challenge: string; signature: string }[]>`
    select address, challenge, signature from asylon.keys
     where member_id = ${viewer.memberId} and revoked_at is null`;
  const key = keys.find((k) => isAttestation(k.challenge) && attestationId(k.challenge) === id);
  if (!key) return new Response("Not found", { status: 404 });
  const scheme = signatureFormat(key.signature) === "legacy" ? "legacy" : "bip322";
  const { verification_url: _unpublished, ...envelope } = await createAttestationEnvelope(
    key.challenge,
    key.signature,
    scheme,
    key.address,
    [],
  );
  return new Response(`${JSON.stringify(envelope, null, 2)}\n`, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="asylon-key-${id.slice(0, 12)}.json"`,
      "cache-control": "private, no-store",
    },
  });
}
