-- The founder's settings: how the regions are ranked, a region chosen outright, the planned
-- village size. Every change is a new row and no row is ever changed, so the record says what was
-- in force when, set by whom and why. A key's current value is its latest row; a null value puts
-- it back to the published default.
create table if not exists asylon.settings_versions (
  id     bigserial   primary key,
  key    text        not null check (key in ('location.ranking', 'location.pin', 'plan.people')),
  value  jsonb,
  reason text        not null check (length(btrim(reason)) between 3 and 500),
  set_at timestamptz not null default now(),
  -- The member who saved it, and in what role. Not a foreign key: the record outlives the account.
  set_by      text not null,
  set_by_role text not null check (set_by_role in ('admin', 'steward'))
);
create index if not exists settings_versions_key on asylon.settings_versions (key, id desc);

-- Append-only: a version, once written, is never changed.
create or replace function asylon.settings_versions_frozen() returns trigger
  language plpgsql as $$
begin
  raise exception 'asylon.settings_versions is append-only: save a new version instead';
end $$;
drop trigger if exists settings_versions_frozen on asylon.settings_versions;
create trigger settings_versions_frozen before update on asylon.settings_versions
  for each row execute function asylon.settings_versions_frozen();

-- Each saved setting goes on the ledger. The allowed kinds only grow: every row the old check
-- allowed, this one allows too.
alter table asylon.ledger_entries drop constraint if exists ledger_entries_kind_check;
alter table asylon.ledger_entries add constraint ledger_entries_kind_check
  check (kind in ('signature', 'signature_withdrawn', 'key', 'key_revoked', 'pledge', 'pledge_withdrawn', 'stage', 'document', 'steward', 'setting'));
