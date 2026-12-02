"use server";

import { revalidatePath } from "next/cache";
import { type ActionState, done, failed } from "@/lib/action";
import { ROOT } from "@/lib/repo";
import { audit } from "@/server/audit";
import { requireAdmin } from "@/server/auth/viewer";
import { withClient } from "@/server/db";
import { ChangedAfterPublishing, publishVersion, readRegister } from "@/server/documents";

/** Publishes one version of a Register document, as scripts/publish-documents.ts would. */
export async function publishDocument(_prev: ActionState, form: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = String(form.get("id") ?? "");
  const version = Number(form.get("version"));
  const doc = readRegister(ROOT).find((d) => d.id === id && d.version === version);
  if (!doc) return failed("There is no such version in agreements/.");
  if (form.get("final") !== "on")
    return failed("Confirm that this text is final: a published version never changes.");
  let added: boolean;
  try {
    added = await withClient((c) => publishVersion(c, doc));
  } catch (e) {
    if (e instanceof ChangedAfterPublishing) return failed(e.message);
    throw e;
  }
  if (!added) return done(`${doc.title} v${doc.version} was already published, unchanged.`);
  await audit({
    actor: admin.actor,
    action: "admin.document_published",
    detail: { id: doc.id, version: doc.version, sha256: doc.sha256 },
  });
  revalidatePath("/members", "layout");
  return done(
    `Published ${doc.title}, version ${doc.version}. Its hash joins the ledger's next batch.`,
  );
}
