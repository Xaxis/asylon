-- A key proof's attestation text (lib/attest.ts), built by the server and held until the member
-- signs it: an hour at most, and accepted once, since the row goes when the proof is recorded. The
-- server checks the signature over this stored copy, never over text the member sends back, so the
-- address, aud, scope, nonce and time are the ones it wrote. The daily cron sweeps expired rows.
create table if not exists asylon.key_attestations (
  id         text        primary key,
  member_id  text        not null references asylon.members (id) on delete cascade,
  address    text        not null,
  message    text        not null,
  expires_at timestamptz not null
);

create index if not exists key_attestations_member on asylon.key_attestations (member_id);
