import { test, expect } from "@playwright/test";
import { buildEmails } from "../scripts/reminder-digest.js";

const house = { brad: "house@example.com", maryBeth: "house@example.com" };
const split = { brad: "b@example.com", maryBeth: "m@example.com" };
const wed = new Date(2026, 11, 9, 7);
const mon = new Date(2026, 11, 14, 7);
const todo = (id, text, due, extra = {}) => ({ id, text, due, done: false, ...extra });
const data = extra => ({ "fp2:appSettings": { sharedTodoEnabled: true }, ...extra });

test("nothing due, undated or finished items: no email", () => {
  const d = data({ "fp2:todos": { brad: [todo(1, "undated", ""), todo(2, "done", "2026-12-09", { done: true }), todo(3, "later", "2026-12-14")] } });
  expect(buildEmails(d, wed, house)).toEqual([]);
});

test("a week ahead only when asked for", () => {
  const d = remind => data({ "fp2:sharedTodos": [todo(1, "Renew tags", "2026-12-16", { remind })] });
  expect(buildEmails(d(""), wed, house)).toEqual([]);
  expect(buildEmails(d("week"), wed, house)[0].text).toContain("Renew tags");
});

test("shared address gets one email; separate addresses only see their own to-dos", () => {
  const d = data({ "fp2:todos": { brad: [todo(1, "Brad thing", "2026-12-09")], maryBeth: [todo(2, "MB thing", "2026-12-10")] } });
  const one = buildEmails(d, wed, house);
  expect(one).toHaveLength(1);
  expect(one[0].subject).toBe("Family Hub: 1 due today, 1 due tomorrow");
  const two = buildEmails(d, wed, split);
  expect(two.find(m => m.to === "b@example.com").text).not.toContain("MB thing");
  expect(two.find(m => m.to === "m@example.com").text).not.toContain("Brad thing");
});

test("a shared copy of a personal item is listed once", () => {
  const d = data({ "fp2:todos": { brad: [todo(1, "Call vet", "2026-12-09", { sharedId: 5 })] }, "fp2:sharedTodos": [todo(5, "Call vet", "2026-12-09")] });
  expect(buildEmails(d, wed, house)[0].text.match(/Call vet/g)).toHaveLength(1);
});

test("past-due to-dos send on Mondays only", () => {
  const d = data({ "fp2:sharedTodos": [todo(1, "Old one", "2026-12-01")] });
  expect(buildEmails(d, wed, house)).toEqual([]);
  expect(buildEmails(d, mon, house)[0].text).toContain("STILL OPEN");
});

test("bills: unpaid parts only, paid and past-due ones never trigger", () => {
  const bill = (name, dueDate, extra) => ({ id: name, name, amount: 100, owner: "shared", dueDate, ...extra });
  const d = data({ "fp2:bills": [bill("Electric", "2026-12-12", { bradPaid: true }), bill("Water", "2026-12-09", { bradPaid: true, maryBethPaid: true })] });
  const mails = buildEmails(d, wed, split);
  expect(mails.map(m => m.to)).toEqual(["m@example.com"]);
  expect(mails[0].text).toContain("Electric $50 (bill, Mary Beth's half)");
  expect(mails[0].text).not.toContain("Water");
  expect(buildEmails(data({ "fp2:bills": [bill("Old", "2026-11-01", {})] }), mon, house)).toEqual([]);
});
