-- Each batch's anchored root chains the previous batch's root (model/src/merkle.ts):
--   root = SHA-256(0x02 || prev_root || tree_root)
-- so the timestamp of any batch also commits to the whole history before it.
alter table asylon.ledger_batches add column tree_root text check (tree_root ~ '^[0-9a-f]{64}$');
alter table asylon.ledger_batches add column prev_root text check (prev_root ~ '^[0-9a-f]{64}$');
update asylon.ledger_batches set tree_root = root where tree_root is null;
alter table asylon.ledger_batches alter column tree_root set not null;
