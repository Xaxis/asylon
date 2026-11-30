-- Withdrawing a signature (a letter of intent may be withdrawn at any time) and revoking a key (a
-- lost or stolen one) are events others may need to rely on, so they go on the ledger too.
alter table asylon.ledger_entries drop constraint ledger_entries_kind_check;
alter table asylon.ledger_entries add constraint ledger_entries_kind_check
  check (kind in ('signature', 'signature_withdrawn', 'key', 'key_revoked', 'pledge', 'pledge_withdrawn', 'stage', 'document'));
