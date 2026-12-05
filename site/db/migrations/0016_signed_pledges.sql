-- A pledge may also be signed with one of the member's proven Bitcoin keys (research/bitcoin-contracts
-- section 6.1): the address, the signature, and the exact text signed (lib/pledges.ts
-- pledgeStatement), which holds the amount, the conditions, that it binds no one, and a nonce new on
-- every page. All three are set together or not at all, and one signed text backs one pledge only.
-- Additive only.
alter table asylon.pledges add column if not exists key_address text;
alter table asylon.pledges add column if not exists key_signature text;
alter table asylon.pledges add column if not exists statement text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'pledges_signed_whole') then
    alter table asylon.pledges add constraint pledges_signed_whole check (
      (key_address is null and key_signature is null and statement is null)
      or (key_address is not null and key_signature is not null and statement is not null)
    );
  end if;
end $$;

create unique index if not exists pledges_signed_once on asylon.pledges (statement)
  where statement is not null;
