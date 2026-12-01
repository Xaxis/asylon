-- Applications: once the published steps for their stage are done (data/pathway.json), a member asks
-- to move to the next stage, and the stewards approve, ask for more, or decline. Every decision names
-- the written criterion it rests on and a note (research/legal-governance.md 6.7). The answers are
-- private to the applicant, the stewards and the admin. Additive only: nothing existing changes.
create table if not exists asylon.applications (
  id            text        primary key,
  member_id     text        not null references asylon.members (id) on delete cascade,
  -- The stage the member was at when they applied, and the stage they applied for.
  from_stage    text        not null
                check (from_stage in ('interested', 'correspondent', 'candidate', 'founding', 'resident', 'alumni')),
  stage         text        not null
                check (stage in ('interested', 'correspondent', 'candidate', 'founding', 'resident', 'alumni')),
  -- Parsed with zod at the edge (site/lib/pathway.ts, Answers), with the skills rated at the time.
  answers       jsonb       not null,
  status        text        not null default 'pending'
                check (status in ('pending', 'more_info', 'approved', 'declined', 'withdrawn')),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- The decision: who made it, the criterion it rests on (CRITERIA in site/lib/stages.ts) and why.
  decided_at    timestamptz,
  decided_by    text,
  criterion     text
                check (criterion in ('charter', 'participation', 'skills', 'means', 'provisional', 'safety', 'request')),
  decision_note text        not null default '' check (length(decision_note) <= 2000),
  check ((status in ('approved', 'declined')) = (decided_at is not null)),
  check (status not in ('approved', 'declined')
         or (decided_by is not null and criterion is not null and length(btrim(decision_note)) >= 3))
);
-- At most one open application a member.
create unique index if not exists applications_open
  on asylon.applications (member_id) where status in ('pending', 'more_info');
-- The queue reads open applications, oldest first.
create index if not exists applications_queue on asylon.applications (status, created_at);

-- What happened to an application, in order: sent, asked, answered, decided, withdrawn. A question
-- and its answer are kept here, with the answers as they stood after each change.
create table if not exists asylon.application_events (
  id             bigserial   primary key,
  application_id text        not null references asylon.applications (id) on delete cascade,
  at             timestamptz not null default now(),
  actor          text        not null,
  role           text        not null check (role in ('applicant', 'steward', 'admin')),
  kind           text        not null
                 check (kind in ('submitted', 'asked', 'answered', 'approved', 'declined', 'withdrawn')),
  message        text        not null default '' check (length(message) <= 4000),
  answers        jsonb
);
create index if not exists application_events_application
  on asylon.application_events (application_id, at);

-- Steps a steward records because the portal cannot see them (an introductory call, a visit). The
-- mark ids are the marks those steps name in data/pathway.json; one row a step, removed if recorded
-- in error.
create table if not exists asylon.member_marks (
  member_id text        not null references asylon.members (id) on delete cascade,
  mark      text        not null check (mark ~ '^[a-z0-9][a-z0-9-]*$'),
  at        timestamptz not null default now(),
  by_email  text        not null,
  note      text        not null default '' check (length(note) <= 500),
  primary key (member_id, mark)
);
