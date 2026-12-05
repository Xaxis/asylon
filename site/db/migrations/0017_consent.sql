-- Decisions by consent (site/server/consent.ts, the rules site/lib/consent.ts): the charter's
-- section 4, and section 15 for amendments. Additive only: three new tables and their triggers, and
-- the ledger's kinds widened so that every row allowed before is still allowed. Nothing existing is
-- rewritten, and code running before this migration keeps working after it.
--
-- A round puts one written proposal to the roll, fixed when it opens: every member then at founding
-- or resident. Each member on the roll answers at most once a round, consenting or objecting with a
-- reason (in a vote, yes or no), and may change the answer until the round closes. The close writes
-- the outcome once and never again.

-- A round. Its number is its id, 1, 2, 3 and so on across every kind. Its text and dates are fixed
-- when it opens.
create table if not exists asylon.consent_rounds (
  id              integer     primary key check (id > 0),
  kind            text        not null check (kind in ('decision', 'amendment', 'vote')),
  title           text        not null check (char_length(title) between 5 and 120),
  body            text        not null check (char_length(body) between 20 and 20000),
  -- Why: the decision's reasons, written in the Register with it (charter section 4.4).
  reasons         text        not null check (char_length(reasons) between 20 and 5000),
  -- An amendment to the purpose, leaving or due process, which needs 90 percent (section 15).
  protected       boolean     not null default false check (not protected or kind = 'amendment'),
  -- The round this one revises or puts to a vote. Each round has at most one that follows it.
  follows         integer     references asylon.consent_rounds (id),
  -- SHA-256 of the canonical JSON of lib/consent.ts proposalRecord: what the ledger holds.
  proposal_sha256 text        not null check (proposal_sha256 ~ '^[0-9a-f]{64}$'),
  opens_at        timestamptz not null default now(),
  closes_at       timestamptz not null,
  -- The member who brought it. The round outlives the account: erasing it leaves the proposal with
  -- the circle's decisions, its words as written, and only this link goes.
  opened_by       text        references asylon.members (id) on delete set null,
  closed_at       timestamptz,
  outcome         text        check (outcome in ('adopted', 'objected', 'too-few', 'rejected', 'withdrawn')),
  -- The count as published (lib/consent.ts Tally), or for a withdrawn round who withdrew it.
  result          jsonb,
  check (closes_at > opens_at),
  check ((closed_at is null) = (outcome is null) and (closed_at is null) = (result is null))
);
create unique index if not exists consent_rounds_one_follower on asylon.consent_rounds (follows)
  where follows is not null;

create or replace function asylon.consent_rounds_frozen() returns trigger
  language plpgsql as $$
begin
  -- An erased account's link to the proposals it brought goes (the foreign key sets it null), and
  -- nothing else about the round changes with it, open or closed.
  if new.opened_by is null and old.opened_by is not null
     and (new.id, new.kind, new.title, new.body, new.reasons, new.protected, new.follows,
          new.proposal_sha256, new.opens_at, new.closes_at, new.closed_at, new.outcome, new.result)
         is not distinct from
         (old.id, old.kind, old.title, old.body, old.reasons, old.protected, old.follows,
          old.proposal_sha256, old.opens_at, old.closes_at, old.closed_at, old.outcome, old.result) then
    return new;
  end if;
  if old.closed_at is not null then
    raise exception 'asylon.consent_rounds: a closed round is never changed';
  end if;
  if new.id <> old.id or new.kind is distinct from old.kind or new.title is distinct from old.title
     or new.body is distinct from old.body or new.reasons is distinct from old.reasons
     or new.protected is distinct from old.protected or new.follows is distinct from old.follows
     or new.proposal_sha256 is distinct from old.proposal_sha256
     or new.opens_at is distinct from old.opens_at or new.closes_at is distinct from old.closes_at
     or new.opened_by is distinct from old.opened_by then
    raise exception 'asylon.consent_rounds: the proposal and the dates are fixed when a round opens';
  end if;
  return new;
end $$;
drop trigger if exists consent_rounds_frozen on asylon.consent_rounds;
create trigger consent_rounds_frozen before update on asylon.consent_rounds
  for each row execute function asylon.consent_rounds_frozen();

-- The roll: who answers in a round, fixed when it opens. A member erased since leaves it.
create table if not exists asylon.consent_electors (
  round_id  integer not null references asylon.consent_rounds (id) on delete cascade,
  member_id text    not null references asylon.members (id) on delete cascade,
  stage     text    not null check (stage in ('founding', 'resident')),
  primary key (round_id, member_id)
);

-- One answer a member a round, changed in place until the round closes. Only the roll answers.
create table if not exists asylon.consent_responses (
  round_id        integer     not null references asylon.consent_rounds (id) on delete cascade,
  member_id       text        not null references asylon.members (id) on delete cascade,
  response        text        not null check (response in ('consent', 'object', 'yes', 'no')),
  -- How the proposal would harm the village's purpose: every objection has one, nothing else does.
  reason          text        check (reason is null or char_length(reason) between 20 and 2000),
  -- The answer's own salt, and SHA-256 of the canonical JSON of lib/consent.ts responseRecord: what
  -- its ledger entry holds in place of the answer.
  salt            text        not null check (salt ~ '^[0-9a-f]{64}$'),
  response_sha256 text        not null check (response_sha256 ~ '^[0-9a-f]{64}$'),
  -- The ledger entry of this version of the answer (asylon.ledger_entries.seq).
  ledger_seq      bigint      not null,
  given_at        timestamptz not null default now(),
  changed_at      timestamptz not null default now(),
  changes         integer     not null default 0 check (changes >= 0),
  primary key (round_id, member_id),
  check ((response = 'object') = (reason is not null))
);

-- An answer is written only while its round is open, only by its roll, and only of its kind: consent
-- or an objection in a decision or an amendment, yes or no in a vote.
create or replace function asylon.consent_responses_open() returns trigger
  language plpgsql as $$
declare
  r asylon.consent_rounds%rowtype;
begin
  select * into r from asylon.consent_rounds where id = new.round_id;
  if r.closed_at is not null or now() < r.opens_at or now() >= r.closes_at then
    raise exception 'asylon.consent_responses: round % is not open', new.round_id;
  end if;
  if not exists (select 1 from asylon.consent_electors e
                  where e.round_id = new.round_id and e.member_id = new.member_id) then
    raise exception 'asylon.consent_responses: only the roll of round % answers', new.round_id;
  end if;
  if (r.kind = 'vote') <> (new.response in ('yes', 'no')) then
    raise exception 'asylon.consent_responses: a % takes no %', r.kind, new.response;
  end if;
  return new;
end $$;
drop trigger if exists consent_responses_open on asylon.consent_responses;
create trigger consent_responses_open before insert or update on asylon.consent_responses
  for each row execute function asylon.consent_responses_open();

-- Each answer given or changed goes on the ledger ('response': the round and the answer's hash,
-- never the member or the answer), and so do a round's opening and close ('consent'). Every kind
-- allowed before is still allowed.
alter table asylon.ledger_entries drop constraint if exists ledger_entries_kind_check;
alter table asylon.ledger_entries add constraint ledger_entries_kind_check
  check (kind in ('signature', 'signature_withdrawn', 'key', 'key_revoked', 'pledge', 'pledge_withdrawn', 'stage', 'document', 'steward', 'setting', 'ballot', 'vote', 'consent', 'response'));
