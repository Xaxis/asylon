"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { type ActionState, done, failed, firstIssue } from "@/lib/action";
import { proposalId, proposalInput } from "@/lib/proposals";
import { requireViewer } from "@/server/auth/viewer";
import { propose, withdraw } from "@/server/proposals";

const num = (v: FormDataEntryValue | null) =>
  typeof v === "string" && v.trim() !== "" ? Number(v.trim()) : undefined;
const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

/** The form holds up to three source rows; a row left empty is no source. */
function sourcesOf(form: FormData) {
  const urls = form.getAll("source_url").map(text);
  const says = form.getAll("source_says").map(text);
  return urls
    .map((url, i) => ({ url: url.trim(), says: (says[i] ?? "").trim() }))
    .filter((s) => s.url || s.says);
}

export async function proposePlace(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const parsed = proposalInput.safeParse({
    name: text(form.get("name")),
    lat: num(form.get("lat")),
    lon: num(form.get("lon")),
    country: text(form.get("country")),
    why: text(form.get("why")),
    sources: sourcesOf(form),
  });
  if (!parsed.success) return failed(firstIssue(parsed.error));
  const out = await propose(viewer, parsed.data);
  if (!out.ok) return failed(out.reason);
  revalidatePath("/members/places");
  return done(`Proposed "${out.value.name}". It is waiting for the founder.`);
}

export async function withdrawPlace(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const id = proposalId.safeParse(form.get("id"));
  if (!id.success) return failed("That is not one of your proposals.");
  if (form.get("confirm") !== "on") return failed("Tick the box to withdraw it.");
  const why = z
    .string()
    .max(1000)
    .catch("")
    .parse(form.get("why") ?? "");
  const out = await withdraw(viewer, id.data, why);
  if (!out.ok) return failed(out.reason);
  revalidatePath("/members/places");
  return done(`Withdrew "${out.value.name}".`);
}
