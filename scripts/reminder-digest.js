// Turns a store.dump() snapshot into the reminder emails for one morning.
// Pure (no network, no sending) so tests/reminders.spec.js can cover it.
import { D, billPaid, daysUntil, fmt, sortOpenTodos } from "../src/constants.js";

const APP_URL = "https://justadivebum26.github.io/family-hub/";
const PARENTS = [{ key: "brad", label: "Brad" }, { key: "maryBeth", label: "Mary Beth" }];

const longDate = iso => new Date(iso + "T12:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

// Past-due to-dos only trigger an email on Mondays, so one forgotten item
// doesn't turn into a daily nag. They're listed whenever an email goes out.
const todoTriggers = (i, dl, isMonday) => dl === 0 || dl === 1 || (dl === 7 && i.remind === "week") || (dl < 0 && isMonday);
const billTriggers = dl => dl === 0 || dl === 1 || dl === 3;

const billLine = b => {
  const shared = !b.owner || b.owner === "shared";
  const who = shared ? (b.bradPaid ? "Mary Beth's half" : b.maryBethPaid ? "Brad's half" : "shared") : PARENTS.find(p => p.key === b.owner)?.label;
  const amount = shared && (b.bradPaid || b.maryBethPaid) ? b.amount / 2 : b.amount;
  return `${b.name} ${fmt(amount)} (bill, ${who})`;
};
const owes = (b, key) => (!b.owner || b.owner === "shared") ? !(key === "brad" ? b.bradPaid : b.maryBethPaid) : b.owner === key;

function itemsFor(data, people, today) {
  const settings = { ...D.appSettings, ...data["fp2:appSettings"] };
  const sharedOn = !!settings.sharedTodoEnabled;
  const isMonday = today.getDay() === 1;
  const todo = (i, tag) => {
    const dl = daysUntil(i.due, today);
    return { due: i.due, dl, isBill: false, triggers: todoTriggers(i, dl, isMonday), line: `${i.text} (${tag})${i.notes ? ` - ${i.notes}` : ""}` };
  };
  const personal = people.flatMap(p => settings.todoEnabled?.[p.key] === false ? [] :
    sortOpenTodos(data["fp2:todos"]?.[p.key]).filter(i => i.due && !(sharedOn && i.sharedId)).map(i => todo(i, p.label)));
  const shared = sharedOn ? sortOpenTodos(data["fp2:sharedTodos"]).filter(i => i.due).map(i => todo(i, "shared list")) : [];
  const bills = (data["fp2:bills"] || []).filter(b => b.dueDate && !billPaid(b) && people.some(p => owes(b, p.key))).map(b => {
    const dl = daysUntil(b.dueDate, today);
    return { due: b.dueDate, dl, isBill: true, triggers: billTriggers(dl), line: billLine(b) };
  });
  return [...personal, ...shared, ...bills].sort((a, b) => a.due.localeCompare(b.due));
}

function compose(items, force) {
  const triggered = items.filter(i => i.triggers);
  if (!triggered.length && !force) return null;
  const section = (title, list, dated) => list.length ? [title, ...list.map(i => `  - ${i.line}${dated ? ` - ${longDate(i.due)}` : ""}`), ""] : [];
  const todayList = items.filter(i => i.dl === 0);
  const tomorrow = items.filter(i => i.dl === 1);
  const week = items.filter(i => i.dl >= 2 && i.dl <= 7);
  const past = items.filter(i => i.dl < 0 && !i.isBill);
  // Past-due bills are usually paid but never entered, so only a count.
  const oldBills = items.filter(i => i.dl < 0 && i.isBill).length;
  const body = [
    ...section("DUE TODAY", todayList),
    ...section("DUE TOMORROW", tomorrow),
    ...section("COMING UP THIS WEEK", week, true),
    ...section("STILL OPEN (past due date)", past, true),
    ...(oldBills ? [`${oldBills} past-due bill${oldBills === 1 ? " is" : "s are"} not marked paid in Family Hub.`, ""] : []),
  ];
  const counts = [todayList.length && `${todayList.length} due today`, tomorrow.length && `${tomorrow.length} due tomorrow`].filter(Boolean);
  const subject = counts.length ? counts.join(", ") : triggered.some(i => i.dl > 1) ? "coming up soon" : triggered.length ? "still open past due" : "test reminder";
  return {
    subject: `Family Hub: ${subject}`,
    text: [...(body.length ? body : ["Nothing with a due date is coming up.", ""]), `Open Family Hub: ${APP_URL}`].join("\n"),
  };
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
    const mail = compose(itemsFor(data, people, today), force);
    return mail && { to, ...mail };
  }).filter(Boolean);
}

export { buildEmails };
