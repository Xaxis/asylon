-- orangecheck (ochk.io). Additive only: new nullable columns, new tables, a trigger, and two email
-- columns that stop being required. Nothing existing is rewritten, and the code running before
-- this migration keeps working after it (it never writes a null email).
--
-- 1. Every member gets an orangecheck identity through OC Connect, keyed by the member's id alone
--    (site/server/oc/provision.ts). Its did:oc is stored here.
-- 2. A person may also sign in with their own orangecheck account. That did:oc is stored here too,
--    and such a member is never provisioned (they would hold two accounts). Someone whose
--    orangecheck matches no member gets a new member with no email address.

alter table asylon.members
  -- The member's orangecheck id: from Connect, or from their own sign-in.
  add column if not exists did_oc        text unique check (did_oc ~ '^did:oc:[0-9a-f]{32}$'),
  add column if not exists did_oc_from   text check (did_oc_from in ('connect', 'signin')),
  -- When provisioning was last sent. Set before the request leaves, so an erased member whose
  -- provisioning may have landed is still deleted from Connect (the trigger below).
  add column if not exists oc_tried_at   timestamptz,
  -- Connect answered account_deleted: the member's Connect account was deleted, and it is never
  -- made again unless the member asks for it, which is then sent with their consent.
  add column if not exists oc_refused_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'members_did_oc_from') then
    alter table asylon.members add constraint members_did_oc_from
      check ((did_oc is null) = (did_oc_from is null));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'members_has_identity') then
    alter table asylon.members add constraint members_has_identity
      check (email is not null or did_oc_from = 'signin');
  end if;
end;
$$;

-- A member who joined with orangecheck has no email until they add one.
alter table asylon.members alter column email drop not null;
alter table asylon.sessions alter column email drop not null;

-- A session started with orangecheck keeps the sign-in token's revocation handle, audience and
-- issue time, so ending every session on orangecheck ends it here too (site/server/oc/ended.ts).
-- Never the token itself.
alter table asylon.sessions
  add column if not exists oc_rh  text,
  add column if not exists oc_aud text,
  add column if not exists oc_iat bigint;

-- Each orangecheck sign-in token starts one session at most: its jti is spent here, shared by every
-- server. Rows past their token's expiry are swept by the daily job.
create table if not exists asylon.oc_spent (
  jti        text        primary key check (length(jti) between 1 and 256),
  expires_at timestamptz not null
);

-- Members erased while Connect may hold an account for them. The account is deleted from Connect
-- right after, and the daily job retries until Connect confirms. Holds the opaque member id only.
create table if not exists asylon.oc_deletions (
  user_id     text        primary key,
  queued_at   timestamptz not null default now(),
  tries       integer     not null default 0,
  last_reason text
);

-- Any deletion of a member queues it: the Account page, the admin's erase, or a test run's cleanup.
create or replace function asylon.queue_oc_deletion() returns trigger
language plpgsql as $$
begin
  insert into asylon.oc_deletions (user_id) values (old.id) on conflict (user_id) do nothing;
  return old;
end;
$$;
drop trigger if exists members_queue_oc_deletion on asylon.members;
create trigger members_queue_oc_deletion after delete on asylon.members
  for each row
  when (old.did_oc_from = 'connect' or old.oc_tried_at is not null)
  execute function asylon.queue_oc_deletion();
