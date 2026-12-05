-- A ballot may also be signed with one of the member's proven Bitcoin keys (charter section 14): the
-- address, the signature, and the exact text signed (lib/vote.ts ballotStatement), which holds the
-- ranking and the salt, so it stays where the ballot already is, read only by its member. All three
-- are set together or not at all; a later ballot without a key clears them. Additive only.
alter table asylon.vote_ballots add column if not exists key_address text;
alter table asylon.vote_ballots add column if not exists key_signature text;
alter table asylon.vote_ballots add column if not exists statement text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'vote_ballots_signed_whole') then
    alter table asylon.vote_ballots add constraint vote_ballots_signed_whole check (
      (key_address is null and key_signature is null and statement is null)
      or (key_address is not null and key_signature is not null and statement is not null)
    );
  end if;
end $$;
