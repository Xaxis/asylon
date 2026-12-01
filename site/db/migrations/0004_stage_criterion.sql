-- The written charter criterion each steward's move on a member's path rests on, so that every
-- admission decision records its reason (fair housing: research/legal-governance.md 6.7). Null for
-- moves the portal makes itself and for moves made before this was recorded. The ids are those of
-- CRITERIA in site/lib/stages.ts.
alter table asylon.stage_history add column criterion text
  check (criterion in ('charter', 'participation', 'skills', 'means', 'provisional', 'safety', 'request'));
