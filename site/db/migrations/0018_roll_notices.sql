-- Notices to a roll (site/server/notices.ts, the texts site/lib/notices.ts): one email to each member
-- on a round's roll when it opens, and one reminder near its close to whoever has not answered.
-- Additive only: four nullable columns, so code running before this migration keeps working after it.
--
-- A notice is claimed by setting its column before the mail is sent, and released if the send
-- fails, so two runs at once never send one twice. A round already open when this runs has its roll
-- told then, as a round opened after it would.

alter table asylon.consent_electors add column if not exists told_at timestamptz;
alter table asylon.consent_electors add column if not exists reminded_at timestamptz;
alter table asylon.vote_electors add column if not exists told_at timestamptz;
alter table asylon.vote_electors add column if not exists reminded_at timestamptz;

