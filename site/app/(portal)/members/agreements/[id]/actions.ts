"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type ActionState, failed } from "@/lib/action";
import { signatureStatement } from "@/lib/register";
import { signatureFormat, VERIFIER } from "@/lib/signature";
import { audit } from "@/server/audit";
import { requireViewer } from "@/server/auth/viewer";
import { pg } from "@/server/db";
import { checkKeySignature, keyFromForm, NOT_YOUR_KEY } from "@/server/key-sign";
import { appendEntry } from "@/server/ledger";
import { maybePromote, newId } from "@/server/members";
import { keyHolder, notCountedMessage } from "@/server/oc/key-holder";
import { latestDoc } from "@/server/register";

const DAY_MS = 24 * 3600 * 1000;

export async function signDocument(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const id = String(form.get("doc_id") ?? "");
  const doc = await latestDoc(id);
  if (!doc) return failed("That document doesn't exist.");
  if (
    String(form.get("doc_sha256")) !== doc.sha256 ||
    Number(form.get("doc_version")) !== doc.version
  ) {
    return failed(
      "A newer version was published while you were reading. Reload the page to read it.",
    );
  }
  if (form.get("agree") !== "on") return failed("Tick the box to say you have read it and agree.");
  const name = String(form.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 120) return failed("Type your full name to sign.");
  const at = String(form.get("at") ?? "");
  const t = Date.parse(at);
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}Z$/.test(at) ||
    !(t > Date.now() - DAY_MS && t < Date.now() + 5 * 60_000)
  ) {
    return failed("This signing page is more than a day old. Reload it and sign again.");
  }
  const statement = signatureStatement({
    id: doc.id,
    version: doc.version,
    title: doc.title,
    sha256: doc.sha256,
    name,
    memberId: viewer.memberId,
    at,
  });

  const parsedKey = keyFromForm(form, "or choose to sign without a key.");
  if (!parsedKey.ok) return failed(parsedKey.message);
  const key = parsedKey.key;
  const address = key?.address ?? "";
  const keySig = key?.signature ?? "";
  if (key) {
    const holder = await keyHolder("agreement", key.address);
    if (!holder.counts) return failed(notCountedMessage(holder.why, "agreement"));
  }

  const sigId = newId("s");
  try {
    const refused = await pg().begin(async (tx) => {
      if (key) {
        const signed = await checkKeySignature(tx, viewer.memberId, key, statement);
        if (signed === "not_your_key") return NOT_YOUR_KEY;
        if (signed === "bad_signature")
          return "That signature doesn't match the statement and address. Sign the statement exactly as shown, including your name.";
      }
      await tx`
        insert into asylon.signatures (id, member_id, doc_id, doc_version, doc_sha256, signed_name, statement, key_address, key_signature)
        values (${sigId}, ${viewer.memberId}, ${doc.id}, ${doc.version}, ${doc.sha256}, ${name}, ${statement}, ${address || null}, ${keySig || null})`;
      await appendEntry(tx, {
        kind: "signature",
        refId: sigId,
        memberId: viewer.memberId,
        record: {
          type: "signature",
          doc: doc.id,
          version: doc.version,
          doc_sha256: doc.sha256,
          member: viewer.memberId,
          name,
          statement_sha256: createHash("sha256").update(statement, "utf8").digest("hex"),
          key_address: address || null,
          key_signature: keySig || null,
          signature_format: keySig ? signatureFormat(keySig) : null,
          verifier: keySig ? VERIFIER : null,
          at,
        },
      });
      return null;
    });
    if (refused) return failed(refused);
  } catch (e) {
    if (String((e as { code?: string }).code) === "23505")
      return failed("You have already signed this version.");
    throw e;
  }
  await audit({
    actor: viewer.actor,
    action: "agreement.signed",
    detail: { doc: doc.id, version: doc.version, key: Boolean(address) },
  });
  const promoted = await maybePromote(viewer.memberId);
  revalidatePath("/members", "layout");
  redirect(`/members/agreements/${doc.id}?signed=${promoted ? "promoted" : "1"}`);
}
