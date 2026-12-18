import { localISO } from "./constants.js";

// Paid dates were saved with toLocaleDateString(), so on these phones they read
// "12/17/2026". Older or hand-entered ones may already be ISO.
export const paidISO = s => {
  const t = String(s || "").trim();
  if (!t) return "";
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (m) return `${m[3]}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
  const d = new Date(t);
  return isNaN(d) ? "" : localISO(d);
};

export const PEOPLE = ["brad", "maryBeth"];
const shared = b => !b.owner || b.owner === "shared";
const partOf = (b, p) => shared(b) ? (+b.amount || 0) / 2 : b.owner === p ? +b.amount || 0 : 0;
// v70 briefly let one person pay a shared bill "in full" (paidBy).
const paidPart = (b, p) => b.paidBy ? (b.paidBy === p ? +b.amount || 0 : 0) : partOf(b, p);
const logDay = h => { const d = new Date(Math.floor(h.id)); return isNaN(d) ? paidISO(h.date) : localISO(d); };
const lower = s => (s || "").trim().toLowerCase();

// Every bill payment as one row per person: who paid, which day, their part.
// A bill still in the list is the record of who paid; the payment log supplies
// the exact day. Bills gone from the list ("Delete All Paid", or deleted after
// paying) only survive in the log, so their log entries stand in for them.
export function paymentRows({ bills = [], history = [], templates = [] }) {
  const log = history.filter(h => h.type !== "settle");
  const catOf = name => (bills.find(b => lower(b.name) === lower(name) && b.category) || templates.find(t => lower(t.name) === lower(name)) || {}).category || "";
  const rows = [];
  bills.forEach(b => PEOPLE.forEach(p => {
    if (!(p === "brad" ? b.bradPaid : b.maryBethPaid)) return;
    const h = log.find(x => x.billId === b.id && x.person === p);
    const amount = h ? +h.amount || 0 : paidPart(b, p);
    if (!amount && !h) return;
    rows.push({ key: `b${b.id}${p}`, billId: b.id, bill: b, name: b.name || "", payee: b.payee || "", category: b.category || "", dueDate: b.dueDate || "", person: p, iso: h ? logDay(h) : paidISO(p === "brad" ? b.bradPaidDate : b.maryBethPaidDate), amount, fromLog: false });
  }));
  const have = new Set(bills.map(b => b.id));
  log.filter(h => !have.has(h.billId)).forEach(h => rows.push({ key: `h${h.id}`, billId: h.billId ?? `${h.billName}|${h.dueDate}`, bill: null, name: h.billName || "", payee: "", category: catOf(h.billName), dueDate: h.dueDate || "", person: h.person, iso: logDay(h), amount: +h.amount || 0, fromLog: true }));
  return rows;
}

// One row per bill that matches.
export function searchBills({ bills = [], history = [], q = "", from = "", to = "" }) {
  const needle = lower(q);
  let lo = from || to, hi = to || from;
  if (lo && hi && lo > hi) [lo, hi] = [hi, lo];
  const pays = paymentRows({ bills, history });
  const rows = bills.map(b => ({ key: "b" + b.id, bill: b, name: b.name || "", payee: b.payee || "", dueDate: b.dueDate || "", amount: +b.amount || 0, pays: pays.filter(p => p.bill === b) }));
  const gone = new Map();
  pays.filter(p => p.fromLog).forEach(p => {
    const r = gone.get(p.billId) || { key: "h" + p.billId, bill: null, name: p.name, payee: "", dueDate: p.dueDate, amount: 0, pays: [] };
    r.amount += p.amount;
    r.pays.push(p);
    gone.set(p.billId, r);
  });
  const last = r => r.pays.reduce((m, p) => p.iso > m ? p.iso : m, "") || r.dueDate;
  return [...rows, ...gone.values()]
    .filter(r => !needle || r.name.toLowerCase().includes(needle) || r.payee.toLowerCase().includes(needle))
    .filter(r => !lo || r.pays.some(p => p.iso && p.iso >= lo && p.iso <= hi))
    .sort((a, b) => last(b).localeCompare(last(a)));
}

export const shiftMk = (mk, n) => { const [y, m] = mk.split("-").map(Number); return localISO(new Date(y, m - 1 + n, 1)).slice(0, 7); };

// Totals per person for `count` months ending at `endMk`, oldest first.
export function monthlyTotals(rows, endMk, count = 12) {
  return Array.from({ length: count }, (_, i) => shiftMk(endMk, i - count + 1)).map(mk => {
    const t = { mk, total: 0, n: 0 };
    PEOPLE.forEach(p => { t[p] = 0; });
    rows.forEach(r => { if (r.iso.slice(0, 7) === mk && r.person in t) { t[r.person] += r.amount; t.total += r.amount; t.n++; } });
    return t;
  });
}

// Payments made in one month, whatever month the bill was due.
export function monthReport(rows, mk, history = []) {
  const list = rows.filter(r => r.iso.slice(0, 7) === mk).sort((a, b) => a.iso.localeCompare(b.iso) || a.name.localeCompare(b.name));
  const by = {};
  PEOPLE.forEach(p => { const l = list.filter(r => r.person === p); by[p] = { list: l, total: l.reduce((s, r) => s + r.amount, 0) }; });
  const cats = new Map();
  list.forEach(r => { const k = r.category || "Other", c = cats.get(k) || { cat: k, total: 0, brad: 0, maryBeth: 0 }; c.total += r.amount; if (r.person in c) c[r.person] += r.amount; cats.set(k, c); });
  const late = list.filter(r => r.dueDate && r.iso > r.dueDate).length;
  const payBacks = history.filter(h => h.type === "settle" && logDay(h).slice(0, 7) === mk).map(h => ({ person: h.person, iso: logDay(h), amount: +h.amount || 0 }));
  return { list, by, total: list.reduce((s, r) => s + r.amount, 0), cats: [...cats.values()].sort((a, b) => b.total - a.total), late, payBacks };
}

const csvCell = v => { const s = String(v ?? ""); return /^[=+\-@]/.test(s) ? `"'${s.replace(/"/g, '""')}"` : /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
export const reportCSV = (list, nm) => [["Date paid", "Bill", "Payee", "Category", "Paid by", "Amount", "Due date"], ...list.map(r => [r.iso, r.name, r.payee, r.category, nm[r.person] || r.person, r.amount.toFixed(2), r.dueDate])].map(r => r.map(csvCell).join(",")).join("\n");
