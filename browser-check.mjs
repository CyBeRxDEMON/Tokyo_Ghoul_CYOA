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
  assert.match(
    await row("00.nightmare").innerText(),
    /Drawback cap · 25 CP \/ 15 RP/,
  );
  assert.match(
    await row("00.normal").innerText(),
    /Drawback cap · 50 CP \/ 30 RP/,
  );
  assert.match(
    await row("00.power-fantasy").innerText(),
    /Drawback cap · 150 CP \/ 100 RP/,
  );
  assert.match(
    await row("00.creative").innerText(),
    /Drawback points · Unlimited/,
  );

  const ignore = row("00.ignore-requirements").locator(".card-hit");
  await pick("00.creative");
  assert.equal(await ignore.isEnabled(), true);
  assert.equal(await ignore.getAttribute("aria-pressed"), "false");
  await ignore.click();
  assert.equal(await ignore.getAttribute("aria-pressed"), "true");
  await p.reload();
  assert.equal(await ignore.getAttribute("aria-pressed"), "true");
  await ignore.click();
  assert.equal(await ignore.getAttribute("aria-pressed"), "false");

  const normal = row("00.normal");
  await normal.scrollIntoViewIfNeeded();
  const box = await normal.boundingBox();
  await p.mouse.click(box.x + 20, box.y + 35);
  await remain(100);
  assert.equal(await ignore.count(), 0);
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
  await topic("Kagune Lab");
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
  await topic("Symbiote");
  const symbiote = row("10.marvel-symbiote");
  const external = "https://eldritcheater.neocities.org/Symbiote%20ICYOA/";
  const companion = symbiote.getByRole("link", {
    name: /Open Marvel Symbiote ICYOA/,
  });
  assert.equal(await companion.getAttribute("href"), external);
  assert.equal(await companion.getAttribute("target"), "_blank");
  await p
    .context()
    .route(external, (route) => route.fulfill({ body: "Companion CYOA" }));
  const [companionPage] = await Promise.all([
    p.waitForEvent("popup"),
    companion.click(),
  ]);
  await companionPage.waitForURL(external);
  await companionPage.close();
  await pick("10.marvel-symbiote");
  const editor = p.getByRole("dialog", { name: "Symbiote" });
  assert.match(
    await editor.innerText(),
    /Under Potential, choose Matured, Fledging, or Nascent/,
  );
  assert.match(
    await editor.innerText(),
    /Elder and Ancient exceed the starting budget cap/,
  );
  assert.equal(
    await editor
      .getByRole("link", { name: /Open Marvel Symbiote ICYOA/ })
      .getAttribute("href"),
    external,
  );
  const saveSymbiote = editor.getByRole("button", { name: /Save choice/ });
  assert.equal(await saveSymbiote.isDisabled(), true);
  await editor
    .getByRole("checkbox", {
      name: "My companion build uses Matured, Fledging, or Nascent.",
    })
    .check();
  await saveSymbiote.click();
  await remain(12);
  await pick("10.marvel-symbiote");
  assert.equal(await editor.getByRole("checkbox").isChecked(), true);
  await editor.getByRole("button", { name: "Remove choice" }).click();
  await remain(34);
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
    "PASS first-run Difficulty, Creative toggle, companion budget and link, image click, chapter navigation, appearance, Ghoul, targeted Kagune tiers, Greater Vampire, hidden Blacklight, affordability, dependency preview, missions, timeline, save, mobile and 18 chapters.",
  );
} finally {
  await browser.close();
}
