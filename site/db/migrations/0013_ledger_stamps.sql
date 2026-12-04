-- OC Stamp for the public ledger. Additive only: two nullable columns. The code running before this
-- migration never reads or writes them.
--
-- From 2026-12-04 each sealed batch is described in a small canonical JSON document, and Asylon's
-- ledger key signs an OC Stamp envelope over it (site/server/oc/stamp.ts). The document is kept here
-- exactly as it was serialized and signed, and served byte for byte: serializing it again could
-- change a byte and so its hash. The envelope's OpenTimestamps proof is upgraded in place; its id
-- never changes.

alter table asylon.ledger_batches
  -- The signed document, exactly as signed.
  add column if not exists stamp_doc text,
  -- The OC Stamp envelope over it.
  add column if not exists stamp jsonb;

alter table asylon.ledger_batches drop constraint if exists ledger_batches_stamp_whole;
alter table asylon.ledger_batches add constraint ledger_batches_stamp_whole
  check ((stamp is null) = (stamp_doc is null));
