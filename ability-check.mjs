import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({
  viewport: { width: 1250, height: 850 },
  reducedMotion: "reduce",
});
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.setDefaultTimeout(6000);
const url = process.argv[2] ?? "http://127.0.0.1:4187/";
const row = (id) => page.locator('[id="' + id + '"]');
const pick = (id) => row(id).locator(".card-hit").click();
const chapter = async (n) => {
  await page.locator(".barin button").first().click();
  await page.locator("dialog .illustrated-index button").nth(n).click();
};
const topic = async (name) => {
  const btn = page
    .locator(".topic-nav")
    .getByRole("button", { name, exact: true });
  if (await btn.count()) await btn.click();
};
const level = (name) =>
  page
    .locator("dialog .optset")
    .getByRole("button", { name: new RegExp("^" + name) });
const save = () => page.getByRole("button", { name: /^Save choice/ }).click();
const confirm = async () => {
  const button = page.getByRole("button", {
    name: "Apply change",
    exact: true,
  });
  if (await button.count()) await button.click();
};
const cp = async (amount) =>
  assert.equal(
    await page.locator(".wallet b").first().innerText(),
    String(amount),
  );
try {
  await page.goto(url);
  await pick("00.normal");
  await chapter(3);
  await page.locator(".lineage").nth(1).click();
  await pick("03.natural-ghoul");
  await cp(92);
  await chapter(7);
  await topic("Kagune Types");
  await pick("07.rinkaku");
  await topic("Kagune Projectiles");
  assert.equal(await row("07.range").locator(".card-hit").isDisabled(), true);
  assert.match(await row("07.range").innerText(), /Ukaku/);
  await row("07.range")
    .getByRole("button", { name: /View requirement/ })
    .click();
  await pick("07.ukaku");
  await topic("Kagune Projectiles");
  assert.match(await row("07.range").innerText(), /10 m.*25 m, 75 m, or 150 m/);
  await pick("07.range");
  await level("25 m").click();
  await save();
  await cp(90);
  await pick("07.range");
  await level("75 m").click();
  await save();
  await cp(87);
  await pick("07.projectile-speed");
  assert.match(await page.locator("dialog").innerText(), /0.56 s/);
  await page.keyboard.press("Escape");
  await topic("Kagune Types");
  await pick("07.rinkaku");
  assert.match(await page.locator("dialog[open]").innerText(), /Range/);
  await page.getByRole("button", { name: "Apply change", exact: true }).click();
  await cp(92);
  await topic("RC Biology and Kakuhou");
  await pick("07.rc-capacity");
  await level("Native Reserve").click();
  await save();
  await chapter(11);
  await topic("Native RC");
  await pick("11.rc-cache");
  await cp(91);
  await chapter(3);
  await page.locator(".lineage").first().click();
  await pick("03.ordinary-human");
  await confirm();
  await chapter(8);
  await topic("Human Systems");
  await pick("08.enhanced");
  await cp(88);
  await pick("08.muscular");
  assert.equal(
    await level("Conditioned Muscle").getAttribute("aria-pressed"),
    "true",
  );
  assert.match(await level("Reinforced Muscle").innerText(), /3 CP/);
  await level("Reinforced Muscle").click();
  await save();
  await cp(85);
  await chapter(0);
  await pick("00.creative");
  await chapter(4);
  await topic("Biology and Genetics");
  await pick("04.supernatural-species");
  await chapter(3);
  await page.locator(".lineage").last().click();
  await pick("03.xian-immortal-human");
  if (
    await page
      .getByRole("button", { name: "Apply change", exact: true })
      .count()
  )
    await page
      .getByRole("button", { name: "Apply change", exact: true })
      .click();
  await chapter(9);
  await topic("Xian Electromagnetism");
  await pick("09.em-fields");
  assert.match(await level("Structured field").innerText(), /20 m/);
  await page.keyboard.press("Escape");
  await chapter(4);
  await topic("Powers");
  await pick("04.out-of-context-powers");
  await chapter(10);
  await topic("Blacklight");
  await pick("10.blacklight");
  await pick("10.biomass-control");
  assert.match(await level("4 moving structures").innerText(), /independently/);
  await page.keyboard.press("Escape");
  await chapter(11);
  assert.match(await page.locator("#chapter").innerText(), /Combined Powers/);
  assert.deepEqual(errors, []);
  console.log(
    "PASS projectile prerequisite, 25 m to 75 m upgrade and refund, Human Systems package pricing, Xian field distances and Blacklight control.",
  );
} finally {
  await browser.close();
}
