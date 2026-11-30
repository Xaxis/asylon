-- Asylon members portal. Everything lives in schema `asylon`; the migration runner revokes
-- Supabase's API roles from it, so its public keys cannot read a row.
--
-- Sign-in is the owner's one-time-code pattern: only an HMAC of (email, code) is stored, and only
-- the SHA-256 of a session token. Members are created on their first verified sign-in.

create schema if not exists asylon;

-- Sign-in ------------------------------------------------------------------------------------------

create table asylon.auth_codes (
  email_key  text        not null,
  asker      text        not null,
  mac        text        not null,
  expires_at timestamptz not null,
  tries      integer     not null default 0,
  primary key (email_key, asker)
);

create table asylon.rate_limits (
  bucket   text        primary key,
  count    integer     not null,
  reset_at timestamptz not null
);

create table asylon.members (
  id                text        primary key,
  email             text        not null unique,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  display_name      text        not null default '',
  -- The pathway. Only stewards move a member along it; see asylon.stage_history.
  stage             text        not null default 'interested'
                    check (stage in ('interested', 'correspondent', 'candidate', 'founding', 'resident', 'alumni')),
  stage_changed_at  timestamptz not null default now(),
  -- Coarse and self-described: a region or state, never an address.
  home_region       text        not null default '',
  country           text        not null default '',
  household_adults  smallint    not null default 1 check (household_adults between 0 and 20),
  household_children smallint   not null default 0 check (household_children between 0 and 20),
  relocate_window   text        not null default 'unsure'
                    check (relocate_window in ('now', 'within_2y', 'within_5y', 'someday', 'unsure')),
  phases            text[]      not null default '{}',
  -- An indicative band only, never an amount, and never shown to other members.
  capital_band      text        not null default 'undisclosed'
                    check (capital_band in ('undisclosed', 'none', 'under_25k', '25k_100k', '100k_250k', '250k_plus')),
  hours_per_month   smallint    not null default 0 check (hours_per_month between 0 and 400),
  about             text        not null default '' check (length(about) <= 4000),
  directory_opt_in  boolean     not null default false,
  email_updates     boolean     not null default true
);

create table asylon.sessions (
  id         text        primary key,
  token_hash text        not null unique,
  member_id  text        not null references asylon.members (id) on delete cascade,
  email      text        not null,
  created_at timestamptz not null default now(),
  seen_at    timestamptz not null default now(),
  idle_until timestamptz not null,
  ends_at    timestamptz not null,
  user_agent text,
  ip_prefix  text
);
create index sessions_member on asylon.sessions (member_id);

create table asylon.audit_log (
  id     bigserial   primary key,
  at     timestamptz not null default now(),
  actor  text,
  action text        not null,
  detail jsonb
);
create index audit_log_at on asylon.audit_log (at desc);

-- The pathway --------------------------------------------------------------------------------------

create table asylon.stage_history (
  id         bigserial   primary key,
  member_id  text        not null references asylon.members (id) on delete cascade,
  from_stage text,
  to_stage   text        not null,
  at         timestamptz not null default now(),
  by_email   text,
  note       text        not null default ''
);
create index stage_history_member on asylon.stage_history (member_id, at desc);

-- Skills, against the skills matrix in data/skills.json. 1 learning, 2 capable, 3 can teach.
create table asylon.member_skills (
  member_id text     not null references asylon.members (id) on delete cascade,
  skill_id  text     not null,
  level     smallint not null check (level between 1 and 3),
  primary key (member_id, skill_id)
);

-- Phase 0: one household's own progress through the printable checklist.
create table asylon.checklist (
  member_id text        not null references asylon.members (id) on delete cascade,
  item_id   text        not null,
  done_at   timestamptz not null default now(),
  primary key (member_id, item_id)
);

-- Pledges are indications of intent, not money and not an offer of securities. No funds move
-- through the portal. A pledge counts toward the founding circle's threshold only while active.
create table asylon.pledges (
  id           text        primary key,
  member_id    text        not null references asylon.members (id) on delete cascade,
  kind         text        not null check (kind in ('capital', 'dues', 'labor')),
  amount       numeric     not null check (amount > 0),
  unit         text        not null check (unit in ('USD', 'BTC', 'hours_month', 'USD_month')),
  condition    text        not null default '' check (length(condition) <= 1000),
  status       text        not null default 'active' check (status in ('active', 'withdrawn')),
  created_at   timestamptz not null default now(),
  withdrawn_at timestamptz
);
create index pledges_member on asylon.pledges (member_id);

-- Bitcoin keys a member has proven control of, by a BIP-322 (or BIP-137) signature over a
-- challenge naming them, the address and the time. Used to sign agreements now, and later as the
-- refund destination of an escrow or a seat in a multisig.
create table asylon.keys (
  id          text        primary key,
  member_id   text        not null references asylon.members (id) on delete cascade,
  address     text        not null,
  network     text        not null check (network in ('mainnet', 'testnet', 'regtest')),
  label       text        not null default '',
  challenge   text        not null,
  signature   text        not null,
  verified_at timestamptz not null default now(),
  revoked_at  timestamptz,
  unique (member_id, address)
);

-- Agreements -------------------------------------------------------------------------------------

-- Each version of a document is immutable once published: its text and its SHA-256 never change.
create table asylon.documents (
  id           text        not null,
  version      integer     not null check (version > 0),
  title        text        not null,
  kind         text        not null check (kind in ('intent', 'conduct', 'privacy', 'agreement')),
  binding      boolean     not null default false,
  body         text        not null,
  sha256       text        not null check (sha256 ~ '^[0-9a-f]{64}$'),
  published_at timestamptz not null default now(),
  primary key (id, version)
);

create table asylon.signatures (
  id               text        primary key,
  member_id        text        not null references asylon.members (id) on delete cascade,
  doc_id           text        not null,
  doc_version      integer     not null,
  doc_sha256       text        not null,
  signed_name      text        not null,
  -- The exact text the member agreed to and, if they used a key, signed: it names the document,
  -- its version and its hash, the member and the time.
  statement        text        not null,
  key_address      text,
  key_signature    text,
  signed_at        timestamptz not null default now(),
  revoked_at       timestamptz,
  foreign key (doc_id, doc_version) references asylon.documents (id, version),
  unique (member_id, doc_id, doc_version)
);

-- The ledger: an append-only log of commitments, batched into Merkle trees whose roots are
-- timestamped in Bitcoin through OpenTimestamps. A leaf is the SHA-256 of a record's canonical
-- JSON with a random salt, so a published root reveals nothing; the member's receipt carries the
-- record, the salt and the path, so they can prove inclusion on their own.
create table asylon.ledger_entries (
  seq        bigserial   primary key,
  kind       text        not null check (kind in ('signature', 'key', 'pledge', 'pledge_withdrawn', 'stage', 'document')),
  ref_id     text        not null,
  member_id  text        references asylon.members (id) on delete set null,
  record     jsonb       not null,
  salt       text        not null,
  leaf       text        not null check (leaf ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  batch_id   text
);
create index ledger_entries_batch on asylon.ledger_entries (batch_id);
create index ledger_entries_member on asylon.ledger_entries (member_id);

create table asylon.ledger_batches (
  id          text        primary key,
  created_at  timestamptz not null default now(),
  first_seq   bigint      not null,
  last_seq    bigint      not null,
  leaf_count  integer     not null,
  root        text        not null check (root ~ '^[0-9a-f]{64}$'),
  -- calendar URL -> base64 of the timestamp it returned (pending, later upgraded)
  ots         jsonb       not null default '{}'::jsonb,
  -- Set once a calendar's timestamp is upgraded to a Bitcoin block attestation.
  anchored_height integer,
  anchored_at timestamptz
);

-- Notices from the stewards to members.
create table asylon.notices (
  id         text        primary key,
  title      text        not null,
  body       text        not null,
  created_at timestamptz not null default now(),
  author     text        not null
);
