import { test, expect } from "@playwright/test";
import { rollForwardRecurring } from "../src/constants.js";

const paid = (dueDate, extra = {}) => ({ id: 1, name: "Water", owner: "shared", recurring: true, amount: 40, dueDate, bradPaid: true, maryBethPaid: true, ...extra });

test("a paid monthly bill gets one copy next month", () => {
  const out = rollForwardRecurring([paid("2026-12-10", { covers: "2026-12" })], "2026-12-07");
  expect(out.map(b => b.dueDate)).toEqual(["2026-12-10", "2027-01-10"]);
  expect(out[1]).toMatchObject({ covers: "2027-01", bradPaid: false, recurringId: 1 });
});

test("a deleted copy stays deleted", () => {
  const [source] = rollForwardRecurring([paid("2026-12-10")], "2026-12-07");
  const list = [source];
  expect(rollForwardRecurring(list, "2026-12-07")).toBe(list);
});

test("month-end due dates return to the 31st after February", () => {
  const feb = rollForwardRecurring([paid("2027-01-31")], "2027-01-31")[1];
  expect(feb.dueDate).toBe("2027-02-28");
  const mar = rollForwardRecurring([{ ...feb, bradPaid: true, maryBethPaid: true }], "2027-02-28")[1];
  expect(mar.dueDate).toBe("2027-03-31");
});

test("back-filled old months create nothing", () => {
  const list = [paid("2026-09-10")];
  expect(rollForwardRecurring(list, "2026-12-07")).toBe(list);
});

test("two monthly bills with the same name each get a copy", () => {
  const out = rollForwardRecurring([paid("2026-12-05", { owner: "brad" }), paid("2026-12-20", { id: 2, owner: "maryBeth" })], "2026-12-07");
  expect(out.slice(2).map(b => [b.owner, b.dueDate])).toEqual([["brad", "2027-01-05"], ["maryBeth", "2027-01-20"]]);
});

test("a bill paid two months late still repeats, in the current month", () => {
  const out = rollForwardRecurring([paid("2026-10-10", { covers: "2026-10" })], "2026-12-08");
  expect(out[1]).toMatchObject({ dueDate: "2026-12-10", covers: "2026-12", bradPaid: false });
});
