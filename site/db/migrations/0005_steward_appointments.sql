-- Stewards the admin appoints, beside the addresses in OWNER_EMAILS. Stewards are elected and change
-- (charter, section 5), so every appointment is kept: removing a steward closes the row
-- (removed_at), it never deletes it, and the record says who was a steward when.
create table if not exists asylon.steward_appointments (
  id           bigserial   primary key,
  member_id    text        not null references asylon.members (id) on delete cascade,
  appointed_at timestamptz not null default now(),
  appointed_by text        not null,
  note         text        not null default '' check (length(note) <= 500),
  removed_at   timestamptz,
  removed_by   text,
  removal_note text        not null default '' check (length(removal_note) <= 500)
);
-- At most one open appointment a member.
create unique index if not exists steward_appointments_open
  on asylon.steward_appointments (member_id) where removed_at is null;

-- Appointing or removing a steward goes on the ledger, like a stage change. The allowed kinds only
-- grow: every row the old check allowed, this one allows too.
alter table asylon.ledger_entries drop constraint if exists ledger_entries_kind_check;
alter table asylon.ledger_entries add constraint ledger_entries_kind_check
  check (kind in ('signature', 'signature_withdrawn', 'key', 'key_revoked', 'pledge', 'pledge_withdrawn', 'stage', 'document', 'steward'));
