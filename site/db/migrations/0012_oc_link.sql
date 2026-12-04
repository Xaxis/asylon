-- Linking orangecheck. Additive only: two nullable columns and a trigger. The code running before
-- this migration never reads or writes them.
--
-- A member who joined by email has the orangecheck account Connect made them (did_oc, from
-- 'connect'). If they claim it, orangecheck joins it into an account of their own, and signing in
-- with orangecheck carries that account's did:oc, never the Connect one (ochk, 2026-12-04). The
-- member links it here themselves, signed in by email and through orangecheck's sign-in window, so a
-- sign-in with it reaches them. Nothing derived ever links two accounts.

alter table asylon.members
  -- The orangecheck account the member signs in with, linked by them.
  add column if not exists did_oc_linked text unique check (did_oc_linked ~ '^did:oc:[0-9a-f]{32}$'),
  add column if not exists oc_linked_at  timestamptz;

-- One did:oc reaches one member: a linked did:oc is no member's own did:oc, and the reverse.
create or replace function asylon.oc_did_once() returns trigger
language plpgsql as $$
begin
  if new.did_oc_linked is not null and exists (
    select 1 from asylon.members where did_oc = new.did_oc_linked
  ) then
    raise exception 'that did:oc is already a member''s own' using errcode = '23505';
  end if;
  if new.did_oc is not null and exists (
    select 1 from asylon.members where did_oc_linked = new.did_oc and id <> new.id
  ) then
    raise exception 'that did:oc is linked to another member' using errcode = '23505';
  end if;
  return new;
end;
$$;

drop trigger if exists members_oc_did_once on asylon.members;
create trigger members_oc_did_once before insert or update of did_oc, did_oc_linked on asylon.members
  for each row execute function asylon.oc_did_once();
