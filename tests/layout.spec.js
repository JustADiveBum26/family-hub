import { test, expect } from "@playwright/test";
import fs from "node:fs";

const SHOTS = "test-results/shots";
fs.mkdirSync(SHOTS, { recursive: true });

const PHONE = { width: 390, height: 844 };
const TABLET = { width: 820, height: 1180 };
const LAPTOP = { width: 1366, height: 768 };
const TVS = [{ width: 1920, height: 1080 }, { width: 1366, height: 768 }, { width: 1280, height: 720 }];

const tag = v => `${v.width}x${v.height}`;

// Uncaught exceptions only: "failed to load" network noise is expected offline.
function trackErrors(page) {
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  return errors;
}

// Anything wider than the viewport means a sideways-scrolling page.
async function expectNoSidewaysScroll(page) {
  const r = await page.evaluate(() => {
    const w = window.innerWidth;
    const offenders = [...document.querySelectorAll("body *")]
      .filter(el => { const b = el.getBoundingClientRect(); return b.width > 0 && b.right > w + 1; })
      .slice(0, 5)
      .map(el => `${el.tagName.toLowerCase()} "${(el.textContent || "").trim().slice(0, 30)}"`);
    return { scrollWidth: document.documentElement.scrollWidth, w, offenders };
  });
  expect(r.scrollWidth, `page scrolls sideways; wide elements: ${r.offenders.join(" | ")}`).toBeLessThanOrEqual(r.w + 1);
}

// Informational (not a failure): buttons smaller than a comfortable touch target.
async function noteSmallTargets(page, testInfo, label) {
  const small = await page.evaluate(() =>
    [...document.querySelectorAll("button")]
      .filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 32; })
      .map(b => `${(b.textContent || "").trim().slice(0, 24) || "(icon)"} ${Math.round(b.getBoundingClientRect().height)}px`));
  if (small.length) testInfo.annotations.push({ type: "small-targets", description: `${label}: ${small.length} buttons under 32px tall: ${[...new Set(small)].slice(0, 12).join(", ")}` });
}

const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false });

// Adds one long-named account and debt first, so the rows are checked too.
async function checkFinanceSections(page, size) {
  for (const section of ["accounts", "debts", "budget", "goals", "overview"]) {
    await page.locator(`button[data-section="${section}"]`).click();
    if (section === "accounts" || section === "debts") {
      await page.getByPlaceholder(section === "accounts" ? "Main Checking" : "e.g. Mortgage").fill("A fairly long example name");
      await page.locator('input[type="number"][placeholder="0"]').first().fill("1234567");
      await page.getByRole("button", { name: "Add", exact: true }).click();
    }
    await expectNoSidewaysScroll(page);
    await shot(page, `${size}-finance-${section}`);
  }
}

for (const [name, vp, touch] of [["phone", PHONE, true], ["tablet", TABLET, true], ["laptop", LAPTOP, false]]) {
  test.describe(`${name} ${tag(vp)}`, () => {
    test.use({ viewport: vp, hasTouch: touch, isMobile: name === "phone" });

    test("public home screen fits", async ({ page }, testInfo) => {
      const errors = trackErrors(page);
      await page.goto("./");
      await expect(page.getByText("SIGN IN AS")).toBeVisible();
      await expectNoSidewaysScroll(page);
      await noteSmallTargets(page, testInfo, "public home");
      await shot(page, `${name}-public-home`);
      expect(errors).toEqual([]);
    });

    test("parent dashboards: every tab renders without crashing or sideways scroll", async ({ page }, testInfo) => {
      test.setTimeout(120000);
      const errors = trackErrors(page);
      for (const who of ["Brad", "Mary Beth"]) {
        await page.goto("./");
        await page.getByRole("button", { name: new RegExp(who) }).first().click();
        // No saved password offline, so this is the "create password" path.
        const pw = page.locator('input[type="password"]');
        await pw.nth(0).fill("layout-test");
        await pw.nth(1).fill("layout-test");
        await page.getByRole("button", { name: /Create Password and Sign In/ }).click();
        const tabs = page.locator("button[data-tab]");
        await expect(tabs.first()).toBeVisible();
        const collect = () => tabs.evaluateAll(els => els.map(e => e.getAttribute("data-tab")));
        const seen = new Set(await collect());
        for (const sel of ["button[data-group]", "button[data-more]"]) {
          if (await page.locator(sel).count()) {
            await page.locator(sel).click();
            (await collect()).forEach(i => seen.add(i));
            await page.locator(sel).click();
          }
        }
        const ids = [...seen];
        expect(ids.length).toBeGreaterThan(4);
        for (const id of ids) {
          const t = page.locator(`button[data-tab="${id}"]`);
          if (!(await t.count())) for (const sel of ["button[data-group]", "button[data-more]"]) {
            await page.locator(sel).click();
            if (await t.count()) break;
            await page.locator(sel).click();
          }
          await t.click();
          await page.waitForTimeout(150);
          await expectNoSidewaysScroll(page);
          await shot(page, `${name}-${who.replace(" ", "").toLowerCase()}-${id}`);
          if (id === "home") await noteSmallTargets(page, testInfo, `${who} home`);
          if (id === "finance") await checkFinanceSections(page, name);
        }
      }
      expect(errors).toEqual([]);
    });
  });
}

for (const vp of TVS) {
  test.describe(`tv ${tag(vp)}`, () => {
    test.use({ viewport: vp });

    test("TV wall display fits the screen with sign-in row visible", async ({ page }) => {
      const errors = trackErrors(page);
      await page.goto("./#tv");
      await expect(page.getByRole("button", { name: /Exit TV Mode/ })).toBeVisible();
      const m = await page.evaluate(() => {
        const exit = [...document.querySelectorAll("button")].find(b => /Exit TV Mode/.test(b.textContent));
        const r = exit.getBoundingClientRect();
        return { bottom: r.bottom, h: window.innerHeight, scrollH: document.documentElement.scrollHeight };
      });
      expect(m.bottom, "sign-in/exit row is pushed below the visible screen").toBeLessThanOrEqual(m.h);
      expect(m.scrollH, "TV page should never scroll").toBeLessThanOrEqual(m.h + 1);
      await expectNoSidewaysScroll(page);
      await shot(page, `tv-${tag(vp)}`);
      expect(errors).toEqual([]);
    });
  });
}

test.describe(`home and yard phone ${tag(PHONE)}`, () => {
  test.use({ viewport: PHONE, hasTouch: true, isMobile: true });
  test("Home & Yard is one column on a phone and its popups fit", async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto("./#upkeep");
    await expect(page.getByText("Yard this month")).toBeVisible();
    await expectNoSidewaysScroll(page);
    const yard = await page.getByText("Yard this month").boundingBox();
    const house = await page.getByText("House this month").boundingBox();
    expect(house.y, "House list should sit under the Yard list on a phone").toBeGreaterThan(yard.y + yard.height);
    await shot(page, `upkeep-phone-${tag(PHONE)}`);
    await page.getByRole("button", { name: "✓ Log a job" }).click();
    const logger = page.getByRole("dialog", { name: "Log a job" });
    await expect(logger).toBeVisible();
    await expectNoSidewaysScroll(page);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Home info" }).click();
    await expect(page.getByRole("dialog", { name: "Home info" })).toBeVisible();
    await expectNoSidewaysScroll(page);
    await page.getByRole("tab", { name: "🔌 Indoor appliances" }).click();
    await page.getByRole("button", { name: "Open Garbage disposal" }).click();
    await page.getByRole("button", { name: "✏️ Edit" }).click();
    await expect(page.getByLabel("Warranty ends", { exact: true })).toBeVisible();
    await expectNoSidewaysScroll(page);
    await page.keyboard.press("Escape");
    await page.locator("button[data-open]").first().click();
    await expect(page.getByRole("dialog", { name: "Job details" }).getByText("HOW TO")).toBeVisible();
    await expectNoSidewaysScroll(page);
    await shot(page, `upkeep-phone-job-${tag(PHONE)}`);
    expect(errors).toEqual([]);
  });
});

for (const vp of TVS) {
  test.describe(`home and yard ${tag(vp)}`, () => {
    test.use({ viewport: vp });

    test("Home & Yard display fits the screen and checks jobs off", async ({ page }) => {
      const errors = trackErrors(page);
      await page.goto("./#upkeep");
      await expect(page.getByText("Yard this month")).toBeVisible();
      await expect(page.getByRole("button", { name: /Exit/ })).toBeVisible();
      const m = await page.evaluate(() => ({ h: window.innerHeight, scrollH: document.documentElement.scrollHeight }));
      expect(m.scrollH, "Home & Yard page should never scroll").toBeLessThanOrEqual(m.h + 1);
      await expectNoSidewaysScroll(page);
      const box = page.locator("button[data-job]").first();
      const label = await box.getAttribute("aria-label");
      await box.click();
      await expect(page.locator(`button[aria-label="${label.replace("Mark done: ", "Undo ")}"]`)).toBeVisible();
      await shot(page, `upkeep-${tag(vp)}`);
      await page.getByRole("button", { name: "Show Apr on the calendar" }).click();
      const cal = page.getByRole("dialog", { name: "Month calendar" });
      await expect(cal.getByText("Lawn step 1")).toBeVisible();
      await expect(cal.getByRole("button", { name: "Next month" })).toBeVisible();
      await expectNoSidewaysScroll(page);
      await cal.getByRole("button", { name: "Details: Lawn step 1" }).click();
      const step = page.getByRole("dialog", { name: "Job details" });
      await expect(step.getByText("HOW TO")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog", { name: "Month calendar" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(cal).toBeHidden();
      await page.locator("button[data-open]").first().click();
      const job = page.getByRole("dialog", { name: "Job details" });
      await expect(job.getByText("HOW TO")).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(job).toBeHidden();
      await page.getByRole("button", { name: "See the whole program ›" }).click();
      const plan = page.getByRole("dialog", { name: "Lawn program" });
      await expect(plan.getByText("Headway fungicide").first()).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(plan).toBeHidden();
      await page.getByRole("button", { name: "Home info" }).click();
      const info = page.getByRole("dialog", { name: "Home info" });
      await expect(info.getByText("16 x 25 x 1 inch", { exact: false })).toBeVisible();
      await info.getByRole("tab", { name: "🧰 Outdoor tools" }).click();
      await expect(info.getByText("Pressure washer")).toBeVisible();
      await info.getByRole("button", { name: "＋ Add an outdoor tool" }).click();
      await info.getByLabel("Name", { exact: true }).fill("Leaf blower");
      await info.getByLabel("Purchase date", { exact: true }).fill("2026-05-01");
      await info.getByRole("button", { name: "2 yr" }).click();
      await info.getByRole("button", { name: "✓ Save" }).click();
      await expect(info.getByText("Under warranty to May 1, 2028")).toBeVisible();
      await info.getByRole("button", { name: "◀ All tools" }).click();
      await expect(info.getByRole("button", { name: "Open Leaf blower" })).toBeVisible();
      await info.getByRole("tab", { name: "🔌 Indoor appliances" }).click();
      await expect(info.getByText("Garbage disposal")).toBeVisible();
      await expectNoSidewaysScroll(page);
      await page.keyboard.press("Escape");
      await expect(info).toBeHidden();
      await page.getByRole("button", { name: "＋ Add a job" }).click();
      const add = page.getByRole("dialog", { name: "Add a job" });
      await add.getByLabel("Job name").fill("Fix the gate latch");
      await add.getByRole("button", { name: "✓ Save job" }).click();
      await expect(add).toBeHidden();
      await expect(page.getByText("Fix the gate latch").first()).toBeVisible();
      await page.locator('button[data-open="filter"]').click();
      const filterJob = page.getByRole("dialog", { name: "Job details" });
      await filterJob.getByRole("button", { name: /🛒 Add Furnace filter/ }).click();
      await expect(filterJob.getByRole("button", { name: "🛒 On the shopping list" })).toBeVisible();
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "✓ Log a job" }).click();
      const logger = page.getByRole("dialog", { name: "Log a job" });
      await logger.getByRole("button", { name: "Yesterday" }).click();
      await logger.getByRole("button", { name: "HVAC filter" }).click();
      await logger.getByRole("button", { name: "✓ Log 1 job" }).click();
      await expect(logger).toBeHidden();
      await page.getByRole("button", { name: "📋 Review jobs" }).click();
      const review = page.getByRole("dialog", { name: "Review jobs" });
      await expect(review.getByText(/Job 1 of \d+ · 0 reviewed/)).toBeVisible();
      await review.getByRole("button", { name: "✓ Keep it" }).click();
      await expect(review.getByText(/Job 2 of \d+ · 1 reviewed/)).toBeVisible();
      await review.getByRole("button", { name: "✏️ Change it" }).click();
      const editor = page.getByRole("dialog", { name: "Edit a job" });
      await editor.getByRole("button", { name: "Every month", exact: true }).click();
      await editor.getByRole("button", { name: "✓ Save" }).click();
      await expect(page.getByRole("dialog", { name: "Review jobs" }).getByText(/Job 3 of \d+ · 2 reviewed/)).toBeVisible();
      await expectNoSidewaysScroll(page);
      await page.keyboard.press("Escape");
      await page.getByRole("button", { name: "Home info" }).click();
      const info2 = page.getByRole("dialog", { name: "Home info" });
      await info2.getByRole("button", { name: "✏️ Edit info" }).click();
      await info2.getByLabel("Mower make and model details").fill("Test mower");
      await info2.getByRole("button", { name: "✓ Save" }).click();
      await expect(info2.getByText("Test mower")).toBeVisible();
      expect(errors).toEqual([]);
    });
  });
}
