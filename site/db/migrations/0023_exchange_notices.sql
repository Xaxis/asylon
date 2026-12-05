-- Notices for the exchange (site/server/notices.ts): one email to the member who answers an entry
-- once it is recorded, and one reminder if it still waits two days before it lapses. Each is claimed
-- by setting its time first, as the roll notices' are (migration 0018).
--
-- Additive only: two nullable columns. The entries' trigger compares only the fields an entry is
-- made of, so it lets these change.
alter table asylon.exchange_entries add column if not exists told_at timestamptz;
alter table asylon.exchange_entries add column if not exists reminded_at timestamptz;
