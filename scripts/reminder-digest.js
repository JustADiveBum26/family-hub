// Turns a store.dump() snapshot into the reminder emails for one morning.
// Pure (no network, no sending) so tests/reminders.spec.js can cover it.
import { D, DAYS, USERS, billPaid, canShowChoreRow, daysUntil, fmt, localISO, normalizeWeek, shortDate, sortOpenTodos, weekKeyOf } from "../src/constants.js";
import { displayTitle, eventsOnDay, fmtTime, yearsSince } from "../src/eventUtils.js";
import { upkeepWeek } from "../src/upkeepJobs.js";

const APP_URL = "https://justadivebum26.github.io/family-hub/";
const PARENTS = [{ key: "brad", label: "Brad" }, { key: "maryBeth", label: "Mary Beth" }];
const KIDS = USERS.filter(u => !PARENTS.some(p => p.key === u.key));
const NAMES = Object.fromEntries([["family", "Family"], ...USERS.map(u => [u.key, u.label])]);
const PAST_DUE_LIMIT = 8;
const UPKEEP_LIMIT = 8;

const longDate = iso => new Date(iso + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
const dayName = d => DAYS[(d.getDay() + 6) % 7];
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const clip = (value, max) => {
  const s = String(value ?? "").replace(/\s+/g, " ").trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
};
const join = parts => parts.filter(Boolean).join(" · ");

// Past-due to-dos only trigger an email on Mondays, so one forgotten item
// doesn't turn into a daily nag. They're listed whenever an email goes out.
const todoTriggers = (i, dl, isMonday) => dl === 0 || dl === 1 || (dl === 7 && i.remind === "week") || (dl < 0 && isMonday);
const billTriggers = dl => dl === 0 || dl === 1 || dl === 3;
// A warranty is listed for its last 30 days and sends an email 30 and 7 days out.
const WARRANTY_DAYS = 30;
const warrantyTriggers = dl => dl === 30 || dl === 7;

const billItem = (b, solo) => {
  const shared = !b.owner || b.owner === "shared";
  const halfOf = b.bradPaid ? "maryBeth" : b.maryBethPaid ? "brad" : null;
  const who = shared
    ? (!halfOf ? "shared" : halfOf === solo ? "your half" : `${NAMES[halfOf]}'s half`)
    : (b.owner === solo ? "yours" : NAMES[b.owner]);
  const amount = shared && halfOf ? b.amount / 2 : b.amount;
  return { title: `${b.name} ${fmt(amount)}`, tag: `Bill, ${who}` };
};
const owes = (b, key) => (!b.owner || b.owner === "shared") ? !(key === "brad" ? b.bradPaid : b.maryBethPaid) : b.owner === key;

// Everything with a due date.
function itemsFor(data, settings, people, today) {
  const solo = people.length === 1 ? people[0].key : null;
  const sharedOn = !!settings.sharedTodoEnabled;
  const isMonday = today.getDay() === 1;
  const todo = (i, tag) => {
    const dl = daysUntil(i.due, today);
    return { due: i.due, dl, isBill: false, triggers: todoTriggers(i, dl, isMonday), title: i.text, tag, note: clip(i.notes, 140) };
  };
  const personal = people.flatMap(p => settings.todoEnabled?.[p.key] === false ? [] :
    sortOpenTodos(data["fp2:todos"]?.[p.key]).filter(i => i.due && !(sharedOn && i.sharedId)).map(i => todo(i, solo ? "" : p.label)));
  const shared = sharedOn ? sortOpenTodos(data["fp2:sharedTodos"]).filter(i => i.due).map(i => todo(i, "Shared list")) : [];
  const bills = (data["fp2:bills"] || []).filter(b => b.dueDate && !billPaid(b) && people.some(p => owes(b, p.key))).map(b => {
    const dl = daysUntil(b.dueDate, today);
    return { due: b.dueDate, dl, isBill: true, triggers: billTriggers(dl), ...billItem(b, solo) };
  });
  return [...personal, ...shared, ...bills].sort((a, b) => a.due.localeCompare(b.due));
}

const dueRow = (i, dated) => ({ title: i.title, meta: join([dated && longDate(i.due), i.tag]), note: i.note, strong: true });

// The whole family calendar, so a kid's practice or the other parent's shift
// isn't missed; the reader's own and family events are the bold ones.
function eventRows(events, key, people) {
  const solo = people.length === 1 ? people[0].key : null;
  return eventsOnDay(events, key).map(ev => {
    const owners = ev.owners?.length ? ev.owners : ev.owner ? [ev.owner] : [];
    const names = owners.filter(k => NAMES[k]).sort((a, b) => (b === solo) - (a === solo)).map(k => k === solo ? "You" : NAMES[k]);
    const multi = !ev.repeatYearly && !!ev.endDate && ev.endDate !== ev.date;
    const timed = !!ev.time && (!multi || ev.date === key);
    return {
      at: timed ? ev.time : "",
      lead: timed ? fmtTime(ev.time) : "All day",
      title: displayTitle(ev, key) || "Untitled event",
      meta: join([
        names.join(" + "),
        timed && !multi && ev.endTime && `until ${fmtTime(ev.endTime)}`,
        multi && ev.endDate !== key && `through ${longDate(ev.endDate)}`,
        multi && ev.endDate === key && ev.endTime && `ends ${fmtTime(ev.endTime)}`,
      ]),
      note: clip(ev.notes, 120),
      strong: owners.includes("family") || people.some(p => owners.includes(p.key)),
    };
  }).sort((a, b) => a.at.localeCompare(b.at));
}

const dinnerOn = (data, date) => normalizeWeek(data["fp2:mealPlans"]?.[weekKeyOf(date)])[dayName(date)].Dinner.trim();

// The reader's chores and the kids', following the app's own show/hide toggles.
function choreRows(data, settings, people, today) {
  const solo = people.length === 1 ? people[0].key : null;
  const key = localISO(today);
  return [...people, ...KIDS].filter(u => canShowChoreRow(settings, u.key)).flatMap(u => {
    const tasks = (data["fp2:chores"] || []).filter(c => c.assignee === u.key).flatMap(c => {
      if (c.days?.length) return c.days.includes(dayName(today)) && !c.donedays?.[key] ? [c.task] : [];
      if (c.done || !c.due || c.due > key) return [];
      return [`${c.task} (${c.due === key ? "due today" : `was due ${shortDate(c.due)}`})`];
    });
    return tasks.length ? [{ lead: u.key === solo ? "You" : u.label, title: tasks.join(", ") }] : [];
  });
}

// Home & Yard jobs left this week, the same ones the garage TV shows. Listed
// whenever an email goes out, but they never send one on their own.
function upkeepRows(data, today) {
  if (!data["fp2:upkeep"]) return [];
  const todayIso = localISO(today);
  const jobs = upkeepWeek(data["fp2:upkeep"], today);
  const rows = jobs.slice(0, UPKEEP_LIMIT).map(j => ({
    lead: j.date === todayIso ? "Today" : new Date(j.date + "T12:00:00").toLocaleDateString("en-US", { weekday: "short" }),
    title: j.title,
    meta: j.st === "late" ? "Past due" : j.st === "lawn" ? "Lawn program" : "",
  }));
  const more = jobs.length - UPKEEP_LIMIT;
  return more > 0 ? [...rows, { title: `And ${more} more on Home & Yard` }] : rows;
}

// Tools and appliances from Home info whose warranty ends within 30 days.
function warrantyItems(data, today) {
  return (data["fp2:equipment"] || []).filter(e => e?.warrantyEnd && e.name).map(e => {
    const dl = daysUntil(e.warrantyEnd, today);
    return { due: e.warrantyEnd, dl, triggers: warrantyTriggers(dl), name: e.name, notes: e.warrantyNotes };
  }).filter(w => w.dl >= 0 && w.dl <= WARRANTY_DAYS).sort((a, b) => a.due.localeCompare(b.due));
}
const warrantyRow = w => ({
  title: `${w.name} warranty ends ${longDate(w.due)}`,
  meta: w.dl === 0 ? "Today" : `In ${plural(w.dl, "day")}`,
  note: clip(w.notes, 120),
});

const celebrationRows = (events, today) => [2, 3, 4, 5, 6, 7].flatMap(n => {
  const key = localISO(addDays(today, n));
  return eventsOnDay(events, key).filter(ev => ["birthday", "anniversary", "memorial"].includes(ev.category))
    .map(ev => ({ due: key, title: displayTitle(ev, key), meta: join([longDate(key), ev.category === "memorial" && yearsSince(ev, key)]) }));
});

// Bill names and amounts stay out of the subject, which shows on lock screens.
function subjectFor(items, eventCount, today, warranties = []) {
  const label = list => list.length === 1 && !list[0].isBill ? clip(list[0].title, 40)
    : list.every(i => i.isBill) ? plural(list.length, "bill") : `${list.length}`;
  const dueToday = items.filter(i => i.dl === 0);
  const tomorrow = items.filter(i => i.dl === 1);
  const later = items.filter(i => i.dl > 1 && i.triggers);
  const past = items.filter(i => i.dl < 0 && i.triggers);
  const due = dueToday.length ? `${label(dueToday)} due today${tomorrow.length ? `, ${tomorrow.length} tomorrow` : ""}`
    : tomorrow.length ? `${label(tomorrow)} due tomorrow`
    : later.length ? (later.every(i => i.due === later[0].due) ? `${label(later)} due ${longDate(later[0].due)}` : `${later.length} coming up`)
    : past.length ? `${past.length} past due`
    : warranties.length ? (warranties.length === 1 ? `${clip(warranties[0].name, 40)} warranty ends ${longDate(warranties[0].due)}` : `${warranties.length} warranties ending soon`)
    : "your morning summary";
  return `${longDate(localISO(today))}: ${join([due, eventCount && plural(eventCount, "event") + " today"])}`;
}

function compose(data, people, today, force) {
  const settings = { ...D.appSettings, ...data["fp2:appSettings"] };
  const items = itemsFor(data, settings, people, today);
  const events = (data["fp2:events"] || []).filter(ev => ev?.date);
  const todayEvents = eventRows(events, localISO(today), people);
  const warranties = warrantyItems(data, today);
  const warrantyDue = warranties.filter(w => w.triggers);
  if (!items.some(i => i.triggers) && !todayEvents.length && !warrantyDue.length && !force) return null;

  const tomorrowEvents = eventRows(events, localISO(addDays(today, 1)), people);
  const tonight = dinnerOn(data, today);
  const nextDinner = dinnerOn(data, addDays(today, 1));
  const week = [
    ...items.filter(i => i.dl >= 2 && i.dl <= 7).map(i => ({ due: i.due, ...dueRow(i, true) })),
    ...celebrationRows(events, today),
  ].sort((a, b) => a.due.localeCompare(b.due));
  const past = items.filter(i => i.dl < 0 && !i.isBill);
  const hidden = past.length - PAST_DUE_LIMIT;
  // Past-due bills are usually paid but never entered, so only a count.
  const oldBills = items.filter(i => i.dl < 0 && i.isBill).length;

  const sections = [
    { title: "Due today", tone: "urgent", rows: items.filter(i => i.dl === 0).map(i => dueRow(i)) },
    { title: "Today's calendar", rows: todayEvents },
    { title: "Dinner tonight", rows: tonight ? [{ title: tonight }] : [] },
    { title: "Chores today", rows: choreRows(data, settings, people, today) },
    { title: "Due tomorrow", rows: items.filter(i => i.dl === 1).map(i => dueRow(i)) },
    { title: "Tomorrow", rows: [...tomorrowEvents, ...(nextDinner ? [{ lead: "Dinner", title: nextDinner }] : [])] },
    { title: "Coming up this week", rows: week },
    { title: "Home & Yard this week", rows: upkeepRows(data, today) },
    { title: "Warranties ending soon", rows: warranties.map(warrantyRow) },
    { title: "Past due", tone: "late", rows: [...past.slice(0, PAST_DUE_LIMIT).map(i => dueRow(i, true)), ...(hidden > 0 ? [{ title: `And ${hidden} more in Family Hub` }] : [])] },
  ].filter(s => s.rows.length);

  const mail = {
    greeting: `Good morning, ${people.map(p => p.label).join(" and ")}`,
    date: today.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }),
    preview: join([todayEvents[0] && `${todayEvents[0].lead}: ${clip(todayEvents[0].title, 50)}`, tonight && `Dinner: ${clip(tonight, 40)}`]) || "Your Family Hub morning summary",
    sections,
    footnote: oldBills ? `${plural(oldBills, "past-due bill")} ${oldBills === 1 ? "is" : "are"} not marked paid in Family Hub.` : "",
    empty: sections.length || oldBills ? "" : "Nothing due and nothing on the calendar.",
  };
  return { subject: subjectFor(items, todayEvents.length, today, warrantyDue), text: renderText(mail), html: renderHtml(mail) };
}

function renderText({ greeting, date, sections, footnote, empty }) {
  const line = r => `  - ${r.lead ? `${r.lead}: ` : ""}${r.title}${r.meta ? ` (${r.meta})` : ""}${r.note ? ` - ${r.note}` : ""}`;
  return [
    greeting, date, "",
    ...sections.flatMap(s => [s.title.toUpperCase(), ...s.rows.map(line), ""]),
    ...(footnote ? [footnote, ""] : []),
    ...(empty ? [empty, ""] : []),
    `Open Family Hub: ${APP_URL}`,
  ].join("\n");
}

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Light colours are inline because Gmail keeps those; the media query is the
// dark version for mail apps that honour it (Gmail's app re-colours by itself).
const DARK_CSS = "@media (prefers-color-scheme:dark){.bg{background:#111214!important}.card{background:#1c1e22!important;border-color:#30333a!important}.tx{color:#ececec!important}.sub{color:#a9afb9!important}.ln{border-color:#30333a!important}.head{color:#dcbc62!important}.urgent{color:#ff8f85!important}.late{color:#ffb866!important}.btn{background:#dcbc62!important;color:#17150d!important}}";
const TONES = { head: "#80641a", urgent: "#b42318", late: "#97540a" };

function htmlRow(r) {
  const lead = r.lead ? `<td class="sub" valign="top" width="76" style="width:76px;padding:9px 10px 9px 0;font-size:13px;line-height:22px;color:#5f6673">${esc(r.lead)}</td>` : "";
  const meta = r.meta ? `<div class="sub" style="font-size:13px;line-height:19px;color:#5f6673">${esc(r.meta)}</div>` : "";
  const note = r.note ? `<div class="sub" style="font-size:13px;line-height:19px;color:#5f6673;font-style:italic">${esc(r.note)}</div>` : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="ln" style="border-top:1px solid #e6e8eb"><tr>${lead}<td valign="top" style="padding:9px 0;word-break:break-word"><div class="tx" style="font-size:16px;line-height:22px;color:#1d2129;font-weight:${r.strong ? 600 : 400}">${esc(r.title)}</div>${meta}${note}</td></tr></table>`;
}

function renderHtml({ greeting, date, preview, sections, footnote, empty }) {
  const section = ({ title, tone = "head", rows }) =>
    `<div class="${tone}" style="margin:20px 0 6px;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${TONES[tone]}">${esc(title)}</div>${rows.map(htmlRow).join("")}`;
  const paragraph = text => text ? `<div class="sub" style="margin-top:18px;font-size:14px;line-height:20px;color:#5f6673">${esc(text)}</div>` : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>Family Hub</title>
<style>${DARK_CSS}</style>
</head>
<body class="bg" style="margin:0;padding:0;background:#f2f3f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${esc(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="bg" style="background:#f2f3f5"><tr><td align="center" style="padding:12px 8px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px"><tr><td class="card" align="left" style="background:#ffffff;border:1px solid #e6e8eb;border-radius:12px;padding:20px 18px">
<div class="tx" style="font-size:21px;line-height:27px;font-weight:700;color:#1d2129">${esc(greeting)}</div>
<div class="sub" style="font-size:14px;line-height:20px;color:#5f6673">${esc(date)}</div>
${sections.map(section).join("\n")}
${paragraph(footnote)}${paragraph(empty)}
<div style="margin-top:22px"><a class="btn" href="${APP_URL}" style="display:block;padding:13px;border-radius:8px;background:#80641a;color:#ffffff;font-size:16px;font-weight:700;text-align:center;text-decoration:none">Open Family Hub</a></div>
</td></tr></table>
</td></tr></table>
</body>
</html>`;
}

// recipients maps a parent key to an email address. Parents who share an
// address get one combined email.
function buildEmails(data, today, recipients, force = false) {
  const byAddress = new Map();
  for (const p of PARENTS) {
    const to = recipients[p.key];
    if (to) byAddress.set(to, [...(byAddress.get(to) || []), p]);
  }
  return [...byAddress].map(([to, people]) => {
    const mail = compose(data, people, today, force);
    return mail && { to, ...mail };
  }).filter(Boolean);
}

export { buildEmails };
