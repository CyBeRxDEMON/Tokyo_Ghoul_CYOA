import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const b = await chromium.launch({ channel: "msedge" }),
  p = await b.newPage({ viewport: { width: 1250, height: 850 } });
p.setDefaultTimeout(5000);
let errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const chapter = async (n) => {
  await p.locator(".barin button").first().click();
  await p.locator("dialog .chapterlist button").nth(n).click();
};
const topic = async (t) => {
  let a = p.locator(".topic-nav").getByRole("button", { name: t, exact: true });
  if (await a.count()) await a.click();
};
const r = (id) => p.locator('[id="' + id + '"]'),
  pick = async (id) => r(id).locator(".card-hit").click(),
  save = () => p.getByRole("button", { name: /^Save choice/ }).click();
const stored = () =>
  p.evaluate(() => JSON.parse(localStorage.getItem("tg-wards.build.v1")));
try {
  await p.goto(process.argv[2] || "http://127.0.0.1:4187/");
  await pick("00.power-fantasy");
  await chapter(1);
  await pick("01.character-insert");
  await topic("Shared Character Gallery");
  await pick("01.ken-kaneki");
  await topic("Insert Tiers");
  await pick("01.ordinary");
  await chapter(3);
  await p.locator(".lineage").first().click();
  await pick("03.quinx");
  await chapter(5);
  await pick("05.strength");
  await save();
  await chapter(6);
  await pick("06.frail");
  await chapter(7);
  await pick("07.rc-capacity");
  await save();
  await chapter(11);
  await topic("Native RC");
  await pick("11.rc-cache");
  await chapter(8);
  await topic("Human Systems");
  await pick("08.enhanced");
  await topic("Quinx Frames and RC Medicine");
  await pick("08.quinx-frame-level");
  await p.getByRole("button", { name: /F4 .*4 CP/ }).click();
  await save();
  await chapter(12);
  await topic("Combat");
  await pick("12.martial-arts");
  await save();
  await chapter(13);
  await topic("Everyday and Field Equipment");
  await pick("13.mask");
  await pick("13.mask-creator");
  await p.getByLabel("Mask name").fill("Crow");
  await save();
  await topic("Medicine and Supplies");
  await pick("13.renewable-supplies");
  await p.getByLabel("Quantity", { exact: true }).fill("3");
  await save();
  await chapter(14);
  await topic("Custom Organization");
  await pick("14.member-groups");
  await p.getByLabel("Headcount").fill("12");
  await save();
  await pick("14.custom-organization");
  await topic("Relationships");
  await pick("14.custom-companion");
  await p.getByLabel("Name", { exact: true }).fill("Hana");
  await save();
  await chapter(15);
  await topic("Recognition");
  await pick("15.notable");
  await save();
  await chapter(4);
  await topic("Biology and Genetics");
  await pick("04.supernatural-species");
  await chapter(3);
  await p.locator(".lineage").last().click();
  await pick("03.vampire");
  await p.getByRole("button", { name: "Apply change" }).click();
  await chapter(9);
  await pick("09.hemokinesis");
  let s = await stored();
  for (const id of [
    "09.hemokinesis",
    "13.renewable-supplies",
    "14.custom-companion",
    "14.member-groups",
    "14.custom-organization",
    "12.martial-arts",
    "15.notable",
  ])
    assert.ok(
      s.selections.some((x) => x.id === id),
      id,
    );
  assert.equal(s.configurations["13.mask-creator"], "Crow");
  const requests = [];
  p.on("request", (q) => {
    if (/^https?:/.test(q.url())) requests.push(q.url());
  });
  if (process.argv[2]?.startsWith("file:")) {
    const images = await p.evaluate(async () => {
      const all = Object.values(window.__tgMedia);
      for (let i = 0; i < all.length; i += 15)
        await Promise.all(
          all.slice(i, i + 15).map((src) => {
            let a = new Image();
            a.src = src;
            return a.decode();
          }),
        );
      return all.length;
    });
    console.log("Decoded", images, "offline pictures");
    assert.deepEqual(requests, []);
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS Insert, perks, drawbacks, combined powers, Quinx, skill tiers, equipment creator, recurring supplies, organization formula, companion, reputation, supernatural tree.",
  );
} finally {
  await b.close();
}
