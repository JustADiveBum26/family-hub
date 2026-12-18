# Changelog

Skimmable summary of what changed and why, newest first. This condenses the
git commit history (`git log`) into one browsable file so a new session can
catch up fast without paging through commits. Full detail (diffs, exact
wording) is always in git — this is the fast-read version, not a
replacement for it.

Add one entry here per `vNN` commit going forward.

## v107 — Countdown tiles back, wide "This week" banner gone
- v106 went too small. What Brad didn't like was only the "This week" banner,
  where one item stretched the whole width above the tiles; he likes the
  3-across countdown tile size. So the slim ticker is gone, `CountdownStrip`
  is back as before (3 at a time, rotating), and `WeeklyCelebrations` stays
  removed.
- The tiles now carry what the banner used to: birthdays, anniversaries and
  In memory days in the next 30 days, plus anything flagged ⏳ countdown.
  In memory tiles are soft lavender with the date ("Today", "Tomorrow", "Sat,
  Dec 20") and a small "7 years" line, never a big number or "TODAY!".
- Kids' dashboards show the tiles in place of the old banner. No data changed.

## v106 — Coming up as one slim line, not big banners
- Brad didn't want events in the next few days shown as a giant banner. The big
  countdown tiles and the "This week" tile banner are gone. In their place is one
  slim "COMING UP" line, the height of a normal row, that rotates through items
  every 6 seconds (like the weather) with a 1/4 counter. Tap it to open that day.
- It covers birthdays, anniversaries and In memory days from today through the
  next 14 days, plus anything flagged ⏳ countdown (never a memorial). It reads
  Today / Tomorrow / "Sat, Dec 20 · 3 days"; memorials stay soft and italic.
- Used on Brad's and Mary Beth's home screens, the public page, the kids'
  dashboards and the TV (where it frees up two rows for the calendar).
  `CountdownStrip` and `WeeklyCelebrations` were removed; `EventTicker` replaces
  both. No saved data changed.

## v105 — "In memory" yearly dates
- Brad keeps dates tied to someone's passing in the calendar, and they showed
  like a party: 💍 Anniversary, "7th Anniversary", the pink tile and the 🎉 THIS
  WEEK banner. There's now a third yearly type, 🕊️ In memory (`category:
  "memorial"`), in the event form's Type list and the quick-add card (now
  "Add a Yearly Date").
- It shows as "Remembering <name>" (no ordinal, no "Anniversary"). The optional
  year is "Year they passed" and only adds a small "7 years" line.
- Quiet look everywhere: soft lavender tile in the This Week banner (no gold
  TODAY, no ring around the photo, banner reads 🕊️ THIS WEEK when it's only
  remembrance days, plain THIS WEEK when mixed), never in the countdown tiles,
  its own "🕊️ In Memory" card under the Birthdays tab, and "Remembering …" in
  the morning email. Notes and a photo are allowed on it.
- No saved data changed. An existing event switches over by editing it and
  picking In memory as the Type (then the name field should be just the name).

## v104 — Bill reports: who paid what, by the month it was paid
- Brad couldn't easily see everything paid in December when some of those bills
  were due in November. The Bills tab has a new 📊 Reports button. It groups
  payments by the day each person marked their part paid, not the due date.
- Charts: a 12-month stacked bar chart (Brad blue, Mary Beth pink; tap a month
  to open it), a Brad vs Mary Beth split bar, and spending by category.
- The month view has totals per person and a list for each of them: date
  paid, bill, due date ("paid late" in orange), category, payee and amount.
  Everyone / Brad / Mary Beth chips, ◀ ▶ month arrows, a year-to-date line,
  and ⬇ Download CSV of that month's payments.
- "Per person" means who paid: each person's part of a bill (half of a shared
  one). Pay-backs between them are listed but not counted.
- 🔍 Search gets quick "This month / Last month / This year" paid-date picks.
- `paymentRows()` in `src/billSearch.js` is now the one place payments are
  worked out; search and reports both use it. Read-only, no data changes.

## v103 — Search bills by name or date paid
- Brad wanted to look up bills by name or by the day they were paid. The Bills
  tab has a new 🔍 Search button next to Month Summary. It opens a card with a
  name box (partial, any case, also matches the payee) and "Paid on or after" /
  "Paid on or before" dates: one date finds bills paid that day, two a range.
- Results cover open and paid bills, newest first, with due date, who paid on
  which day, the amount, and a count and total at the top (first 50 shown).
  Tapping a name opens the month-by-month view. Bills cleared with "Delete All
  Paid" still turn up from the Payment Log.
- Logic lives in `src/billSearch.js` (no React) with tests. Nothing new is
  saved and no Firestore data changed.

## v102 — Tools and appliances as photo tiles
- Brad didn't like the plain list, so the Outdoor tools and Indoor appliances
  tabs are now a grid of tiles (4 across on the TV, 2 on a phone): the item's
  picture or a big icon, its name, brand and model, and a colored warranty strip
  (green covered, amber ending within 30 days, gray ended).
- Picking a tile opens the item's card: big picture, a warranty box with time
  left and a bar from purchase to end date, serial, purchase, price, notes,
  the serial plate and receipt photos, Manual and Edit.
- 📸 Take a picture of it: a photo of the item itself, saved straight from the
  card (or from the edit form) as `what:"item"`; retaking replaces it. It isn't
  run through the text reader.

## v101 — Tools and appliances log in Home info
- Home info now has three tabs: 🏠 House (the old list), 🧰 Outdoor tools and
  🔌 Indoor appliances. Each tool or appliance keeps name, brand, model, serial
  number, purchase date, where bought, price, warranty end date, warranty notes,
  manual link and notes. Nothing is hidden. Saved in its own key, `fp2:equipment`.
- 📷 Photo of the serial plate / 🧾 photo of the receipt: the photo is shrunk and
  saved as its own Firestore document, then read with tesseract.js (loaded from
  jsdelivr only when a photo is added). What it finds fills only empty fields,
  and it says which ones so they can be checked before saving.
- Warranty helpers: 1, 2, 3, 5 or 10 years from the purchase date, a "Find the
  manual" web search, and a badge for how long is left.
- Warranties ending within 30 days show in the page's heads-up line and in a new
  "Warranties ending soon" email section, which sends an email by itself 30 and
  7 days before the end date.

## v100 — Home & Yard jobs in the morning email
- New "Home & Yard this week" section in the morning email: the jobs left from
  today through the next 6 days (up to 8, then "And N more"), with Today or the
  weekday, "Past due" or "Lawn program" where it fits. It follows his edits,
  turned-off jobs, added jobs, done dates and snoozes. It only lists them when
  an email is going out anyway; it never sends one by itself, and it's left
  out until `fp2:upkeep` exists.
- The job list and scheduling moved out of `src/upkeep.jsx` into
  `src/upkeepJobs.js` (no React) so the email script can run it in plain Node.
  `upkeepState()` builds his jobs from saved data; `upkeepWeek()` lists the week.

## v99 — Home & Yard: shopping list and weather tips
- **🛒 Add to the list:** jobs with things you buy (filters, the humidifier pad,
  caulk, deck stain, mulch, wasp spray, each lawn step's product and bag count)
  get a button in their details that adds them to the Family Hub shopping list,
  noted "For: <job>". It skips anything already on the list. `BUY` in
  upkeep.jsx holds the items; tools you own are left out on purpose.
- **☁ Weather tips:** from the 7-day forecast, on the job row and in its details,
  only when the weather changes the plan: rain today for yard work (and the
  next dry day), the first two dry days above 50° for stain, paint and caulk,
  rain that waters in a lawn step or seed (or heavy rain to wait out), rain
  that can replace watering, and a freeze to beat. `WXKIND` maps jobs to tips.

## v98 — Home & Yard: phone view, and it opens while signed in
- **Phone:** under 760px wide the page is one column that scrolls: header
  buttons in a grid, only days with jobs in the week list, the Yard, House and
  Lawn lists stacked, months in a 4 x 3 grid. Popups fill the screen and scroll;
  the lawn table keeps When, What and Your yard.
- **Signed in:** Brad's and Mary Beth's dashboards have a 🏡 button next to 🛒
  that opens Home & Yard; ✕ Exit goes back to the dashboard. `#upkeep` now opens
  whether or not someone is signed in.

## v97 — Home & Yard: edit jobs, review mode, history, Home info edits
- **Edit any job:** "✏️ Edit" in a job's details. Turn it off, change how often,
  which months, the start day, or add a note. "↺ Back to the original" undoes it.
  Changes to built-in jobs are stored as `edits` on top of the defaults.
- **📋 Review jobs:** walks every job (built-in, lawn steps, added ones) one at a
  time: Keep it, Change it, Turn it off, Skip. Tracks how many are reviewed.
- **History:** a job's details list the dates it was done (newest 5), each with ✕
  to remove a wrong one, plus a date box to add a missed one. Past done dates
  show as ✓ on the calendar.
- **Home info:** "✏️ Edit info" to change, add or remove lines.
- **Snooze to a date:** "📅 Pick a date" next to "⏰ Next week".
- **Weekend mowing:** Sunday no longer shows as late after a missed Saturday, and
  the next one lands on the coming Saturday.
- **Look back:** the month calendar's ◀ now goes back two months, with done jobs shown.
- Jobs that run in two stretches (like Mar–Apr and Sep–Oct) show in each one;
  repeating jobs show their months ("Every week, Apr to Oct").

## v96 — notes: Home & Yard in CLAUDE.md
Added `src/upkeep.jsx` to the file map (job fields, the `fp2:upkeep` data shape,
what stays out of the public repo) and the offline-test preview build. No app
changes.

## v95 — Home & Yard: Log a job
New "✓ Log a job" button at the top of Home & Yard. Tap one or more jobs you did,
pick Today, Yesterday, 2 days ago or a date, and they're marked done on that day,
so the next one is counted from then. Made for the HVAC filter (changed when the
system says so, not on a clock) and mowing before the weekend. Header buttons are
now a 2 x 2 grid so the header stays short.

## v94 — Home & Yard: clickable calendar, add your own jobs
Every job in the month calendar and the week row is now a button that opens its
details, with a Back button to the month. "+N more" opens that day's full list.
New "＋ Add a job" form (name, yard or house, one time or every week/month/3
months/year, date, note), saved in fp2:upkeep as `custom`. Added jobs show in the
lists and calendar like the built-in ones and can be deleted (press twice).

## v93 — expanded bottom bar on computers, Tasks menu
On screens 900px+ wide the bottom bar shows every tab (Bills, Board, Allowance,
Finance, Settings, ...) with no More sheet; Theme and Sign Out sit in a small last
button. Phones keep More. Tasks, My To-Do and Shared To-Do are now one "Tasks" button
that opens a small menu to pick which one.

## v92 — Home & Yard display for the garage TV
A new kiosk page at `#upkeep` (also a "Home & Yard Display" button on the
signed-out home screen) for the garage TV, showing only house and yard upkeep.
Built for a 40-inch TV seen from across the garage: big type, a mowed-lawn
background with wood-sign headers, and muted colors so the remote's focus ring
stands out. It has the next 7 days with weather and jobs, this month's yard and
house lists with big check-off boxes, the neighbor's 5-step lawn program for
2027, and a 12-month strip that opens a full month calendar. Opening a job shows
how to do it, what you need and when it was last done, with Mark done and
Remind me next week. Arrow keys move between buttons, and Back or Escape closes
a popup, so a TV remote works. About 70 jobs from MU Extension and seasonal
home checklists, timed for Columbia (average frosts Apr 12 and Oct 25). Checks
and snoozes save to `fp2:upkeep`; checks can be undone the same day. The job
list lives in `src/upkeep.jsx` (UPKEEP_JOBS, HOW), fitted to this house: no
sump pump, sprinklers, veggie garden or range hood; a gas water heater,
fireplace, two wood decks, a screened patio, a wood picket fence and big trees.
Weekly yard jobs land on Saturdays. A Home info popup (HOME_INFO) keeps filter
sizes, models and parts in one place. The lawn program popup is the whole sheet: rate per 1,000 sq ft and
per acre, pounds and bags for this yard, N-P-K and season totals (no costs),
with tips for each step.

## v91 — bottom navigation bar and slimmer header
Brad's and Mary Beth's screens now have a bottom bar (Home, Calendar, Meals, Tasks,
More) instead of 12 sideways tabs. Everything else (To-Do, Board, Bills, Allowance,
Finance, Settings, Bradyn & Me) is in the More sheet, along with Theme and Sign Out.
The header is one slim line with the cart button. Badges show on the bar. The layout
test opens More to reach those tabs.

## v90 — late bills keep repeating, ask before replacing a meal
A monthly bill paid up to two months late now still gets its next copy, placed in
the current month, instead of silently ending the chain. Approving a meal
suggestion for a slot that already has a meal asks before replacing it.

## v89 — add to the shopping list from the cart button
Parents get an "Add an item" box at the top of the full-screen shopping list
(the cart button). It stays open for the next item. Kids still send requests.

## v88 — kids' screens fit a phone, PIN pad and sign-in fixes
The three kids' headers wrap instead of running off a phone screen. The PIN pad
clears after a wrong code instead of ignoring every tap. Signing in opens at the
top of the page. Task lists that only a parent can check off no longer show
empty checkboxes that do nothing.

## v87 — daily backup
The data is now backed up to the private backups repo every day, not only when
a new version is deployed, and a failed daily backup shows as a failed run.

## v86 — meal suggestions, same-name bills, shopping categories
Adding a kid's "any day" meal suggestion used to mark it done without putting it
on the plan; it now takes the next open slot, and a day that has passed goes to
next week. Two monthly bills with the same name but different owners both
repeat. Shopping items whose category was removed or renamed stay visible.

## v85 — safer saving, backup and restore
Restore now says when a write failed instead of always "complete". A change
that is still waiting to reach the database (usually no signal) shows a warning.
Downloaded backups leave out passwords and PINs. A weekly repeating event keeps
its photo on the first date only, so it can't fill the 1MB database record. A
screen that crashes shows a Reload button instead of a blank page. The test
build can no longer write to the real database.

## v84 — separate Finance switch for Mary Beth
Brad's Settings has a second switch, off by default, that adds the Finance tab
to Mary Beth's sign-in whether or not Brad's own is on. Each person's take-home
field now shows only when their Finance switch is on. There are no per-person
views yet: with it on, Mary Beth sees all of Finance, including Brad's lines.

## v83 — fixes from code review
A sync error during use now shows a "Reload" warning instead of replacing the
screen and losing what was being typed. A TV left running now moves to the new
week's meals. Undoing a bill payment lets the next payment create next month's
copy again, saving your profile no longer reverts a name changed on another
device, and a shared to-do that fails to save stays in the form.

## v82 — bill fixes and quieter public screens
A deleted copy of a monthly bill no longer comes back, bills due on the
29th-31st keep that day after short months, and the TV countdown is right
before noon. The signed-out home screen and TV list shared bills only, with
no amounts. Deleting a bill takes two taps.

## v81 — Finance starts empty, adds up correctly, drops house-buying screens
Sample accounts, debts, goals and PSLF figures are gone from the defaults.
Negative amounts now show a minus sign, retirement no longer counts as cash,
and "left over" subtracts every debt payment. Student loans can be marked
"expected to be forgiven": the payment counts, the balance stays out of net
worth. Removed: the $500k house assumptions, scenario sliders, Statements and
the PSLF tracker (saved PSLF data is kept). Each person enters their own
monthly take-home in Settings. Net worth left the header, the shopping list no
longer shows the Food budget, and deletes in Finance take two taps.

## v80 — live sync, and no saving over data that failed to load
Data used to load once when the page opened, so an old tab could save its
stale copy over newer entries. The app now listens for changes and updates
itself. A failed load used to show built-in defaults that could then be saved
over real data; it now shows a "Try Again" screen instead.

## v79 — a friendlier, more useful reminder email
The morning email is now a phone-friendly HTML message (light and dark) with
a plain-text fallback. Besides what is due, it shows today's and tomorrow's
calendar with who each event is for, dinner, today's chores, and birthdays in
the coming week; empty sections are left out. The subject leads with the date
and what is due, never a bill name or amount. It now also sends on any day
with something on the calendar; bill detail is the same as before. Calendar date and title rules moved to
`src/eventUtils.js` so the app and the email share them.

## v78 — reminder email moves to 8:30am Central
The schedule now runs at 8:30am America/Chicago all year (it was 12:17 UTC,
which drifted between 6:17 and 7:17 with daylight saving). GitHub may start
it late. What triggers an email is unchanged.

## v77 — to-do due dates open a real calendar
The browser date box showed no obvious way to open a calendar (its icon
nearly vanishes on the dark themes). Due dates now use the app's own
pop-up month calendar, in a compact form, with a Clear button.

## v76 — to-do due dates and email reminders
My To-Do and Shared To-Do items take an optional due date and a reminder
choice (day before + day of, or also a week ahead). Personal to-dos gained
an Edit button, and linked personal/shared pairs keep text, date and
reminder in step. Lists sort by due date; dates show on the home screens
(new "My To-Dos Due" card) and the TV. A morning email covers to-dos and
unpaid bills coming due. Past-due to-dos only trigger an email on Mondays;
past-due bills are only counted. It's sent by a scheduled workflow in the
private backups repo (copy of `scripts/reminders-workflow.yml`), which
needs the `MAIL_USER` and `MAIL_APP_PASSWORD` secrets there.

## v75 — deploy survives GitHub's artifact hiccups and re-runs
The v74 deploy failed twice. Attempt 1: deploy-pages queried for the site
artifact one second after upload and GitHub didn't list it yet. Attempt 2
(the re-run) then found two "github-pages" artifacts, one per attempt, and
refused. The Pages artifact is now named `github-pages-<run attempt>`, so
re-runs never collide, and a failed deploy step waits 20s and retries once.
Workflow-only; no app changes besides the version badge.

## v74 — editable payee list, payee dropdowns
My Bill List gets a Payees section, just above Categories, to add, rename
(updates existing bills and saved bills) and remove. Stored as
`appSettings.billPayees`; until first edited it's every payee already in
use. The Payee field in Add Bill, Edit Bill and the saved-bill form is now
a dropdown of that list with "+ New payee…" to type one. It replaces the
v71 datalist, which phone browsers show unreliably. New payees typed
anywhere are added to the list automatically. EditFormCard gained a
`render` field option for custom inputs like this.

## v73 — calmer Bills tab, back-filling, home card, categories, month summary
Removed all red OVERDUE styling from Bills. Past-due bills look like any
other bill ("was due Oct 26"), earlier months use the normal header color,
and the status line says "N from earlier months not marked paid yet".
Usually these are bills that were paid but never entered. To record those:
an "Already paid — just recording it" box on Add Bill sends the bill
straight to History, and earlier-month headers get a "✓ Mark all paid"
button with a confirm. Recurring rollover no longer creates copies for
months already gone, and treats a same-named bill in the next month as
the copy, so back-filling doesn't leave duplicates. The parents' home
screens get a "🧾 My Bills" card (your unpaid parts, this month and earlier
plus the next 2 weeks) replacing "Bills Due This Week". Bill categories can
be edited in My Bill List, stored as `appSettings.billCats`; renaming
updates existing bills and saved bills. New "🧾 Month Summary" window with
month arrows, Copy as text, and Print (opens a plain black-on-white page).

## v72 — "due in N days" counts are right all day
`daysUntil()` measured from the current time and rounded up, so before noon
every count was one too high ("6 days" for a bill 5 days out) and yesterday's
bill showed as due today instead of overdue. Now compares noon to noon in
whole calendar days, which also holds across daylight-saving changes. Fixes
Bills (tab, banner, home cards), to-do due dates and the TV bills line.

## v71 — saved bill list, per-half paid buttons, "not entered yet" alert
Removed v70's who-owes-whom balance and Settle Up: in this household marking
your part paid already means it's handled. Shared bills now have one button
per half ("Brad's half — $60", "Mary Beth's half — $60") plus "Both paid";
the confirm line says when a tap will finish the bill and move it to History.
New "My Bill List" (`fp2:billTemplates`): saved bills with payee, category,
who pays, usual amount, usual due day, covers rule and a Monthly flag. They
show as quick-add chips, a "Fill in from My Bill List" picker in the form,
and name/payee autocomplete. New bills offer "Save to My Bill List", and an
Import button pulls in existing bills. Monthly saved bills with nothing
entered for this month (or next, within 2 weeks) show in a "Not entered
yet" box with + Add / Skip. The check also reads the payment log, so bills
cleared by "Delete All Paid" aren't flagged. "Only mine" filter hides bills
where the signed-in parent's part is already paid.

## v70 — Bills tab reorganized by month, with who-owes-whom
Open bills are grouped under month headers (overdue / this month / later;
months more than 14 days out start collapsed), each card leads with a
calendar-style date chip, and each header shows the month total plus each
person's part. New optional "Covers (service month)" field, shown on cards,
history and the log, carried forward on recurring bills. Top of the tab is a
plain-English line ("November: 2 of 5 paid · $140 still to pay · Next up…")
plus this-month tiles, replacing the all-time Paid/Owes tiles. Shared bills
now ask "Who paid?" (Brad paid it / Mary Beth paid it / Each paid half) with
a confirm step that spells out the result. Paying a shared bill in full
records the other half as owed; a "Who owes whom" card totals it with a
Settle Up form. Balance is computed from the payment log (`fp2:billHistory`,
`owed` on entries, `type:"settle"` entries) so deleting bills never changes
it; Undo removes that bill's log entries. History and the payment log are
grouped by month. Tapping a bill name opens a 12-month view for that bill.
Old data needs no migration: half-paid legacy bills still show per-half buttons.

## v69 — automatic layout checks before every deploy
New Playwright suite (`tests/layout.spec.js`, run with `npx playwright test`)
that builds the app and drives it offline in headless Chromium at phone
(390x844), tablet, laptop, and three TV sizes. It fails on: a page that scrolls
sideways, a TV screen whose sign-in row is pushed off-screen or that scrolls at
all, any uncaught JS error, or a Brad/Mary Beth dashboard tab that crashes.
It signs in through the "create password" path against built-in default data,
so it needs no real passwords and — with all outside network blocked at the
browser level — can never read or write live Firestore. Runs in the deploy
workflow before the backup/build steps, so a failure blocks the deploy;
screenshots of every screen are uploaded as a `layout-screenshots` artifact on
each run. Only production-code change: a `data-tab` attribute on dashboard tab
buttons so the tests can walk every tab. Not yet pixel-diffed against
baselines — it checks structure/fit, and the screenshots are for eyeballing.
Also notes small tap targets (<32px) as non-failing annotations.

## v65 — shared to-do list for Brad & Mary Beth
New "Shared To-Do" list, separate from the personal "My To-Do" tabs (those are
unchanged). Items have text, assignee (Brad / Mary Beth / either), priority,
due date and notes; completed items collapse into a "Done" section with
"Clear completed". Shows as a tab, a card on both parents' home screens, and
a rotating panel on the TV (open items only, top 6, overdue in red). One
on/off toggle in Brad's Settings > Feature Toggles (default OFF) hides all
three for both parents. Stored at `fp2:sharedTodos`; every edit re-reads the
stored list first so simultaneous edits by both parents don't clobber each
other. Kids and the public home screen never see it.

## v68 — linked to-dos: every action hits both lists
Deleting a linked item (X) on either list now removes it from both, matching
completing. Editing the task name on the shared list also updates the
personal copy. (Notes exist only on the shared list.)

## v67 — share personal to-dos to the shared list; one-row entry form
Personal "My To-Do" items get a 🤝 Share button that copies the item into
the shared list. The two copies are linked: checking either one off removes
it from both lists (unlinked shared items still go to the Done section). The
shared entry form is now one row — task name and notes side by side with the
Add button — instead of two stacked fields. The Share button only shows while
the shared list is turned on.

## v66 — shared to-do list simplified to task name + notes
The v65 shared list was too busy. Dropped assignee, priority, and due date;
each item is now just a task name and optional notes, in the order added.
Same tab / home card / TV panel / Settings toggle. Existing items keep
working (their old extra fields are simply ignored).

## v64 — full-app streamlining pass: real bugs fixed, duplication removed
Four parallel review agents (family.jsx; shared/dashboards/App; calendar/tv;
finance/infra) audited the whole codebase for cleanup opportunities. Fixed
first:
- Meal plan "Add All to List" only ever saved the last ingredient — each
  add in the loop read the same stale shopList and overwrote the previous
  one. Now builds the whole batch once.
- A weekly recurring calendar event silently failed to save with no error
  if "repeat until" was picked before the start date.
- The "Upload Statement" AI-import feature (Finance > Statements) was
  completely non-functional — it called api.anthropic.com directly from
  the browser with no auth header, so it could never work without a
  backend to hold a secret key. Removed the dead upload UI/plumbing;
  transaction history/spending charts stay wired in case a real import
  path gets added later.
- Bradyn/Parker/Ryder's dashboards were passed ~20 props by hand instead
  of spreading `sharedProps` like Brad/Mary Beth's already did — a future
  shared field could silently never reach them. Now consistent everywhere.
- A Firestore save-retry could mask real errors (permission-denied,
  network drop) behind a doomed-to-also-fail fallback write; now only
  retries on the specific "document doesn't exist yet" case.

Then de-duplicated logic that had drifted into multiple copies: day-until-
due math (new `daysUntil()` in constants.js, replacing ~10 hand-rolled
`864e5` call sites across family/shared/calendar/tv), the "show adult
chores" visibility check (new `canShowChoreRow()`, was reimplemented
identically 4x), the full-screen modal overlay (new shared `ModalOverlay`
component, was duplicated 3x across family.jsx and calendar.jsx), a
triple-duplicated yearly-event-normalization snippet in calendar.jsx, and
`billPaid()`/`addMonthToDate()` reimplemented locally in family.jsx
despite already being imported. `tv.jsx`'s color palette now imports
`THEMES.dark` instead of a hand-typed copy that could drift (same failure
mode v60 already fixed once for styles). `scripts/backup-firestore.js`
now calls `store.dump()` instead of a second copy of the same export
logic. Plus small dead-code trims (unused imports/vars, a confusing
`slotKey` name reused for two different key schemes).

## v63 — bigger tap targets for meal plan and chore checkboxes on TV
Icon-only controls with no padding (meal plan `+`/🎲/edit/del, chore
checkboxes, recipe select toggles, chip `×` remove buttons) were hard to
click precisely on the TV's large screen with a mouse pointer. Enlarged
hit areas and icon sizes, no layout changes. No live click-through test —
the meal plan editor is password-gated (see CLAUDE.md, Auth model) — but
production build verified clean and diff is pure CSS sizing.

## v62 — meal plan date-change + version badge fix
Click a planned meal to open its detail modal; "Change Date" now lets you
move it (including across weeks) via a date picker + meal-type dropdown,
with swap-confirm if the destination slot is taken. Second v62 commit just
re-synced the version badge.

## v61 — TV goodnight mode goes fully black
Previously just dimmed via a brightness filter while staying legible. Now
goes fully black during the configured overnight window, wakes on
tap/click, and auto-returns to black after 30s idle.

## v60 — deep cleanup pass
Finance tab (kept intentionally siloed — don't cross-wire it) trimmed of
redundant cards; 7 Finance sub-tabs collapsed into one with an internal
switcher; added a Settings toggle to hide Finance entirely. Structural:
added `.gitignore`, untracked `node_modules`/`dist`, derived `tv.jsx`
styles from the shared `makeS()` factory instead of a hand-forked copy
that had drifted (missing grid keys). Nav: `makeKidS()` and
`DashboardShell` replace large blocks of duplicated per-kid/per-parent
code. New shared components (QuickAddChip, SavedListCard, ApprovalRow,
EditFormCard) migrated onto real duplicated UI across the app.

## v59 — cleanup pass, dead code and real bugs
Removed unused code/deps/exports. Fixed: BradynLedger's dead ternary
always showing an orange border regardless of due-soon state; recurring
bills not rolling over until next page load; PSLF dashboard reading a
stale profile field instead of the tab's own tracked value. Nav trimmed
from 19 to 17 tabs on Brad's dashboard (Scenario Lab folded into Finance,
Admin folded into Settings, Recipe Library moved next to Favorites).

## v58 — countdown strip rotates instead of wrapping
Caps at 3 visible cards, auto-rotates the rest every 6s with page dots,
instead of wrapping into extra rows that ate vertical space on the TV.

## v57 — Meal Favorites moved to bottom, collapsed by default
Now that it can hold dozens of imported recipes, keeping it expanded at
the top crowded out the weekly grid and shopping list.

## v56 — 100-recipe curated Recipe Library
Browse/search/filter, expandable ingredients+instructions, batch-add to
Favorites. Surprise Me dice automatically benefits since it already pulls
from Favorites.

## v55 — restore-from-backup, chore reset fix, recurring bills, and more
Restore-from-backup uploader (preview before overwrite); chore completion
tracked by date instead of weekday name so it actually resets weekly
(also fixed the home-screen task board never logging to the leaderboard);
recurring monthly bills; Surprise Me button on empty meal slots; shopping
list item prices vs. Food budget; TV overnight dimming window; new
calendar icons.

## v54 — version badge
Small "vNN - updated <date>" corner badge everywhere, including TV.
Version bumped by hand per commit; build date auto-stamped via
`__BUILD_DATE__` in `vite.config.js`.

## v52 — multi-city weather everywhere
Every screen now uses the same rotating family-cities widget as the TV;
removed the old single-saved-location WeatherStrip and its plumbing.

## v51 — automatic pre-deploy Firestore backup
Every deploy snapshots live Firestore data to a private
`family-hub-backups` repo first (this repo is public; the data includes
account balances, bill amounts, plaintext login PINs). Keeps the most
recent 60 snapshots. Backup steps are non-blocking so a
missing/misconfigured `BACKUP_REPO_TOKEN` secret can't break a deploy.

---

*(Versions before v51 aren't backfilled here — see `git log` for those.)*
