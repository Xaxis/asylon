-- OAuth for the MCP server (site/lib/oauth.ts, site/server/oauth.ts): an app such as claude.ai signs
-- a member in through the portal, instead of the member pasting an access token into it. The member
-- approves on /members/account/connect/authorize; the app gets a one-time code and exchanges it, with
-- its PKCE verifier, for an ordinary access token. Registering an app stores nothing (its client id
-- is signed by the server); the code is kept here, hashed, until the daily sweep.
--
-- Additive only: one new table, and one more reason a token may be revoked.

create table if not exists asylon.oauth_codes (
  -- Only the SHA-256 of the code, as for tokens and sessions.
  code_hash      text        primary key check (code_hash ~ '^[0-9a-f]{64}$'),
  member_id      text        not null references asylon.members (id) on delete cascade,
  client_id      text        not null check (length(client_id) <= 4000),
  -- The app's name for itself, which Asylon cannot check, and where the code was sent.
  client_name    text        not null check (char_length(client_name) between 1 and 60),
  redirect_uri   text        not null check (length(redirect_uri) <= 200),
  code_challenge text        not null check (code_challenge ~ '^[A-Za-z0-9_-]{43}$'),
  -- What the member approved: the token's scopes, lifetime and name.
  scopes         text[]      not null
                 check (cardinality(scopes) >= 1
                        and scopes <@ array['read', 'mine', 'propose', 'steward', 'admin']::text[]),
  days           integer     not null check (days between 1 and 365),
  token_name     text        not null check (length(token_name) between 1 and 60),
  created_at     timestamptz not null default now(),
  expires_at     timestamptz not null,
  used_at        timestamptz,
  -- The token it was exchanged for: revoked if the code is ever presented again.
  token_id       text        references asylon.access_tokens (id) on delete set null,
  check (expires_at > created_at and expires_at <= created_at + interval '10 minutes')
);
create index if not exists oauth_codes_member on asylon.oauth_codes (member_id);

-- A code presented a second time means it leaked: the token it gave is revoked (RFC 6749 4.1.2).
alter table asylon.access_tokens
  drop constraint if exists access_tokens_revoked_why_check,
  add constraint access_tokens_revoked_why_check
    check (revoked_why in ('member', 'admin', 'signed_out', 'code_reused'));
