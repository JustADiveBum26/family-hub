import { test, expect } from "@playwright/test";
import { buildEmails } from "../scripts/reminder-digest.js";

const house = { brad: "house@example.com", maryBeth: "house@example.com" };
const split = { brad: "b@example.com", maryBeth: "m@example.com" };
const wed = new Date(2026, 11, 9, 7);
const sun = new Date(2026, 11, 13, 7);
const mon = new Date(2026, 11, 14, 7);
const todo = (id, text, due, extra = {}) => ({ id, text, due, done: false, ...extra });
const data = extra => ({ "fp2:appSettings": { sharedTodoEnabled: true }, ...extra });
const bill = (name, dueDate, extra) => ({ id: name, name, amount: 100, owner: "shared", dueDate, ...extra });
const event = (title, date, extra = {}) => ({ id: title, title, date, owners: ["family"], ...extra });
// A due to-do so that an email goes out on `date`.
const trigger = date => ({ "fp2:sharedTodos": [todo(99, "Trigger", date)] });
const forMe = (mails, to) => mails.find(m => m.to === to);
// The lines under one heading of the plain-text version.
const section = (mail, title) => mail.text.split("\n\n").find(block => block.startsWith(`${title}\n`)) || "";

test("nothing due, undated or finished items: no email", () => {
  const d = data({ "fp2:todos": { brad: [todo(1, "undated", ""), todo(2, "done", "2026-12-09", { done: true }), todo(3, "later", "2026-12-14")] } });
  expect(buildEmails(d, wed, house)).toEqual([]);
});

test("something on today's calendar sends an email; dinner, chores and later events do not", () => {
  const quiet = {
    "fp2:events": [event("Later", "2026-12-10")],
    "fp2:mealPlans": { "2026-12-07": { Wednesday: { Dinner: "Tacos" } } },
    "fp2:chores": [{ id: 1, assignee: "parker", task: "Feed pets", days: ["Wednesday"] }],
  };
  expect(buildEmails(data(quiet), wed, house)).toEqual([]);
  const mail = buildEmails(data({ ...quiet, "fp2:events": [event("Dentist", "2026-12-09")] }), wed, house)[0];
  expect(mail.subject).toBe("Wed, Dec 9: your morning summary · 1 event today");
  expect(mail.text).toContain("Dentist");
});

test("a week ahead only when asked for", () => {
  const d = remind => data({ "fp2:sharedTodos": [todo(1, "Renew tags", "2026-12-16", { remind })] });
  expect(buildEmails(d(""), wed, house)).toEqual([]);
  const mail = buildEmails(d("week"), wed, house)[0];
  expect(section(mail, "COMING UP THIS WEEK")).toContain("Renew tags (Wed, Dec 16 · Shared list)");
  expect(mail.subject).toBe("Wed, Dec 9: Renew tags due Wed, Dec 16");
});

test("shared address gets one email; separate addresses only see their own to-dos", () => {
  const d = data({ "fp2:todos": { brad: [todo(1, "Brad thing", "2026-12-09")], maryBeth: [todo(2, "MB thing", "2026-12-10")] } });
  const one = buildEmails(d, wed, house);
  expect(one).toHaveLength(1);
  expect(one[0].subject).toBe("Wed, Dec 9: Brad thing due today, 1 tomorrow");
  expect(one[0].text).toContain("Good morning, Brad and Mary Beth");
  expect(section(one[0], "DUE TODAY")).toContain("Brad thing (Brad)");
  expect(section(one[0], "DUE TOMORROW")).toContain("MB thing (Mary Beth)");
  const two = buildEmails(d, wed, split);
  expect(forMe(two, "b@example.com").text).toContain("Good morning, Brad\n");
  expect(forMe(two, "b@example.com").text).not.toContain("MB thing");
  expect(forMe(two, "m@example.com").text).not.toContain("Brad thing");
  expect(forMe(two, "m@example.com").html).not.toContain("Brad thing");
});

test("a shared copy of a personal item is listed once", () => {
  const d = data({ "fp2:todos": { brad: [todo(1, "Call vet", "2026-12-09", { sharedId: 5 })] }, "fp2:sharedTodos": [todo(5, "Call vet", "2026-12-09")] });
  const mail = buildEmails(d, wed, house)[0];
  expect(mail.text.match(/Call vet/g)).toHaveLength(1);
  expect(mail.html.match(/Call vet/g)).toHaveLength(1);
});

test("past-due to-dos send on Mondays only, and a long list is cut short", () => {
  const d = data({ "fp2:sharedTodos": [todo(1, "Old one", "2026-12-01")] });
  expect(buildEmails(d, wed, house)).toEqual([]);
  const mail = buildEmails(d, mon, house)[0];
  expect(section(mail, "PAST DUE")).toContain("Old one");
  expect(mail.subject).toBe("Mon, Dec 14: 1 past due");
  const many = data({ "fp2:sharedTodos": Array.from({ length: 11 }, (_, i) => todo(i + 1, `Old ${i + 1}`, "2026-12-01")) });
  expect(section(buildEmails(many, mon, house)[0], "PAST DUE")).toContain("And 3 more in Family Hub");
});

test("bills: unpaid parts only, paid and past-due ones never trigger", () => {
  const d = data({ "fp2:bills": [bill("Electric", "2026-12-12", { bradPaid: true }), bill("Water", "2026-12-09", { bradPaid: true, maryBethPaid: true })] });
  const mails = buildEmails(d, wed, split);
  expect(mails.map(m => m.to)).toEqual(["m@example.com"]);
  expect(mails[0].text).toContain("Electric $50 (Sat, Dec 12 · Bill, your half)");
  expect(mails[0].text).not.toContain("Water");
  expect(buildEmails(d, wed, house)[0].text).toContain("Bill, Mary Beth's half");
  expect(buildEmails(data({ "fp2:bills": [bill("Old", "2026-11-01", {})] }), mon, house)).toEqual([]);
});

test("bill names and amounts stay out of the subject; past-due bills are only counted", () => {
  const d = data({ "fp2:bills": [bill("Mortgage", "2026-12-09", {}), bill("Gym", "2026-11-01", {})] });
  const mail = buildEmails(d, wed, house)[0];
  expect(mail.subject).toBe("Wed, Dec 9: 1 bill due today");
  expect(mail.text).toContain("1 past-due bill is not marked paid in Family Hub.");
  expect(mail.text).not.toContain("Gym");
  expect(mail.html).not.toContain("Gym");
});

test("calendar: today and tomorrow, from the reader's point of view", () => {
  const d = data({
    ...trigger("2026-12-09"),
    "fp2:events": [
      event("Practice", "2026-12-09", { owners: ["parker", "brad"], time: "17:30", endTime: "18:30", notes: "Bring cleats" }),
      event("Late shift", "2026-12-09", { owners: ["maryBeth"], time: "15:00" }),
      event("Trip", "2026-12-08", { endDate: "2026-12-11", time: "06:00" }),
      event("Grandma June", "1956-12-10", { owners: [], category: "birthday", originYear: 1956, repeatYearly: true }),
      event("Old style", "2026-12-10", { owners: undefined, owner: "ryder" }),
      event("Next week", "2026-12-18"),
    ],
  });
  const brad = forMe(buildEmails(d, wed, split), "b@example.com");
  expect(section(brad, "TODAY'S CALENDAR").split("\n").slice(1)).toEqual([
    "  - All day: Trip (Family · through Fri, Dec 11)",
    "  - 3 PM: Late shift (Mary Beth)",
    "  - 5:30 PM: Practice (You + Parker · until 6:30 PM) - Bring cleats",
  ]);
  expect(section(brad, "TOMORROW")).toContain("Grandma June's 70th Birthday");
  expect(section(brad, "TOMORROW")).toContain("Old style (Ryder)");
  expect(brad.text).not.toContain("Next week");
  expect(brad.subject).toBe("Wed, Dec 9: Trigger due today · 3 events today");
  expect(forMe(buildEmails(d, wed, split), "m@example.com").text).toContain("Late shift (You)");
  expect(buildEmails(d, wed, house)[0].text).toContain("Practice (Parker + Brad");
});

test("birthdays later in the week are listed under coming up", () => {
  const d = data({ ...trigger("2026-12-09"), "fp2:events": [event("Aunt Jo", "1980-12-12", { category: "birthday", repeatYearly: true })] });
  expect(section(buildEmails(d, wed, house)[0], "COMING UP THIS WEEK")).toContain("Aunt Jo's Birthday (Sat, Dec 12)");
});

test("in memory days read as remembrance, never as a numbered anniversary", () => {
  const d = data({
    ...trigger("2026-12-09"),
    "fp2:events": [
      event("Grandpa Joe", "2019-12-09", { owners: [], category: "memorial", originYear: 2019, repeatYearly: true }),
      event("Aunt May", "2001-12-12", { owners: [], category: "memorial", repeatYearly: true }),
    ],
  });
  const mail = buildEmails(d, wed, house)[0];
  expect(section(mail, "TODAY'S CALENDAR")).toContain("Remembering Grandpa Joe");
  expect(section(mail, "COMING UP THIS WEEK")).toContain("Remembering Aunt May (Sat, Dec 12)");
  expect(mail.text).not.toMatch(/Anniversary|Birthday|\d+(st|nd|rd|th) /);
});

test("dinner tonight and tomorrow, across the week boundary", () => {
  const d = data({
    ...trigger("2026-12-13"),
    "fp2:mealPlans": { "2026-12-07": { Sunday: { Dinner: "Pot roast", Lunch: "Soup" } }, "2026-12-14": { Monday: { Dinner: "Chili" } } },
  });
  const mail = buildEmails(d, sun, house)[0];
  expect(section(mail, "DINNER TONIGHT")).toContain("Pot roast");
  expect(section(mail, "TOMORROW")).toContain("Dinner: Chili");
  expect(mail.text).not.toContain("Soup");
});

test("chores: the reader's and the kids', only what is still to do, following the show toggles", () => {
  const chores = [
    { id: 1, assignee: "parker", task: "Feed pets", days: ["Wednesday"] },
    { id: 2, assignee: "parker", task: "Already done", days: ["Wednesday"], donedays: { "2026-12-09": true } },
    { id: 3, assignee: "ryder", task: "Other day", days: ["Friday"] },
    { id: 4, assignee: "ryder", task: "Clean room", days: [], due: "2026-12-07" },
    { id: 5, assignee: "ryder", task: "Finished", days: [], due: "2026-12-09", done: true },
    { id: 6, assignee: "brad", task: "Trash", days: ["Wednesday"] },
    { id: 7, assignee: "maryBeth", task: "Plants", days: ["Wednesday"] },
    { id: 8, assignee: "bradyn", task: "Hidden by toggle", days: ["Wednesday"] },
  ];
  const d = { ...data({ ...trigger("2026-12-09"), "fp2:chores": chores }), "fp2:appSettings": { sharedTodoEnabled: true, showAdultChores: { brad: true, maryBeth: true, bradyn: false } } };
  expect(section(forMe(buildEmails(d, wed, split), "b@example.com"), "CHORES TODAY").split("\n").slice(1)).toEqual([
    "  - You: Trash",
    "  - Parker: Feed pets",
    "  - Ryder: Clean room (was due Dec 7)",
  ]);
});

test("empty sections are left out", () => {
  const mail = buildEmails(data(trigger("2026-12-09")), wed, house)[0];
  for (const heading of ["Today's calendar", "Dinner tonight", "Chores today", "Due tomorrow", "Coming up this week", "Past due"]) {
    expect(mail.html).not.toContain(heading.replace("'", "&#39;"));
    expect(mail.text).not.toContain(heading.toUpperCase());
  }
  expect(mail.html).toContain("Due today");
});

test("everything typed by a person is escaped in the HTML", () => {
  const bad = name => `<img src=x onerror=${name}>"&'`;
  const d = data({
    "fp2:sharedTodos": [todo(1, bad("todo"), "2026-12-09", { notes: bad("note") })],
    "fp2:bills": [bill(bad("bill"), "2026-12-09", {})],
    "fp2:events": [event(bad("event"), "2026-12-09", { notes: bad("eventnote") })],
    "fp2:mealPlans": { "2026-12-07": { Wednesday: { Dinner: bad("dinner") } } },
    "fp2:chores": [{ id: 1, assignee: "parker", task: bad("chore"), days: ["Wednesday"] }],
  });
  const { html } = buildEmails(d, wed, house)[0];
  expect(html).not.toContain("<img");
  for (const name of ["todo", "note", "bill", "event", "eventnote", "dinner", "chore"]) {
    expect(html).toContain(`&lt;img src=x onerror=${name}&gt;&quot;&amp;&#39;`);
  }
});

test("Home & Yard jobs for the week are listed but never send an email on their own", () => {
  const up = { "fp2:upkeep": { done: { filter: { on: "2026-12-01" } }, edits: { pipes: { off: true } } } };
  expect(buildEmails(data(up), wed, house)).toEqual([]);
  const mail = buildEmails(data({ ...up, ...trigger("2026-12-09") }), wed, house)[0];
  const yard = section(mail, "HOME & YARD THIS WEEK");
  expect(yard).toContain("Today: Test the smoke and CO alarms");
  expect(yard).toContain("Sat: Mulch-mow or rake the leaves");
  expect(yard).not.toContain("HVAC filter");
  expect(yard).not.toContain("Insulate pipes");
  expect(mail.html).toContain("Home &amp; Yard this week");
  expect(section(buildEmails(data(trigger("2026-12-09")), wed, house)[0], "HOME & YARD THIS WEEK")).toBe("");
});

test("a warranty ending in 30 or 7 days sends an email and is listed for its last 30 days", () => {
  const gear = end => ({ "fp2:equipment": [{ id: "a", kind: "outdoor", name: "Pressure washer", warrantyEnd: end, warrantyNotes: "Register first" }, { id: "b", kind: "indoor", name: "Old fan", warrantyEnd: "2026-01-01" }] });
  expect(buildEmails(data(gear("2026-12-20")), wed, house)).toEqual([]);
  const week = buildEmails(data(gear("2026-12-16")), wed, house)[0];
  expect(week.subject).toContain("Pressure washer warranty ends Wed, Dec 16");
  const list = section(week, "WARRANTIES ENDING SOON");
  expect(list).toContain("Pressure washer warranty ends Wed, Dec 16 (In 7 days) - Register first");
  expect(list).not.toContain("Old fan");
  expect(buildEmails(data(gear("2027-01-08")), wed, house)).toHaveLength(1);
  expect(section(buildEmails(data({ ...gear("2026-12-20"), ...trigger("2026-12-09") }), wed, house)[0], "WARRANTIES ENDING SOON")).toContain("In 11 days");
});
