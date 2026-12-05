"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { type ActionState, done, failed } from "@/lib/action";
import { parseProposal, parseResponse } from "@/lib/consent";
import { parseSpendForm } from "@/lib/spends";
import { requireViewer } from "@/server/auth/viewer";
import { answerRound, consentRound, openConsentRound, withdrawRound } from "@/server/consent";
import { sendNoticesQuietly } from "@/server/notices";
import { recordSpend } from "@/server/spends";

const roundId = (form: FormData) => {
  const id = Number(form.get("round"));
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};

/**
 * Opens a round on a proposal, parsed at the edge (lib/consent.ts parseProposal), then checked
 * against the proposer, their open rounds and the chain it follows (openConsentRound). On success
 * the member goes to the new proposal's page.
 */
export async function openProposalAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const parsed = parseProposal(form);
  if (!parsed.ok) return failed(parsed.message);
  const out = await openConsentRound(viewer, parsed.proposal);
  if (!out.ok || !out.id) return failed(out.message);
  // The roll hears of it by email once the response has gone (server/notices.ts).
  after(sendNoticesQuietly);
  redirect(`/members/decisions/${out.id}`);
}

/** Gives or changes the member's answer, read against the round's own kind. */
export async function answerAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const id = roundId(form);
  const r = id ? await consentRound(id) : null;
  if (!r) return failed("That proposal does not exist.");
  const parsed = parseResponse(r.kind, form);
  if (!parsed.ok) return failed(parsed.message);
  const out = await answerRound(viewer, r.id, parsed.response, parsed.reason);
  if (!out.ok) return failed(out.message);
  revalidatePath(`/members/decisions/${r.id}`);
  return done(out.message);
}

/** Withdraws an open proposal, for its proposer or the founder. */
export async function withdrawAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const id = roundId(form);
  if (!id) return failed("That proposal does not exist.");
  if (form.get("confirm") !== "on")
    return failed("Tick the box to confirm you are withdrawing it.");
  const out = await withdrawRound(viewer, id);
  if (!out.ok) return failed(out.message);
  // The section with this form goes once the proposal is withdrawn: the page itself says so.
  redirect(`/members/decisions/${id}`);
}

/**
 * Records a spend under an adopted resolution, from its signed PSBT (lib/spends.ts reads the form,
 * server/spends.ts reads the PSBT against the terms and writes it).
 */
export async function recordSpendAction(_prev: ActionState, form: FormData): Promise<ActionState> {
  const viewer = await requireViewer();
  const parsed = await parseSpendForm(form);
  if (!parsed.ok) return failed(parsed.message);
  const out = await recordSpend(viewer, parsed.round, parsed.network, parsed.psbt);
  if (!out.ok) return failed(out.message);
  revalidatePath(`/members/decisions/${parsed.round}`);
  revalidatePath(`/ledger/decisions/${parsed.round}`);
  return done(out.message);
}
