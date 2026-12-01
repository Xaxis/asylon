-- Personal access tokens for the MCP endpoint (/api/mcp), and the places members propose as
-- candidate locations. Additive only.

-- A member's access token. Only the SHA-256 of the token is kept, as for sessions, so reading this
-- table never yields a working token. Scopes are capped by the member's role when the token is made
-- and again on every use (site/lib/scopes.ts). A token dies with its member; signing out everywhere
-- revokes it.
create table if not exists asylon.access_tokens (
  id           text        primary key,
  member_id    text        not null references asylon.members (id) on delete cascade,
  name         text        not null check (length(name) between 1 and 60),
  token_hash   text        not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  scopes       text[]      not null
               check (cardinality(scopes) >= 1
                      and scopes <@ array['read', 'propose', 'steward', 'admin']::text[]),
  created_at   timestamptz not null default now(),
  last_used_at timestamptz,
  expires_at   timestamptz not null,
  revoked_at   timestamptz,
  -- Who ended it: the member, the admin, or signing out everywhere.
  revoked_why  text        check (revoked_why in ('member', 'admin', 'signed_out')),
  check (expires_at > created_at and expires_at <= created_at + interval '366 days')
);
create index if not exists access_tokens_member on asylon.access_tokens (member_id);

-- A place a member proposes as a candidate location. It is not a scored region: it becomes one
-- only once its research is written in data/ with sources and `pnpm data` has scored it. Featured,
-- researching and scored proposals are public (name, point, country, why, the founder's reason);
-- the proposer never is.
create table if not exists asylon.proposals (
  id            text             primary key,
  proposer_id   text             references asylon.members (id) on delete set null,
  name          text             not null check (length(name) between 3 and 120),
  lat           double precision not null check (lat between -90 and 90),
  lon           double precision not null check (lon between -180 and 180),
  country       text             not null check (country ~ '^[A-Z]{2}$'),
  why           text             not null check (length(why) between 20 and 4000),
  -- What the proposer pointed to: [{ "url": "https://...", "says": "..." }], at most ten. Leads for
  -- research to open, never citations.
  sources       jsonb            not null default '[]'::jsonb
                check (jsonb_typeof(sources) = 'array' and jsonb_array_length(sources) <= 10),
  status        text             not null default 'proposed'
                check (status in ('proposed', 'featured', 'researching', 'scored', 'withdrawn', 'declined')),
  -- The founder's reason for featuring it, shown on the public site beside it.
  public_reason text             not null default '' check (length(public_reason) <= 1000),
  -- The last decision: who (a member id, the admin's), when and why.
  decided_by    text,
  decided_at    timestamptz,
  decision_note text             not null default '' check (length(decision_note) <= 1000),
  featured_at   timestamptz,
  region_id     text,
  created_at    timestamptz      not null default now(),
  updated_at    timestamptz      not null default now(),
  check (status <> 'scored' or region_id is not null),
  check (status not in ('featured', 'researching', 'scored') or public_reason <> '')
);
create index if not exists proposals_proposer on asylon.proposals (proposer_id);
create index if not exists proposals_status on asylon.proposals (status);

-- Erasing a member erases what they proposed that never became public. A proposal the founder
-- featured stays, without its proposer: its public fields were published with the proposer's
-- consent (the form says so), and the research built on it is public too.
create or replace function asylon.erase_private_proposals() returns trigger
language plpgsql as $$
begin
  delete from asylon.proposals
   where proposer_id = old.id
     and status in ('proposed', 'withdrawn', 'declined');
  return old;
end;
$$;
drop trigger if exists members_erase_proposals on asylon.members;
create trigger members_erase_proposals before delete on asylon.members
  for each row execute function asylon.erase_private_proposals();
