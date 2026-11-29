import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 1420, height: 970 } });
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.setDefaultTimeout(6000);
const card = (id) => page.locator('[id="' + id + '"] .card-hit');
const btn = (name) => page.getByRole("button", { name, exact: true });
const tier = (name) =>
  page
    .locator("dialog .optset")
    .getByRole("button", { name: new RegExp("^" + name + " ·") });
const save = () => page.getByRole("button", { name: /^Save choice/ }).click();
const cp = async (amount) =>
  assert.equal(
    await page.locator(".wallet b").first().innerText(),
    String(amount),
  );
const chapter = async (n) => {
  await page.locator(".barin button").first().click();
  await page.locator("dialog .illustrated-index button").nth(n).click();
};
try {
  await page.goto(process.argv[2] ?? "http://127.0.0.1:4187/");
  await card("00.normal").click();
  await chapter(3);
  await page.locator(".lineage").nth(1).click();
  await card("03.natural-ghoul").click();
  await cp(92);
  await chapter(5);
  await card("05.strength").click();
  await page.getByText("Baseline · Ghoul.", { exact: false }).waitFor();
  assert.equal(await tier("Normal").getAttribute("aria-pressed"), "true");
  assert.equal(await page.locator("dialog .optset button").count(), 5);
  await tier("Better").click();
  await save();
  await cp(90);
  await card("05.strength").click();
  await tier("Advanced").click();
  await save();
  await cp(87);
  await card("05.strength").click();
  await tier("Peak").click();
  await save();
  await cp(83);
  await card("05.strength").click();
  await tier("Transcendent").click();
  await save();
  await cp(78);
  await card("05.strength").click();
  await tier("Normal").click();
  await save();
  await cp(92);
  await card("05.peak-physique").click();
  await cp(50);
  await card("05.speed").click();
  assert.equal(await tier("Peak").getAttribute("aria-pressed"), "true");
  assert.equal(await tier("Normal").isDisabled(), true);
  assert.match(await tier("Transcendent").innerText(), /5 CP/);
  await tier("Transcendent").click();
  await save();
  await cp(45);
  await card("05.speed").click();
  await tier("Peak").click();
  await save();
  await cp(50);
  await page
    .locator(".topic-nav")
    .getByRole("button", { name: "Personality", exact: true })
    .click();
  assert.equal(await card("05.peak-physique").count(), 0);
  const surfaces = await page
    .locator(".chapter-banner img,.topic-nav img,.chapter-turn img")
    .evaluateAll(async (list) => {
      await Promise.all(list.map((i) => i.decode()));
      return list.map((i) => i.src);
    });
  assert.ok(surfaces.every((s) => !s.includes("curated-symbol")));
  assert.equal(new Set(surfaces).size, surfaces.length);
  const next = page.locator(".chapter-turn").filter({ hasText: "Drawbacks" });
  await next.click();
  for (const src of await page
    .locator(".chapter-banner img,.topic-nav img")
    .evaluateAll((imgs) => imgs.map((i) => i.src)))
    assert.ok(!src.includes("curated-symbol"));
  await page.setViewportSize({ width: 375, height: 800 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS five perk levels, 0 CP default and refund, species baseline, Peak Physique location and tier credit, and real art on the Perks and Drawbacks navigation.",
  );
} finally {
  await browser.close();
}
