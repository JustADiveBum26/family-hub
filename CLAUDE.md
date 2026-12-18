# Family Hub

A family organizer web app (calendar, meal planning, chores, shopping lists,
finance, kid dashboards, TV wall display) for Brad & Mary Beth's household.
React + Vite, Firebase/Firestore backend, deployed as a static site to
GitHub Pages. No backend server — the client talks to Firestore directly.

Full history of *why* things are the way they are lives in git commit
messages (`git log`) — every commit is `vNN: description` with a detailed
body. Read recent ones before assuming something is undocumented.

## Stack & layout

- `src/constants.js` — theme/style factory (`makeS`), shared constants
  (DAYS, USERS, APP_VERSION), small pure helpers (chore logging, date math).
- `src/store.js` — Firebase init + Firestore read/write wrapper. Contains
  the Firebase `apiKey` — this is a public client key by design (Firebase
  security is enforced by Firestore rules, not key secrecy), and this repo
  is already public, so it's not a new exposure.
- `src/App.jsx` — top-level routing/auth state, `#tv` hash toggles TV kiosk mode.
- `src/family.jsx` — the bulk of the app: chores, meal plan, shopping,
  settings, bills. Largest file (~1600 lines).
- `src/billSearch.js` — bill payment logic with no React, tested in
  `tests/billSearch.spec.js`: `paymentRows()` (one row per person per payment:
  who paid, day, their part), `searchBills()` / `paidISO()` for the 🔍 Search card,
  and `monthlyTotals()` / `monthReport()` / `reportCSV()` for 📊 Reports.
- `src/billReports.jsx` — the 📊 Reports card in the Bills tab: what each person
  paid, grouped by the month it was paid (not due), with charts and a CSV download.
  Paid dates are `toLocaleDateString()` strings, so it prefers the payment log
  entry's timestamp (`id`) and falls back to parsing "M/D/YYYY". Reads only.
- `src/dashboards.jsx` — per-user home screens (Brad / Mary Beth / kids).
- `src/calendar.jsx` — month calendar, event CRUD, and `CountdownStrip`: the
  3-across countdown tiles (rotating 3 at a time) on home screens, the public
  page, the kids' dashboards and the TV. Brad likes that tile size. The old
  full-width "This week" banner above it is gone for good (v107): don't bring
  back a strip where one item stretches across the whole row. Events live in
  `fp2:events`. Yearly name-only types are `birthday`, `anniversary` and `memorial`
  (🕊️ In memory, for someone who passed): `displayTitle()` in `src/eventUtils.js`
  turns a memorial into "Remembering <name>" and `yearsSince()` gives the quiet
  "N years" line. Keep memorials out of anything celebratory (countdowns,
  "TODAY!", 🎉, ordinals); `isCelebration()` vs `isMemorial()` draws that line.
- `src/finance.jsx` — Finance tab. Planned: it reads Bills (one way) first,
  and the two merge later. Don't cross-wire it into other tabs: Finance
  figures stay inside Finance.
- `src/shared.jsx` — cross-cutting reusable components (ApprovalRow,
  QuickAddChip, SavedListCard, EditFormCard, WeeklyChoreBoard, etc.).
- `src/tv.jsx` — `#tv` kiosk mode: read-only, big-type, auto-refreshing wall
  display. Has its own style object (`tvS`) built on `makeS("dark",1)` — do
  not hand-fork styles here again, it drifted out of sync once before (v60).
- `src/upkeepJobs.js` — Home & Yard job data and scheduling with no React
  (`UPKEEP_JOBS`, `LAWN_PLAN`, `HOW`, `BUY`, `monthEvents`, `jobState`,
  `upkeepState`, `upkeepWeek`), shared by the page and the morning email.
- `src/upkeep.jsx` — `#upkeep` Home & Yard kiosk for the garage TV (opened from
  the public home screen, or the 🏡 button on Brad's and Mary Beth's dashboards).
  Under 760px wide (`phone`) it switches to one scrolling column. `BUY` lists what
  a job uses up (for the shopping-list button, via the `addShop` prop from App);
  `WXKIND` says which forecast tip a job gets. Built-in jobs live in `UPKEEP_JOBS` (upkeepJobs.js)
  (`every` = repeats every N days, `sat` = lands on the weekend, otherwise
  `months` + `d` = a seasonal window), with a how-to in `HOW` and an icon in
  `ICON` for each. `LAWN_PLAN` is the neighbor's 5-step lawn sheet, `HOME_INFO`
  the part sizes and models. Saved state is one Firestore key, `fp2:upkeep`:
  `{done:{id:{on,prev}}, hist:{id:[iso,...12 max]}, snooze:{id:iso},
  custom:[jobs added in the app], edits:{id:{off,every,months,d,note}},
  reviewed:{id:iso}, info:[{group,rows:[[label,value]]}], lawn}`.
  `edits` only holds what differs from the built-in job, and sits on top of it;
  `off:true` hides a job without deleting it. `info` replaces `HOME_INFO` once
  he edits Home info in the app. "Log a job" and the history list in a job's
  details write `done` and `hist`; the next due date counts from the newest.
  Weekend (`sat`) jobs: Saturday or Sunday both count, so Sunday isn't late.
  Keep the street address, the neighbor's name/contact and costs out of these
  files: the repo is public.
- `src/equipment.jsx` + `src/equipParse.js` — the 🧰 Outdoor tools and 🔌 Indoor
  appliances tabs inside Home info (`#upkeep`). Saved as its own Firestore key,
  `fp2:equipment`: `[{id, kind:"outdoor"|"indoor", name, brand, model, serial,
  bought:iso, where, price, warrantyEnd:iso, warrantyNotes, manual:url, notes,
  photos:[{id, what:"item"|"plate"|"receipt"}]}]`. The `item` photo is
  the tile's cover (one per item); without one the tile shows an icon picked from the name. Until that key exists the tabs show
  `EQUIP_START` (generic names only). Each photo is its own document,
  `appdata/equip-photo-<photoId>` = `{data: JPEG data URL, item, what, at}`, so
  pictures never crowd the shared document (1 MiB limit); the Firestore backup
  does not include them. Adding a photo loads tesseract.js from jsdelivr at
  runtime (no package, no key) and `readLabel()` fills only empty fields
  (model, serial, brand; store, date and total from a receipt). Serials, prices,
  where things were bought and photos live only in Firestore, never in these files.
  Warranties ending within 30 days show in the page's heads-up line and in the
  morning email ("Warranties ending soon"; sends one by itself 30 and 7 days out).
- `scripts/backup-firestore.js` — pre-deploy Firestore snapshot script.
- `scripts/send-reminders.js` + `reminder-digest.js` — morning reminder email
  for due to-dos and bills, plus this week's Home & Yard jobs and warranties ending soon. Runs from the private backups repo on a schedule;
  `scripts/reminders-workflow.yml` is the source copy of that workflow. It
  checks out this repo's `main`, so pushed changes take effect next run.

## Conventions

- **Every change gets its own commit**, message format `vNN: short summary`
  with a body explaining what/why (not just what). Bump `APP_VERSION` in
  `src/constants.js` to match `NN` — it renders as a small corner badge
  app-wide (`src/shared.jsx`) so it's easy to confirm what build is live.
- No code comments except for non-obvious *why* (hidden constraints,
  workarounds, subtle invariants). This codebase already follows that —
  match it.
- Dense inline-style JSX, no CSS files, no component library. Match the
  existing minified/compact formatting style rather than reformatting.
- Style values come from `S` (the `makeS()` result passed as a prop),
  not hardcoded — `S.card`, `S.btn()`, `S.btnGhost`, `S.btnDanger`, etc.

## Auth model

- Brad and Mary Beth (parents) sign in with a password; can edit
  everything including the meal plan grid.
- Bradyn/Parker/Ryder (kids) have their own tiles, no password, limited to
  their own dashboard + suggestion/request queues that parents approve.
- **I (Claude) do not have and should not ask for these passwords** —
  can't fully interact with parent-only screens (e.g. the meal plan editor)
  in a live browser session. Verify changes by code review + production
  build (`npx vite build`) instead, and say so explicitly rather than
  claiming to have clicked through it.

## Working with another AI assistant (Duet)

Brad also uses Claude Duet (Anthropic's chief-of-staff app, also Claude, not
Google's Duet) on this same repo, mostly for side projects like the Home & Yard
display (`src/upkeep.jsx`, `src/upkeepJobs.js`, `src/equipment.jsx`, `#upkeep`). Duet works from this
GitHub repo on `main` and reads this file, so this section is the shared rulebook
for both. Both assistants push to `main`, so:

- Before starting, `git pull origin main` and skim `git log -10` and
  `docs/CHANGELOG.md` for what the other assistant just did.
- Before pushing, `git fetch`; if `main` moved, rebase onto it.
- `vNN` and `APP_VERSION` collide easily. Choose the number last: the next
  free one after whatever is on `origin/main`. If you lose the race, renumber
  your commit and CHANGELOG entry (this happened once: v92).
- Stay in your own files where you can. Shared hotspots that conflict:
  `src/constants.js`, `docs/CHANGELOG.md`, `tests/layout.spec.js`.
- Docs-only commits (like this file) use a `docs:` subject and leave
  `APP_VERSION` alone.
- Keep this file and commit bodies as the shared notes. Don't leave decisions
  only in a chat. This repo lives on GitHub, not Drive.

## Running & deploying

- `npx playwright test` runs the offline layout checks (phone/tablet/laptop/TV
  sizes, parent dashboard tabs). It blocks all non-localhost network, so it is
  safe to run against the live Firebase config. It also runs in CI before every
  deploy; screenshots land in `test-results/shots/`. If you add a dashboard tab
  it needs a `data-tab` attribute (DashboardShell already adds it).

- `npm run dev` starts a local Vite dev server against the **live**
  Firebase project — there is no separate staging/dev database. Be
  careful with anything that writes data during local testing.
- Deploy is push-to-main only: `.github/workflows/deploy.yml` runs on
  push to `main` — backs up Firestore to a private `family-hub-backups`
  repo, then `vite build`, then publishes `dist/` to GitHub Pages. There
  is **no PR preview environment**.
- Exception: `npx vite build --mode offline-test --base ./ --outDir <dir>` builds
  a copy with no Firebase that does load in an Artifact. Fine for showing a
  screen like Home & Yard; nothing it saves is real.
- Otherwise no live preview link is possible via Artifacts — the Artifact sandbox
  blocks the network calls this app needs (Firestore/Auth), so a
  Firebase-backed app never actually loads there.
- A local-dev-server-plus-tunnel (`npx localtunnel --port <port>`) can give
  a real temporary preview link, but exposing a local server to the
  internet requires the user's explicit go-ahead each time (the auto-mode
  permission classifier blocks it otherwise) and needs
  `server.allowedHosts` set in `vite.config.js` for the tunnel host —
  revert that config change before committing, it's local-only.
- Default to just pushing straight to `main` for small/low-risk changes
  (styling, copy, sizing) rather than setting up a preview — the user has
  said this is the faster path when a preview isn't specifically needed.

See `docs/CHANGELOG.md` for a skimmable summary of recent versions.
