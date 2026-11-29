import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({ viewport: { width: 1150, height: 850 } });
const card = (id) => page.locator('[id="' + id + '"] .card-hit');
const topic = (name) =>
  page.locator(".topic-nav").getByRole("button", { name, exact: true }).click();
const chapter = async (n) => {
  await page.locator(".barin button").first().click();
  await page.locator("dialog .chapterlist button").nth(n).click();
};
const cp = async (value) =>
  assert.equal(
    await page.locator(".wallet b").first().innerText(),
    String(value),
  );
const selected = async (id, value) =>
  assert.equal(await card(id).getAttribute("aria-pressed"), String(value));
try {
  await page.goto(process.argv[2] || "http://127.0.0.1:4187/");
  await card("00.normal").click();
  await chapter(3);
  await page.locator(".lineage").nth(1).click();
  await card("03.natural-ghoul").click();
  await chapter(7);
  await topic("Kagune Types");
  await card("07.rinkaku").click();
  await card("07.koukaku").click();
  await selected("07.rinkaku", false);
  await selected("07.koukaku", true);
  await cp(92);
  await chapter(5);
  await topic("Ghoul Perks");
  await card("05.chimera").click();
  await cp(86);
  await chapter(7);
  await topic("Kagune Types");
  await card("07.bikaku").click();
  await card("07.ukaku").click();
  await cp(70);
  await selected("07.koukaku", true);
  await selected("07.bikaku", true);
  await selected("07.ukaku", true);
  assert.equal(
    await page.locator('[id="07.additional-distinct-kagune-type"]').count(),
    0,
  );
  assert.equal(
    new Set(
      await page
        .locator(".choice-img img")
        .evaluateAll((images) => images.map((i) => i.src)),
    ).size,
    4,
  );
  await card("07.bikaku").click();
  await cp(78);
  await selected("07.bikaku", false);
  await chapter(4);
  await topic("Powers");
  await card("04.unrestricted-kagune").click();
  await cp(68);
  await chapter(7);
  await topic("Kagune Types");
  for (const id of ["07.ukaku", "07.bikaku", "07.koukaku", "07.rinkaku"])
    await selected(id, true);
  await chapter(4);
  await topic("Powers");
  await card("04.unrestricted-kagune").click();
  await cp(78);
  await chapter(7);
  await topic("Kagune Types");
  await selected("07.ukaku", true);
  await selected("07.bikaku", false);
  console.log(
    "PASS native switching, extra types, refund, four distinct type images, and Unrestricted Kagune coverage.",
  );
} finally {
  await browser.close();
}
