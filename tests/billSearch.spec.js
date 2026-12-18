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
