-- The exchange (research/bitcoin-contracts.md 2.8): a mutual credit ledger of hours between
-- members. Each member who joins has a balance in hours that starts at zero; an entry moves hours
-- from the member who received the work (the payer) to the member who gave it (the payee), so the
-- balances always sum to zero. One side records an entry and the other confirms it; only a
-- confirmed entry counts, and its salted hash goes to the public ledger. Hours are never money and
-- nothing here is redeemable. site/server/exchange.ts writes it; the rules are site/lib/exchange.ts.
--
-- Additive only: two new tables, their trigger, and the ledger's kinds widened so that every row
-- allowed before is still allowed.

-- Who has joined. Leaving at a zero balance deletes the row; erasing the account deletes it too.
create table if not exists asylon.exchange_accounts (
  member_id text        primary key references asylon.members (id) on delete cascade,
  joined_at timestamptz not null default now()
);

create table if not exists asylon.exchange_entries (
  id            bigserial   primary key,
  -- Erasing an account keeps its entries, since the other side's balance rests on them; only the
  -- link goes, and the balances page counts that side as a former member.
  payer         text        references asylon.members (id) on delete set null,
  payee         text        references asylon.members (id) on delete set null,
  -- Quarter hours, at most 40 hours an entry.
  minutes       integer     not null check (minutes > 0 and minutes <= 2400 and minutes % 15 = 0),
  done_on       date        not null,
  what          text        not null check (char_length(what) between 10 and 500),
  -- Which side recorded it; the other side confirms or declines it.
  recorded_side text        not null check (recorded_side in ('payer', 'payee')),
  recorded_at   timestamptz not null default now(),
  status        text        not null default 'pending'
                            check (status in ('pending', 'confirmed', 'declined', 'cancelled')),
  answered_at   timestamptz,
  -- Keeps anyone from guessing an entry from its public hash. Never shown outside the portal.
  salt          text        not null check (salt ~ '^[0-9a-f]{64}$'),
  -- SHA-256 of the canonical JSON of lib/exchange.ts entryRecord, fixed when it is recorded.
  entry_sha256  text        not null check (entry_sha256 ~ '^[0-9a-f]{64}$'),
  ledger_seq    bigint,
  check (payer is distinct from payee or payer is null),
  check ((status = 'pending') = (answered_at is null)),
  check ((status = 'confirmed') = (ledger_seq is not null))
);
create index if not exists exchange_entries_payer on asylon.exchange_entries (payer);
create index if not exists exchange_entries_payee on asylon.exchange_entries (payee);
create index if not exists exchange_entries_pending on asylon.exchange_entries (status)
  where status = 'pending';

-- An entry is recorded pending and answered once: confirmed (within 14 days, with both accounts
-- still there), declined, or withdrawn. Nothing else about it ever changes, but for the link to an
-- erased account.
create or replace function asylon.exchange_entries_guard() returns trigger
  language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'pending' or new.answered_at is not null or new.ledger_seq is not null then
      raise exception 'asylon.exchange_entries: an entry is recorded waiting to be confirmed';
    end if;
    if new.payer is null or new.payee is null then
      raise exception 'asylon.exchange_entries: an entry is between two members';
    end if;
    return new;
  end if;
  if (new.id, new.minutes, new.done_on, new.what, new.recorded_side, new.recorded_at, new.salt,
      new.entry_sha256)
     is distinct from
     (old.id, old.minutes, old.done_on, old.what, old.recorded_side, old.recorded_at, old.salt,
      old.entry_sha256)
     or (new.payer is distinct from old.payer and new.payer is not null)
     or (new.payee is distinct from old.payee and new.payee is not null) then
    raise exception 'asylon.exchange_entries: a recorded entry is never changed';
  end if;
  if (new.status, new.answered_at, new.ledger_seq)
     is not distinct from (old.status, old.answered_at, old.ledger_seq) then
    return new;
  end if;
  if old.status <> 'pending' then
    raise exception 'asylon.exchange_entries: entry % was already answered', old.id;
  end if;
  if new.status = 'confirmed' then
    if new.payer is null or new.payee is null then
      raise exception 'asylon.exchange_entries: entry % has lost a side and cannot be confirmed', old.id;
    end if;
    if old.recorded_at < now() - interval '14 days' then
      raise exception 'asylon.exchange_entries: entry % lapsed unconfirmed', old.id;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists exchange_entries_guard on asylon.exchange_entries;
create trigger exchange_entries_guard before insert or update on asylon.exchange_entries
  for each row execute function asylon.exchange_entries_guard();

alter table asylon.ledger_entries drop constraint if exists ledger_entries_kind_check;
alter table asylon.ledger_entries add constraint ledger_entries_kind_check
  check (kind in ('signature', 'signature_withdrawn', 'key', 'key_revoked', 'pledge', 'pledge_withdrawn', 'stage', 'document', 'steward', 'setting', 'ballot', 'vote', 'consent', 'response', 'spend', 'parcel', 'exchange'));
