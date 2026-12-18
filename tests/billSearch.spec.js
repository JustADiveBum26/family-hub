import { test, expect } from "@playwright/test";
import { paidISO, searchBills } from "../src/billSearch.js";

const bills = [
  { id: 1, name: "Electric", payee: "Ameren", owner: "shared", amount: 120, dueDate: "2026-11-10", bradPaid: true, bradPaidDate: "11/8/2026", maryBethPaid: true, maryBethPaidDate: "11/12/2026" },
  { id: 2, name: "Water", owner: "brad", amount: 40, dueDate: "2026-12-05", bradPaid: true, bradPaidDate: "12/3/2026" },
  { id: 3, name: "Electric", owner: "shared", amount: 130, dueDate: "2026-12-10" },
];
const history = [
  { id: new Date(2026, 9, 2, 9).getTime(), billId: 99, billName: "Trash", person: "maryBeth", amount: 15, date: "10/2/2026", dueDate: "2026-10-01" },
  { id: new Date(2026, 9, 2, 9).getTime() + 1, type: "settle", person: "brad", amount: 50, date: "10/2/2026" },
];
const names = rows => rows.map(r => `${r.name} ${r.dueDate}`);

test("paid dates in US or ISO form read as ISO days", () => {
  expect(paidISO("12/3/2026")).toBe("2026-12-03");
  expect(paidISO("2026-12-03")).toBe("2026-12-03");
  expect(paidISO("")).toBe("");
});

test("name search is partial, ignores case, and covers the payee", () => {
  expect(names(searchBills({ bills, history, q: "elec" }))).toEqual(["Electric 2026-12-10", "Electric 2026-11-10"]);
  expect(names(searchBills({ bills, history, q: "AMEREN" }))).toEqual(["Electric 2026-11-10"]);
});

test("one date finds bills paid that day, two dates a range", () => {
  expect(names(searchBills({ bills, history, from: "2026-12-03" }))).toEqual(["Water 2026-12-05"]);
  expect(names(searchBills({ bills, history, from: "2026-11-01", to: "2026-11-30" }))).toEqual(["Electric 2026-11-10"]);
  expect(names(searchBills({ bills, history, from: "2026-11-30", to: "2026-11-01" }))).toEqual(["Electric 2026-11-10"]);
});

test("bills only left in the payment log still turn up, settle-ups don't", () => {
  const r = searchBills({ bills, history, from: "2026-10-02" });
  expect(names(r)).toEqual(["Trash 2026-10-01"]);
  expect(r[0]).toMatchObject({ bill: null, amount: 15 });
});

test("name and date together narrow it down", () => {
  expect(names(searchBills({ bills, history, q: "electric", from: "2026-12-01", to: "2026-12-31" }))).toEqual([]);
});

import { paymentRows, monthlyTotals, monthReport, reportCSV } from "../src/billSearch.js";

const at = (y, m, d) => new Date(y, m - 1, d, 10).getTime();
const rBills = [
  // Due in November, but Brad paid his half Dec 2 and Mary Beth hers Nov 28.
  { id: 10, name: "Electric", category: "Utilities", owner: "shared", amount: 100, dueDate: "2026-11-30", bradPaid: true, bradPaidDate: "12/2/2026", maryBethPaid: true, maryBethPaidDate: "11/28/2026" },
  { id: 11, name: "Phone", category: "Phone", owner: "brad", amount: 80, dueDate: "2026-12-15", bradPaid: true, bradPaidDate: "12/10/2026" },
  { id: 12, name: "Car", category: "Auto", owner: "maryBeth", amount: 300, dueDate: "2026-12-20" },
  { id: 13, name: "Old v70", owner: "shared", amount: 60, dueDate: "2026-12-01", paidBy: "maryBeth", bradPaid: true, maryBethPaid: true, maryBethPaidDate: "12/1/2026", bradPaidDate: "12/1/2026" },
];
const rLog = [
  { id: at(2026, 12, 3), billId: 10, billName: "Electric", person: "brad", amount: 50, date: "12/3/2026", dueDate: "2026-11-30" },
  { id: at(2026, 12, 5), billId: 77, billName: "Phone", person: "brad", amount: 75, date: "12/5/2026", dueDate: "2026-11-15" },
  { id: at(2026, 12, 6), type: "settle", person: "maryBeth", amount: 20, date: "12/6/2026" },
];

test("payments go by the day paid, with each person's part", () => {
  const rows = paymentRows({ bills: rBills, history: rLog, templates: [] });
  const dec = monthReport(rows, "2026-12", rLog);
  expect(dec.by.brad.list.map(r => [r.name, r.iso, r.amount])).toEqual([["Electric", "2026-12-03", 50], ["Phone", "2026-12-05", 75], ["Phone", "2026-12-10", 80]]);
  expect(dec.by.maryBeth.list.map(r => [r.name, r.amount])).toEqual([["Old v70", 60]]);
  expect(dec.total).toBe(265);
  expect(dec.late).toBe(2);
  expect(dec.payBacks).toEqual([{ person: "maryBeth", iso: "2026-12-06", amount: 20 }]);
  expect(dec.cats.map(c => [c.cat, c.total])).toEqual([["Phone", 155], ["Other", 60], ["Utilities", 50]]);
  expect(monthReport(rows, "2026-11").by.maryBeth.total).toBe(50);
});

test("monthly totals line up oldest to newest per person", () => {
  const rows = paymentRows({ bills: rBills, history: rLog });
  const t = monthlyTotals(rows, "2026-12", 3);
  expect(t.map(m => [m.mk, m.brad, m.maryBeth])).toEqual([["2026-10", 0, 0], ["2026-11", 0, 50], ["2026-12", 205, 60]]);
});

test("CSV has a header and keeps commas inside quotes", () => {
  const csv = reportCSV([{ iso: "2026-12-03", name: "Water, sewer", payee: "", category: "Utilities", person: "brad", amount: 50, dueDate: "2026-11-30" }], { brad: "Brad" });
  expect(csv.split("\n")).toEqual(["Date paid,Bill,Payee,Category,Paid by,Amount,Due date", '2026-12-03,"Water, sewer",,Utilities,Brad,50.00,2026-11-30']);
});
