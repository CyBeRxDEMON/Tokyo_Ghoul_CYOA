import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "msedge",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({
  viewport: { width: 1150, height: 850 },
  reducedMotion: "reduce",
});
const errors = [];
const modelRequests = new Set();
page.on("pageerror", (error) => errors.push(error.message));
page.on("request", (request) => {
  if (request.url().includes("/kagune/"))
    modelRequests.add(request.url().split("/").at(-1));
});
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
  assert.equal(modelRequests.size, 0);

  // This save was created through the regular builder and uses the existing storage key.
  await page.reload();
  await topic("Kagune Types");
  await selected("07.koukaku", true);
  await page.getByRole("button", { name: "Open Kagune Lab" }).click();
  assert.match(page.url(), /#chapter\/07\/kagune-lab$/);
  const lab = page.getByRole("region", { name: "Kagune Lab" });
  const exportButton = lab.getByRole("button", { name: "Export 3D model" });
  await page.waitForFunction(
    () =>
      !document.querySelector(".ks-export")?.disabled &&
      !!document.querySelector(".ks-export"),
  );
  if (!page.url().startsWith("file:")) {
    assert.deepEqual([...modelRequests].sort(), [
      "Host.glb",
      "Koukaku-Blade.glb",
      "Koukaku-Mantle.glb",
      "Koukaku.glb",
      "Ukaku.glb",
    ]);
  }
  assert.equal(await lab.getByRole("checkbox", { name: "Rinkaku" }).count(), 0);
  await lab.getByRole("checkbox", { name: "Koukaku" }).check();
  await lab.getByRole("button", { name: "Blade", exact: true }).click();
  await lab.getByRole("button", { name: "One host", exact: true }).click();
  assert.equal(await lab.locator("[data-kagune-cell]").count(), 0);
  await lab.getByRole("button", { name: "Compare forms", exact: true }).click();
  assert.equal(await lab.locator("[data-kagune-cell]").count(), 2);
  const [model] = await Promise.all([
    page.waitForEvent("download"),
    exportButton.click(),
  ]);
  assert.match(model.suggestedFilename(), /Ukaku,Koukaku\.glb$/);
  assert.equal(await model.failure(), null);
  await cp(78);
  await page.reload();
  await lab.getByRole("checkbox", { name: "Koukaku" }).check();
  assert.equal(
    await lab
      .getByRole("button", { name: "Blade", exact: true })
      .getAttribute("aria-pressed"),
    "true",
  );
  await page.getByRole("button", { name: "Build sheet", exact: true }).click();
  assert.match(await page.getByRole("dialog").innerText(), /Blade silhouette/);
  assert.deepEqual(errors, []);
  console.log(
    "PASS native and extra types, refunds, legacy saves, Kagune Lab assets, comparison, GLB export and saved appearance.",
  );
} finally {
  await browser.close();
}
