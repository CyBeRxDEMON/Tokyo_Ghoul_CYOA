import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const p = await browser.newPage({
  viewport: { width: 1440, height: 980 },
  reducedMotion: "reduce",
});
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.setDefaultTimeout(5500);
const url = process.argv[2] || "http://127.0.0.1:4187/";
const btn = (name) => p.getByRole("button", { name, exact: true });
const row = (id) => p.locator('[id="' + id + '"]');
const pick = (id) => row(id).locator(".card-hit").click();
const topic = async (name) => {
  const b = p.locator(".topic-nav").getByRole("button", { name, exact: true });
  if (await b.count()) await b.click();
};
const chapter = async (name) => {
  await p
    .locator(".barin")
    .getByRole("button", { name: "Chapter index" })
    .click();
  await p
    .locator("dialog .chapterlist button")
    .filter({ hasText: name })
    .first()
    .click();
};
const remain = async (n) =>
  assert.equal(await p.locator(".wallet b").first().innerText(), String(n));
try {
  await p.goto(url);
  await p.locator(".card-hit").first().waitFor();
  assert.match(await p.locator(".chapterhead h2").innerText(), /Difficulty/);
  assert.equal(await p.locator(".choice").count(), 7);
  await remain("—");

  const normal = row("00.normal");
  await normal.scrollIntoViewIfNeeded();
  const box = await normal.boundingBox();
  await p.mouse.click(box.x + 20, box.y + 35);
  await remain(100);
  const nav = p.locator(".chapter-turn");
  await nav.scrollIntoViewIfNeeded();
  const rect = await nav.boundingBox();
  await p.mouse.click(rect.x + rect.width * 0.52, rect.y + 18);
  assert.equal(await p.locator(".chapterhead h2").innerText(), "Incarnation");
  await pick("01.reincarnation");
  await topic("Birth Circumstances");
  await pick("01.ordinary-family");
  await chapter("Character Customization");
  await pick("02.hair");
  await p.getByRole("button", { name: "White", exact: true }).click();
  await p.getByRole("button", { name: /Save choice/ }).click();
  assert.match(await row("02.hair").innerText(), /White/);
  await chapter("Species");
  await p
    .locator(".lineage")
    .filter({ has: p.getByRole("heading", { name: "Ghoul", exact: true }) })
    .click();
  await pick("03.natural-ghoul");
  await remain(92);
  await chapter("Ghoul Abilities");
  await topic("Kagune Types");
  await pick("07.ukaku");
  await topic("Kagune Creator");
  await pick("07.main-appendage-size");
  await p.getByRole("button", { name: /10 m · 4 CP/ }).click();
  await p.getByRole("button", { name: /Save choice/ }).click();
  await remain(88);
  await chapter("Cheats");
  await topic("Biology and Genetics");
  await pick("04.supernatural-species");
  await remain(80);
  await chapter("Species");
  await p
    .locator(".lineage")
    .filter({
      has: p.getByRole("heading", { name: "Supernatural", exact: true }),
    })
    .click();
  await pick("03.greater-vampire");
  assert.match(await p.locator("dialog").innerText(), /Ghoul/);
  await btn("Apply change").click();
  await remain(44);
  await chapter("Cheats");
  await topic("Powers");
  await pick("04.out-of-context-powers");
  await chapter("Out-of-Context Powers");
  await topic("Blacklight");
  assert.equal(await row("10.claws").count(), 0);
  await pick("10.blacklight");
  await remain(0);
  assert.equal(await row("10.claws").locator(".card-hit").isDisabled(), true);
  await chapter("Cheats");
  await topic("Powers");
  await pick("04.out-of-context-powers");
  assert.match(await p.locator("dialog").innerText(), /Blacklight/);
  await btn("Apply change").click();
  await remain(44);
  await chapter("Missions");
  await topic("Personal");
  await pick("17.a-place-to-belong");
  await btn("Build sheet").click();
  assert.match(await p.locator("dialog").innerText(), /A Place to Belong/);
  await p.keyboard.press("Escape");
  await chapter("World");
  await topic("Timeline Anchors");
  await pick("16.timeline-jack-era");
  if (await p.locator("dialog[open]").count())
    await btn("Apply change").click();
  await p.reload();
  await p.locator(".chapterhead h2").waitFor();
  assert.match(await p.locator(".chapterhead h2").innerText(), /World/);
  assert.equal(
    await p.getByText(/Chapter manuscript|Planning \/ Show all/i).count(),
    0,
  );
  await p.setViewportSize({ width: 360, height: 800 });
  await btn("Open chapter index").click();
  assert.equal(await p.locator("dialog .chapterlist button").count(), 18);
  await p.keyboard.press("Escape");
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    true,
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS first-run Difficulty, image click, full-panel chapter navigation, appearance, Ghoul, targeted Kagune tiers, Greater Vampire, hidden Blacklight, affordability, dependency preview, missions, timeline, save, mobile and 18 chapters.",
  );
} finally {
  await browser.close();
}
