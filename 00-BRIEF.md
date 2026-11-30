# Asylon: the brief

This is the owner's request, kept as the reference the work answers to. The owner's own words in
the session that started the project come first; they take precedence over the longer brief below
wherever the two differ. The owner's personal background is kept out of this public file.

## The owner's direction (2026-11-30)

- Host on Vercel, as the owner's other sites are.
- The research must be absolute and solid, cover every base, and stay realistic, with a highly
  intuitive implementation plan and a highly intuitive, beautiful UI and UX.
- Build a **members portal** for people who are interested. It must consider all the financials,
  contracts and agreements that can be made over smart contract technology that is highly
  redundant and enforceable. Bitcoin is one of the core ethos of the project.
- The members portal uses the owner's consistent one-time-code (OTP) email sign-in. The owner sets
  up the mail domain at Resend.
- The brief below is a starting point, not a specification: "you don't have to listen to the
  prompt on any one detail at all, it's up to you to research, plan and decide."

## The starting brief

### Mission

Research, plan and build Asylon: a plan for a self-sustaining village of 10 to 100 people,
designed to be as safe as possible from the realistic end games of advanced AI and
hyper-advanced technology, from pandemics (natural and engineered), and from large-scale
destruction. The output is a highly beautiful, deeply researched website at asylon.space, backed
by an open research repo. The site must find the exact location, set out the infrastructure to
build, and give a phased path that starts from a practical place that ordinary, properly motivated
people can join.

"Asylon" is Greek for "inviolable," the root of "asylum": a sanctuary that no outside power, human
or machine, can seize.

The founder is not a doomer: a rationalist, humanist and builder with a solution-based view, who
thinks Bitcoin and decentralized, sovereign infrastructure are part of the answer to ASI risk.
Asylon should read that way: clear-eyed and hopeful, not apocalyptic.

### Principles

1. **Evidence over vibes.** Every threat, number and claim is sourced, with dates. Give
   probability ranges where real forecasts exist (expert surveys, Metaculus, government risk
   registers), and say plainly where none exist.
2. **Honest limits.** For each threat, say what a 10 to 100 person village can defend against,
   what it can only soften, and what it cannot touch. Do not oversell.
3. **Practical first.** Phase 0 has to be something a normal household can start this month with
   a normal budget. Everything scales from there.
4. **Lawful and defensive.** Security means site selection, distance, passive design, community
   vigilance, biosecurity and resilience. No weapons specs or offensive capability content.
5. **Humane.** It's a village, not a bunker. Governance, children, education, art, meaning and
   mental health matter as much as calories and kilowatts.
6. **Exhaustive.** Cover the full set of sources and candidates. Don't sample.

### Research asked for

1. **Threat model.** AI and advanced technology (economic displacement, collapse of trust and
   information, surveillance, cyberattacks on grids, water, finance and supply chains, autonomous
   weapons, AI-enabled bio and cyber misuse, misaligned superintelligence, slow loss of human
   agency); pandemics (natural, engineered, antimicrobial resistance); destruction (nuclear war
   with fallout patterns and target lists, EMP and Carrington-class solar storms, grid collapse,
   earthquakes, volcanoes, tsunamis, wildfire, flood, climate to a 50-year horizon, civil unrest,
   state failure, supply chain and food shocks). For each: mechanism, sourced likelihood range,
   horizon, severity, warning signs, defenses, and how far a village can defend. A matrix in
   `data/threats.json`.
2. **Site selection.** Weighted criteria; a global longlist of at least 25 regions scored in
   `data/sites.csv` with sources; a top region and two backups; a specific target parcel
   (acreage, elevation, aspect, water and rights, hydro head and flow, soil, access, distances);
   an independent red team of the choice recorded in `research/site-redteam.md`.
3. **Infrastructure** for 10, 30 and 100 people, numbers derived in code: water, food, energy,
   shelter, health and biosecurity, comms, knowledge, compute, economy, security (lawful and
   defensive), governance and legal structure. A bill of materials and cost model by phase in
   `data/costs.csv`, with a per-member cost.
4. **Phased roadmap.** Phase 0 (one household, today), Phase 1 (founding circle), Phase 2
   (build), Phase 3 (village of 30 then 100), with timelines, costs, checklists, a skills matrix
   and a path to join.

### The site

Static-first, TypeScript, deployable anywhere. Extraordinarily beautiful and calm: observatory,
monastery, alpine field station, archival cartography. Not a prepper store or a bunker. Strong
typography, a restrained natural palette, generous space, subtle motion, real data visuals. Fully
responsive, WCAG AA, fast, works without JavaScript where possible, dark mode. Pages: Home,
Threats (interactive matrix), Location (map, weighting explorer, parcel, backups, red team),
Infrastructure (system diagram, capacity calculator), Roadmap (printable Phase 0), Charter, Join,
Research (sources, data, method). Charts, maps and diagrams make the argument; they are not
decoration.

### Writing rules

- Never use em dashes. Use commas, colons, parentheses or separate sentences.
- Plain, confident, warm prose. No fearmongering, no hype.
- Cite inline; date every time-sensitive fact.

### Deliverables

`research/` (write-ups), `data/` (datasets), `scripts/` (calculations), the site source building
cleanly with a README, and a short summary for the owner: the chosen location and why, the top
three risks to the plan, and what to decide next.
