-- Refresh reminders (research/bitcoin-contracts.md 2.11): a member's own wallet with a relative
-- timelock, such as the inheritance template's, lets another path spend its coins once they sit
-- unmoved for the lock's length, and moving them (a refresh) starts the lock again. The member
-- tells the portal the lock's length and the day the coins last moved, and the portal emails them
-- before it opens, on the treasury's refresh rule scaled to that lock. It keeps nothing that finds
-- the wallet: no address, descriptor or amount. site/server/reminders.ts writes it; the rules are
-- site/lib/reminders.ts; site/server/notices.ts sends the emails.
--
-- Additive only: one new table.
create table if not exists asylon.refresh_reminders (
  id           bigserial   primary key,
  member_id    text        not null references asylon.members (id) on delete cascade,
  -- The member's own name for the wallet, shown in the portal only, never in email.
  label        text        not null check (char_length(label) between 3 and 60),
  -- The lock in blocks: a week at least, at most BIP-68's largest relative lock.
  lock_blocks  integer     not null check (lock_blocks between 1008 and 65535),
  -- The day the coins last moved; a refresh sets it again.
  moved_on     date        not null check (moved_on >= date '2009-01-03'),
  -- How many of this moved_on's reminders have been emailed, and when the next falls due (null once
  -- the last is sent). A refresh puts both back to the start.
  sent         integer     not null default 0 check (sent >= 0),
  next_due_at  timestamptz,
  created_at   timestamptz not null default now(),
  refreshed_at timestamptz
);
create index if not exists refresh_reminders_member on asylon.refresh_reminders (member_id);
create index if not exists refresh_reminders_due on asylon.refresh_reminders (next_due_at)
  where next_due_at is not null;
