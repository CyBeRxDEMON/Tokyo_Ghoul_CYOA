import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const browser = await chromium.launch({ channel: "msedge" });
const page = await browser.newPage({
  viewport: { width: 1280, height: 900 },
  reducedMotion: "reduce",
});
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.setDefaultTimeout(5500);
const url = process.argv[2] ?? "http://127.0.0.1:4187/";
const card = (id) => page.locator('[id="' + id + '"]');
const pick = (id) => card(id).locator(".card-hit").click();
const btn = (name) => page.getByRole("button", { name, exact: true });
const chapter = async (n) => {
  await page.locator(".barin button").first().click();
  await page.locator("dialog .chapterlist button").nth(n).click();
};
const topic = async (name) => {
  await page
    .locator(".topic-nav")
    .getByRole("button", { name, exact: true })
    .click();
};
const save = async () => {
  await page.getByRole("button", { name: /^Save choice/ }).click();
};
const stored = () =>
  page.evaluate(() => JSON.parse(localStorage.getItem("tg-wards.build.v1")));
try {
  await page.goto(url);
  await pick("00.power-fantasy");
  await chapter(14);
  assert.equal(
    await card("14.soulmates").locator(".card-hit").isDisabled(),
    true,
  );
  await card("14.soulmates")
    .getByRole("button", { name: /View requirement/ })
    .click();
  await pick("04.soulmates");
  await chapter(14);
  await pick("14.soulmates");
  await btn("Create original character").click();
  await page.getByLabel("Original character name").fill("Hana Ito");
  await page
    .getByLabel("Character background (optional)")
    .fill("An old neighbor from the 20th ward.");
  await save();
  await pick("14.soulmates");
  await btn("+ Add another").click();
  await page.getByLabel("Choose character").selectOption("01.ken-kaneki");
  await save();
  let b = await stored();
  assert.deepEqual(
    b.selections.filter((x) => x.id === "14.soulmates").map((x) => x.target),
    ["custom:Hana Ito", "01.ken-kaneki"],
  );
  assert.equal(await page.locator(".wallet b").nth(1).innerText(), "336");
  await pick("14.soulmates");
  await btn("Hana Ito").click();
  await btn("Remove target").click();
  b = await stored();
  assert.deepEqual(
    b.selections.filter((x) => x.id === "14.soulmates").map((x) => x.target),
    ["01.ken-kaneki"],
  );
  await chapter(3);
  await page.locator(".lineage").nth(1).click();
  await pick("03.natural-ghoul");
  await chapter(5);
  await topic("General Mental Perks");
  await pick("05.analytical-thinking");
  assert.match(await page.locator("dialog").innerText(), /Baseline · Ghoul/);
  await page.getByRole("button", { name: /^Advanced ·/ }).click();
  await save();
  await chapter(7);
  await topic("Kagune Types");
  await pick("07.ukaku");
  await topic("Kagune Lab");
  await pick("07.kagune-appearance");
  await btn("Swept wing").click();
  await btn("Veined").click();
  await save();
  b = await stored();
  assert.equal(
    JSON.parse(b.configurations["07.kagune-appearance"]).Silhouette,
    "Swept wing",
  );
  await chapter(15);
  let tiles = page.locator(".topic-card");
  assert.equal(await tiles.count(), 3);
  assert.equal(
    new Set(
      await tiles
        .locator("img")
        .evaluateAll((images) => images.map((i) => i.src)),
    ).size,
    3,
  );
  await topic("Audience and Exposure");
  assert.equal(await tiles.nth(1).getAttribute("aria-pressed"), "true");
  assert.equal(await card("15.alias").count(), 1);
  await chapter(14);
  await pick("14.friend");
  await page.getByLabel("Choose character").selectOption("custom:Hana Ito");
  assert.match(await page.locator("dialog").innerText(), /old neighbor/);
  await save();
  await pick("14.friend");
  await page.getByLabel("Choose character").selectOption("01.kuki-urie");
  await save();
  await topic("Affiliations");
  await pick("14.clowns");
  await page.getByRole("button", { name: /^Trusted · 5 RP/ }).click();
  await save();
  b = await stored();
  assert(
    b.selections.some(
      (p) =>
        p.id === "14.faction-rank" && p.target === "14.clowns" && p.rank === 3,
    ),
  );
  assert(
    b.selections.some((p) => p.id === "14.clowns" && p.target === "14.clowns"),
  );
  await pick("14.faction-rank");
  await page.getByLabel("Faction", { exact: true }).selectOption("14.anteiku");
  await page.getByRole("button", { name: /^Officer · 8 RP/ }).click();
  await save();
  assert.equal(
    (await stored()).selections.filter((p) => p.id === "14.faction-rank")
      .length,
    2,
  );
  await page.reload();
  await topic("Affiliations");
  await pick("14.anteiku");
  assert.equal(
    await page
      .getByRole("button", { name: /^Officer · 8 RP/ })
      .getAttribute("aria-pressed"),
    "true",
  );
  await btn("Remove target").click();
  await btn("Apply change").click();
  b = await stored();
  assert(!b.selections.some((p) => p.target === "14.anteiku"));
  assert(b.selections.some((p) => p.target === "14.clowns"));
  await pick("14.ccg");
  await btn("Choose CCG appointment").click();
  await pick("14.rank-2-investigator");
  assert(
    (await stored()).selections.some((p) => p.id === "14.rank-2-investigator"),
  );
  const legacy = {
    ...(await stored()),
    selections: [
      { id: "05.fast-learner", rank: 4 },
      { id: "06.amnesia", rank: 1 },
      { id: "12.cooking", rank: 2 },
    ],
    difficulty: "normal",
  };
  await page.evaluate(
    (value) => localStorage.setItem("tg-wards.build.v1", JSON.stringify(value)),
    legacy,
  );
  await page.reload();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem("tg-wards.build.v1")).selections.find(p=>p.id==="05.fast-learner")?.rank===1);
  b = await stored();
  assert.equal(b.selections.find((p) => p.id === "05.fast-learner").rank, 1);
  assert.equal(b.selections.find((p) => p.id === "12.cooking").rank, 2);
  assert(b.selections.some((p) => p.id === "06.amnesia"));
  await page.setViewportSize({ width: 360, height: 760 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS repeatable soulmate pricing and targeted refund, useful prerequisite link, species-relative mental tier, type-specific Kagune presets, illustrated topic switching and mobile layout.",
  );
} finally {
  await browser.close();
}
