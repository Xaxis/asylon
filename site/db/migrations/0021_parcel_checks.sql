-- Parcel checks (the roadmap's Phase 1): the founding circle shortlists two or three of the farms
-- for sale in the region in force (data/parcel-candidates.json) and records what each check on
-- them finds: a measurement against one of the plan's thresholds (model/src/parcel.ts), or a
-- written check such as the title study, each with the SHA-256 of the document that shows it.
-- site/server/parcel-checks.ts writes both; only the circle and the founder read them, since what
-- a test finds bears on a price.
--
-- Additive only: two new tables, their triggers, and the ledger's kinds widened so that every row
-- allowed before is still allowed.

create table if not exists asylon.parcel_shortlist (
  id             bigserial   primary key,
  -- The farm's id in data/parcel-candidates.json.
  parcel         text        not null check (parcel ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  reason         text        not null check (char_length(reason) between 10 and 2000),
  -- Who put it on, and who took it off. Erasing an account leaves the record, and only this link goes.
  added_by       text        references asylon.members (id) on delete set null,
  added_at       timestamptz not null default now(),
  added_seq      bigint      not null,
  dropped_reason text        check (dropped_reason is null or char_length(dropped_reason) between 10 and 2000),
  dropped_by     text        references asylon.members (id) on delete set null,
  dropped_at     timestamptz,
  dropped_seq    bigint,
  check ((dropped_at is null) = (dropped_reason is null)),
  check ((dropped_at is null) = (dropped_seq is null)),
  check (dropped_by is null or dropped_at is not null)
);
-- A farm is on the shortlist at most once at a time; once dropped it may come back as a new row.
create unique index if not exists parcel_shortlist_active
  on asylon.parcel_shortlist (parcel) where dropped_at is null;

create table if not exists asylon.parcel_findings (
  id              bigserial   primary key,
  parcel          text        not null check (parcel ~ '^[a-z0-9][a-z0-9-]{0,79}$'),
  -- A threshold's id (model/src/parcel.ts PARCEL_NEED_IDS) or a written check's (lib/parcel-checks.ts).
  item            text        not null check (item ~ '^[a-z_]{1,32}$'),
  -- A measurement: the amount, in the threshold's unit as the plan states it.
  value           double precision check (value is null or (value >= 0 and value < 1e12)),
  unit            text        check (unit is null or char_length(unit) between 1 and 16),
  -- A written check: what the document found.
  outcome         text        check (outcome in ('clear', 'problem')),
  -- How it was found: who measured or wrote it, how, and when.
  note            text        not null check (char_length(note) between 10 and 2000),
  -- SHA-256 of the report, letter or study, taken in the recorder's browser; the file stays with them.
  evidence_sha256 text        not null check (evidence_sha256 ~ '^[0-9a-f]{64}$'),
  recorded_by     text        references asylon.members (id) on delete set null,
  recorded_at     timestamptz not null default now(),
  ledger_seq      bigint      not null,
  check ((value is null) <> (outcome is null)),
  check ((value is null) = (unit is null))
);
create index if not exists parcel_findings_parcel
  on asylon.parcel_findings (parcel, item, recorded_at);

-- A shortlisting is never changed, only dropped once; erasing an account clears only its link.
create or replace function asylon.parcel_shortlist_guard() returns trigger
  language plpgsql as $$
begin
  if (new.id, new.parcel, new.reason, new.added_at, new.added_seq)
     is distinct from (old.id, old.parcel, old.reason, old.added_at, old.added_seq)
     or (new.added_by is distinct from old.added_by and new.added_by is not null) then
    raise exception 'asylon.parcel_shortlist: a shortlisting is never changed, only dropped';
  end if;
  if old.dropped_at is not null
     and ((new.dropped_at, new.dropped_reason, new.dropped_seq)
          is distinct from (old.dropped_at, old.dropped_reason, old.dropped_seq)
          or (new.dropped_by is distinct from old.dropped_by and new.dropped_by is not null)) then
    raise exception 'asylon.parcel_shortlist: a dropped farm stays dropped';
  end if;
  return new;
end $$;
drop trigger if exists parcel_shortlist_guard on asylon.parcel_shortlist;
create trigger parcel_shortlist_guard before update on asylon.parcel_shortlist
  for each row execute function asylon.parcel_shortlist_guard();

-- A finding is recorded only for a farm on the shortlist now, and never changed after: a new
-- measurement is a new row, and only the link to an erased account goes.
create or replace function asylon.parcel_findings_guard() returns trigger
  language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if not exists (select 1 from asylon.parcel_shortlist
                    where parcel = new.parcel and dropped_at is null) then
      raise exception 'asylon.parcel_findings: % is not on the shortlist', new.parcel;
    end if;
    return new;
  end if;
  if new.recorded_by is null and old.recorded_by is not null
     and (new.id, new.parcel, new.item, new.value, new.unit, new.outcome, new.note,
          new.evidence_sha256, new.recorded_at, new.ledger_seq)
         is not distinct from
         (old.id, old.parcel, old.item, old.value, old.unit, old.outcome, old.note,
          old.evidence_sha256, old.recorded_at, old.ledger_seq) then
    return new;
  end if;
  raise exception 'asylon.parcel_findings: a recorded finding is never changed';
end $$;
drop trigger if exists parcel_findings_guard on asylon.parcel_findings;
create trigger parcel_findings_guard before insert or update on asylon.parcel_findings
  for each row execute function asylon.parcel_findings_guard();

alter table asylon.ledger_entries drop constraint if exists ledger_entries_kind_check;
alter table asylon.ledger_entries add constraint ledger_entries_kind_check
  check (kind in ('signature', 'signature_withdrawn', 'key', 'key_revoked', 'pledge', 'pledge_withdrawn', 'stage', 'document', 'steward', 'setting', 'ballot', 'vote', 'consent', 'response', 'spend', 'parcel'));
