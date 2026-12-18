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

const PEOPLE = ["brad", "maryBeth"];
const logDay = h => { const d = new Date(Math.floor(h.id)); return isNaN(d) ? paidISO(h.date) : localISO(d); };

// One row per bill that matches. Bills cleared with "Delete All Paid" only live
// in the payment log, so those come back as log rows (amount = the parts logged).
export function searchBills({ bills = [], history = [], q = "", from = "", to = "" }) {
  const needle = q.trim().toLowerCase();
  let lo = from || to, hi = to || from;
  if (lo && hi && lo > hi) [lo, hi] = [hi, lo];
  const log = history.filter(h => h.type !== "settle");
  const rows = bills.map(b => {
    const pays = PEOPLE.filter(p => p === "brad" ? b.bradPaid : b.maryBethPaid).map(p => {
      const h = log.find(x => x.billId === b.id && x.person === p);
      return { person: p, iso: h ? logDay(h) : paidISO(p === "brad" ? b.bradPaidDate : b.maryBethPaidDate) };
    });
    return { key: "b" + b.id, bill: b, name: b.name || "", payee: b.payee || "", dueDate: b.dueDate || "", amount: +b.amount || 0, pays };
  });
  const have = new Set(bills.map(b => b.id)), gone = new Map();
  log.filter(h => !have.has(h.billId)).forEach(h => {
    const k = h.billId ?? `${h.billName}|${h.dueDate}`;
    const r = gone.get(k) || { key: "h" + k, bill: null, name: h.billName || "", payee: "", dueDate: h.dueDate || "", amount: 0, pays: [] };
    r.amount += +h.amount || 0;
    r.pays.push({ person: h.person, iso: logDay(h) });
    gone.set(k, r);
  });
  const last = r => r.pays.reduce((m, p) => p.iso > m ? p.iso : m, "") || r.dueDate;
  return [...rows, ...gone.values()]
    .filter(r => !needle || r.name.toLowerCase().includes(needle) || r.payee.toLowerCase().includes(needle))
    .filter(r => !lo || r.pays.some(p => p.iso && p.iso >= lo && p.iso <= hi))
    .sort((a, b) => last(b).localeCompare(last(a)));
}
