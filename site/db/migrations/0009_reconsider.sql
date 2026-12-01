-- Reconsideration: a declined applicant may ask the stewards to look again, once, while the cooling
-- period after the decline lasts (data/pathway.json, canReconsider in site/lib/pathway.ts). The
-- request is a new application that names the declined one, so the decline stays on record as it
-- was decided. Uruguay's co-operative law lets a refused applicant appeal (law-fair-housing in
-- data/decisions/legal.json); until the co-operative exists, this is the founding group's way.
-- Additive only: a new nullable column and an index; nothing existing changes.
alter table asylon.applications
  add column if not exists reconsiders text references asylon.applications (id) on delete cascade;
-- Each decline is reconsidered at most once.
create unique index if not exists applications_reconsidered_once
  on asylon.applications (reconsiders) where reconsiders is not null;
