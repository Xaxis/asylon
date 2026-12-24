-- Messages between a member and the stewards: one conversation a member, which either side may
-- start. A member who signed in with orangecheck and gave no email address had no private way to
-- reach the stewards, and the stewards none to reach them but a notice to everyone. The portal
-- shows the conversation to the member and to every steward; an email, when the member has an
-- address, says only that something waits, never what it says. site/server/messages.ts writes it;
-- it opens only once the privacy notice that names it is in force (lib/messages.ts).
--
-- Additive only: one new table.
create table if not exists asylon.messages (
  id          bigserial   primary key,
  -- The member whose conversation with the stewards this is; it goes with their account.
  member_id   text        not null references asylon.members (id) on delete cascade,
  -- Who wrote it: the member, or a steward on behalf of the stewards.
  from_member boolean     not null,
  -- The steward who wrote it; kept as no one if that steward's account is deleted.
  steward_id  text        references asylon.members (id) on delete set null,
  body        text        not null check (char_length(body) between 1 and 4000),
  created_at  timestamptz not null default now(),
  -- When the other side first opened it: any steward, for the member's; the member, for a steward's.
  read_at     timestamptz,
  -- A member's own message names no steward.
  check (not from_member or steward_id is null)
);
create index if not exists messages_member on asylon.messages (member_id, created_at);
create index if not exists messages_unread on asylon.messages (member_id)
  where read_at is null;
