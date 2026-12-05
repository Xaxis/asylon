-- The spend dossier (research/bitcoin-contracts.md 6.4): for every spend of the treasury, the
-- register keeps the resolution it carries out (an adopted decision with spend terms, migration
-- 0019), the id of its transaction, the SHA-256 of the PSBT that was signed, and who signed it by
-- key fingerprint, so anyone can later confirm that what was signed is what was resolved.
-- site/server/spends.ts writes it, after reading the signed PSBT against the terms
-- (site/lib/check.ts readRecord).
--
-- Additive only: one new table, its trigger, and the ledger's kinds widened so that every row
-- allowed before is still allowed.

create table if not exists asylon.treasury_spends (
  id          bigserial   primary key,
  -- The resolution: a decision adopted with spend terms (checked by the trigger below).
  round_id    integer     not null references asylon.consent_rounds (id),
  -- The test network it was made on, for the explorer link; the terms are test networks only.
  network     text        not null check (network in ('signet', 'testnet4', 'testnet', 'regtest')),
  -- The transaction's id: for SegWit inputs, fixed before anyone signs and the id of the spend.
  txid        text        not null unique check (txid ~ '^[0-9a-f]{64}$'),
  -- SHA-256 of the PSBT exactly as recorded, signed and not yet finalized.
  psbt_sha256 text        not null check (psbt_sha256 ~ '^[0-9a-f]{64}$'),
  fee_sats    bigint      not null check (fee_sats >= 0),
  -- Who signed, by master key fingerprint ("fingerprint 1a2b3c4d"), else by the key's first bytes.
  signers     text[]      not null check (cardinality(signers) > 0),
  -- The member who recorded it. Erasing the account leaves the spend, and only this link goes.
  recorded_by text        references asylon.members (id) on delete set null,
  recorded_at timestamptz not null default now(),
  -- Its entry on the ledger (asylon.ledger_entries.seq).
  ledger_seq  bigint      not null
);
create index if not exists treasury_spends_round on asylon.treasury_spends (round_id);

-- A spend is recorded only under an adopted resolution with terms, and never changed after: only
-- the link to an erased account goes.
create or replace function asylon.treasury_spends_guard() returns trigger
  language plpgsql as $$
declare
  r asylon.consent_rounds%rowtype;
begin
  if tg_op = 'INSERT' then
    select * into r from asylon.consent_rounds where id = new.round_id;
    if r.outcome is distinct from 'adopted' or r.terms is null then
      raise exception 'asylon.treasury_spends: proposal % is not an adopted resolution with spend terms', new.round_id;
    end if;
    return new;
  end if;
  if new.recorded_by is null and old.recorded_by is not null
     and (new.id, new.round_id, new.network, new.txid, new.psbt_sha256, new.fee_sats, new.signers,
          new.recorded_at, new.ledger_seq)
         is not distinct from
         (old.id, old.round_id, old.network, old.txid, old.psbt_sha256, old.fee_sats, old.signers,
          old.recorded_at, old.ledger_seq) then
    return new;
  end if;
  raise exception 'asylon.treasury_spends: a recorded spend is never changed';
end $$;
drop trigger if exists treasury_spends_guard on asylon.treasury_spends;
create trigger treasury_spends_guard before insert or update on asylon.treasury_spends
  for each row execute function asylon.treasury_spends_guard();

alter table asylon.ledger_entries drop constraint if exists ledger_entries_kind_check;
alter table asylon.ledger_entries add constraint ledger_entries_kind_check
  check (kind in ('signature', 'signature_withdrawn', 'key', 'key_revoked', 'pledge', 'pledge_withdrawn', 'stage', 'document', 'steward', 'setting', 'ballot', 'vote', 'consent', 'response', 'spend'));
