-- Treasury resolutions (research/bitcoin-contracts.md 6.4): a decision, or a vote that follows one,
-- may carry spend terms, the payments and fee cap a spend of the treasury may make, in the spend
-- checker's grammar (site/lib/terms.ts). Their SHA-256 is in the proposal's hash, so the ledger holds
-- it from the round's opening; the terms themselves, with their addresses, are shown in the portal
-- only, and the public record names their hash, the one the checker shows a signer.
--
-- Additive only: one nullable column, and the trigger that fixes a round's proposal when it opens
-- redefined to fix the terms too. Code running before this migration writes no terms and keeps
-- working after it.

alter table asylon.consent_rounds add column if not exists terms text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'consent_rounds_terms') then
    alter table asylon.consent_rounds add constraint consent_rounds_terms
      check (terms is null or (kind <> 'amendment' and char_length(terms) between 1 and 5000));
  end if;
end $$;

create or replace function asylon.consent_rounds_frozen() returns trigger
  language plpgsql as $$
begin
  -- An erased account's link to the proposals it brought goes (the foreign key sets it null), and
  -- nothing else about the round changes with it, open or closed.
  if new.opened_by is null and old.opened_by is not null
     and (new.id, new.kind, new.title, new.body, new.reasons, new.protected, new.follows,
          new.proposal_sha256, new.terms, new.opens_at, new.closes_at, new.closed_at, new.outcome,
          new.result)
         is not distinct from
         (old.id, old.kind, old.title, old.body, old.reasons, old.protected, old.follows,
          old.proposal_sha256, old.terms, old.opens_at, old.closes_at, old.closed_at, old.outcome,
          old.result) then
    return new;
  end if;
  if old.closed_at is not null then
    raise exception 'asylon.consent_rounds: a closed round is never changed';
  end if;
  if new.id <> old.id or new.kind is distinct from old.kind or new.title is distinct from old.title
     or new.body is distinct from old.body or new.reasons is distinct from old.reasons
     or new.protected is distinct from old.protected or new.follows is distinct from old.follows
     or new.proposal_sha256 is distinct from old.proposal_sha256
     or new.terms is distinct from old.terms
     or new.opens_at is distinct from old.opens_at or new.closes_at is distinct from old.closes_at
     or new.opened_by is distinct from old.opened_by then
    raise exception 'asylon.consent_rounds: the proposal and the dates are fixed when a round opens';
  end if;
  return new;
end $$;
