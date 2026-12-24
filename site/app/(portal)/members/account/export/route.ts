import { apiViewer } from "@/server/auth/viewer";
import { myAnswers, myProposals } from "@/server/consent";
import { pg } from "@/server/db";
import { myExchangeRecords } from "@/server/exchange";
import { myMessageRecords } from "@/server/messages";
import { myParcelRecords } from "@/server/parcel-checks";
import { myReminderRecords } from "@/server/reminders";
import { mySpends } from "@/server/spends";
import { myBallots } from "@/server/vote";

export const dynamic = "force-dynamic";

/** Everything Asylon holds about the member, as one JSON file. */
export async function GET(req: Request) {
  const viewer = await apiViewer(req);
  if (viewer instanceof Response) return viewer;
  const id = viewer.memberId;
  const [member] = await pg()`select * from asylon.members where id = ${id}`;
  const out = {
    format: "asylon-export/1",
    exported_at: new Date().toISOString(),
    member,
    stage_history:
      await pg()`select from_stage, to_stage, at, note, criterion from asylon.stage_history where member_id = ${id} order by at`,
    skills:
      await pg()`select skill_id, level from asylon.member_skills where member_id = ${id} order by skill_id`,
    checklist:
      await pg()`select item_id, done_at from asylon.checklist where member_id = ${id} order by done_at`,
    // Steps a steward recorded, and applications with what passed on each (never which steward).
    steps_recorded:
      await pg()`select mark, at, note from asylon.member_marks where member_id = ${id} order by at`,
    applications:
      await pg()`select id, from_stage, stage, answers, status, created_at, updated_at, decided_at,
                        criterion, decision_note, reconsiders
                   from asylon.applications where member_id = ${id} order by created_at`,
    application_events: await pg()`
      select e.application_id, e.at, e.role, e.kind, e.message
        from asylon.application_events e join asylon.applications a on a.id = e.application_id
       where a.member_id = ${id} order by e.at, e.id`,
    pledges: await pg()`select * from asylon.pledges where member_id = ${id} order by created_at`,
    keys: await pg()`select address, network, label, challenge, signature, verified_at, revoked_at from asylon.keys where member_id = ${id}`,
    signatures:
      await pg()`select * from asylon.signatures where member_id = ${id} order by signed_at`,
    ledger_entries:
      await pg()`select seq, kind, record, salt, leaf, batch_id, created_at from asylon.ledger_entries where member_id = ${id} order by seq`,
    sessions:
      await pg()`select created_at, seen_at, user_agent, ip_prefix from asylon.sessions where member_id = ${id}`,
    // A token's name, scopes and dates; never its hash.
    access_tokens:
      await pg()`select name, scopes, created_at, last_used_at, expires_at, revoked_at, revoked_why from asylon.access_tokens where member_id = ${id} order by created_at`,
    // Apps the member approved by signing in, until the daily sweep: never the code or its hash.
    app_approvals:
      await pg()`select client_name, redirect_uri, scopes, days, token_name, created_at, used_at from asylon.oauth_codes where member_id = ${id} order by created_at`,
    proposals:
      await pg()`select id, name, lat, lon, country, why, sources, status, public_reason, decided_at, decision_note, region_id, created_at, updated_at from asylon.proposals where proposer_id = ${id} order by created_at`,
    audit_log:
      await pg()`select at, action, detail from asylon.audit_log where actor = ${viewer.actor} order by at`,
    // The member's own ballot in each round, as last cast: only they ever see it.
    ballots: await myBallots(id),
    // The proposals the member brought to the circle, and their own answers with each salt.
    decision_proposals: await myProposals(id),
    decision_answers: await myAnswers(id),
    // The treasury spends the member recorded under a resolution: the dossier's rows.
    treasury_spends: await mySpends(id),
    parcel_checks: await myParcelRecords(id),
    exchange: await myExchangeRecords(id),
    refresh_reminders: await myReminderRecords(id),
    messages: await myMessageRecords(id),
  };
  return new Response(`${JSON.stringify(out, null, 2)}\n`, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="asylon-export-${new Date().toISOString().slice(0, 10)}.json"`,
      "cache-control": "private, no-store",
    },
  });
}
