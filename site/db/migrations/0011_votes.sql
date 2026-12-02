-- The founding circle's vote on where the village goes (site/server/vote.ts). Additive only: three
-- new tables and their triggers, and two check constraints widened so that every row they allowed
-- before they still allow. Nothing existing is rewritten, and code running before this migration
-- keeps working after it.
--
-- A round puts a shortlist of regions to the members. The roll (who may vote with effect) is fixed
-- when the round is opened: every member then at candidate, founding or resident. Each member has
-- at most one ballot a round and may change it until the round closes. The count is the Schulze
-- method (model/src/schulze.ts), frozen into the round when it closes, with the turnout that says
-- whether it binds.

-- A round. Its number is its id, 1, 2, 3 and so on. The shortlist and the dates are fixed when it
-- opens; the close writes the count once and never again (the trigger below).
create table if not exists asylon.vote_rounds (
  id          integer     primary key check (id > 0),
  -- Region ids, in the research's order, which breaks a tie in the count.
  shortlist   jsonb       not null
              check (jsonb_typeof(shortlist) = 'array' and jsonb_array_length(shortlist) between 3 and 60),
  opens_at    timestamptz not null,
  closes_at   timestamptz not null,
  created_at  timestamptz not null default now(),
  -- The founder's member id. Not a foreign key: the record outlives the account.
  opened_by   text        not null,
  closed_at   timestamptz,
  -- The count as published: both matrices, the order, the turnout, the ballots' ledger leaves.
  result      jsonb,
  binding     boolean,
  -- The settings version a binding result wrote (asylon.settings_versions.id), if it wrote one.
  pin_version bigint,
  check (closes_at > opens_at),
  check ((closed_at is null) = (result is null) and (closed_at is null) = (binding is null))
);
-- One round at a time: two open rounds could each bind a different choice.
create unique index if not exists vote_rounds_one_open on asylon.vote_rounds ((true))
  where closed_at is null;

create or replace function asylon.vote_rounds_frozen() returns trigger
  language plpgsql as $$
begin
  if old.closed_at is not null then
    raise exception 'asylon.vote_rounds: a closed round is never changed';
  end if;
  if new.id <> old.id or new.shortlist is distinct from old.shortlist
     or new.opens_at is distinct from old.opens_at or new.closes_at is distinct from old.closes_at
     or new.created_at is distinct from old.created_at or new.opened_by is distinct from old.opened_by then
    raise exception 'asylon.vote_rounds: the shortlist and the dates are fixed when a round opens';
  end if;
  return new;
end $$;
drop trigger if exists vote_rounds_frozen on asylon.vote_rounds;
create trigger vote_rounds_frozen before update on asylon.vote_rounds
  for each row execute function asylon.vote_rounds_frozen();

-- The roll: who votes with effect in a round, fixed when it opens. A member erased since leaves it.
create table if not exists asylon.vote_electors (
  round_id  integer not null references asylon.vote_rounds (id) on delete cascade,
  member_id text    not null references asylon.members (id) on delete cascade,
  stage     text    not null check (stage in ('candidate', 'founding', 'resident')),
  primary key (round_id, member_id)
);

-- One ballot a member a round, changed in place until the round closes. A ballot from a member not
-- on the roll is advisory: counted apart, never in the result. Only the member's own pages show it.
create table if not exists asylon.vote_ballots (
  round_id      integer     not null references asylon.vote_rounds (id) on delete cascade,
  member_id     text        not null references asylon.members (id) on delete cascade,
  -- Groups of region ids in order of preference (model/src/schulze.ts Ballot), at least one region.
  ranking       jsonb       not null check (jsonb_typeof(ranking) = 'array' and jsonb_array_length(ranking) > 0),
  -- The ballot's own salt, and SHA-256 of the canonical JSON {ranking, round, salt}: what its
  -- ledger entry holds in place of the ballot.
  salt          text        not null check (salt ~ '^[0-9a-f]{64}$'),
  ballot_sha256 text        not null check (ballot_sha256 ~ '^[0-9a-f]{64}$'),
  -- The ledger entry of this version of the ballot (asylon.ledger_entries.seq).
  ledger_seq    bigint      not null,
  cast_at       timestamptz not null default now(),
  changed_at    timestamptz not null default now(),
  changes       integer     not null default 0 check (changes >= 0),
  primary key (round_id, member_id)
);

-- A ballot is written only while its round is open: never before it opens, after it closes, or
-- once the count is written.
create or replace function asylon.vote_ballots_open() returns trigger
  language plpgsql as $$
declare
  r asylon.vote_rounds%rowtype;
begin
  select * into r from asylon.vote_rounds where id = new.round_id;
  if r.closed_at is not null or now() < r.opens_at or now() >= r.closes_at then
    raise exception 'asylon.vote_ballots: round % is not open', new.round_id;
  end if;
  return new;
end $$;
drop trigger if exists vote_ballots_open on asylon.vote_ballots;
create trigger vote_ballots_open before insert or update on asylon.vote_ballots
  for each row execute function asylon.vote_ballots_open();

-- Each ballot cast or changed goes on the ledger ('ballot': the round and the ballot's hash, never
-- the member), and so do a round's opening and its count ('vote'). Every kind allowed before is
-- still allowed.
alter table asylon.ledger_entries drop constraint if exists ledger_entries_kind_check;
alter table asylon.ledger_entries add constraint ledger_entries_kind_check
  check (kind in ('signature', 'signature_withdrawn', 'key', 'key_revoked', 'pledge', 'pledge_withdrawn', 'stage', 'document', 'steward', 'setting', 'ballot', 'vote'));

-- A binding result is saved as a setting credited to the founding circle. Every role allowed before
-- is still allowed.
alter table asylon.settings_versions drop constraint if exists settings_versions_set_by_role_check;
alter table asylon.settings_versions add constraint settings_versions_set_by_role_check
  check (set_by_role in ('admin', 'steward', 'circle'));
