import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";

const url = process.argv[2] || "http://127.0.0.1:4187/";
const build = {
  version: 1,
  name: "The Rooftop Watcher",
  difficulty: "normal",
  difficultyChosen: true,
  selections: [
    { id: "03.natural-ghoul", rank: 1 },
    { id: "05.peak-physique", rank: 1 },
    { id: "07.range", rank: 2 },
  ],
  configurations: {
    "07.kagune-appearance": JSON.stringify({ Silhouette: "Swept wing" }),
    "16.manga": "Manga",
    "16.timeline-beginning-of-canon": "Beginning of Canon",
    "17.a-place-to-belong": "A Place to Belong",
  },
  kagune: "07.ukaku",
  notes: "A dark feathered edge.",
  ignoreRequirements: false,
  trades: [],
  portraits: {},
};
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const errors = [];

async function openSheet(viewport) {
  const page = await browser.newPage({ viewport, reducedMotion: "reduce" });
  page.setDefaultTimeout(8000);
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript((save) => {
    localStorage.setItem("tg-wards.build.v1", JSON.stringify(save));
  }, build);
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "Build sheet", exact: true }).click();
  return { page, sheet: page.getByRole("dialog", { name: "Build sheet" }) };
}

async function exportText(page, button) {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    button.click(),
  ]);
  return readFile(await file.path(), "utf8");
}

try {
  const { page, sheet } = await openSheet({ width: 1380, height: 920 });
  assert.equal(await sheet.getByLabel("Build name").inputValue(), build.name);
  const packageCard = sheet.locator(".dossier-entry").filter({
    has: page.getByRole("button", { name: "Peak Physique", exact: true }),
  });
  await packageCard.locator("summary").click();
  assert.match(await packageCard.innerText(), /Strength · Peak/);

  await sheet
    .getByRole("link", { name: "Ghoul Abilities", exact: true })
    .click();
  assert.equal(await page.locator(":focus").innerText(), "Ghoul Abilities");

  const range = sheet.locator(".dossier-entry").filter({
    has: page.getByRole("button", { name: "Range", exact: true }),
  });
  assert.match(await range.innerText(), /75 m · 5 CP/);
  assert.match(await range.innerText(), /starting limit is 10 m/);
  assert.match(await range.innerText(), /across a broad road/);
  assert.equal(await range.locator("img").count(), 1);
  assert.match(await sheet.innerText(), /Silhouette — Swept wing/);
  assert.match(await sheet.innerText(), /dark feathered edge/);
  assert.match(await sheet.innerText(), /Find people you can show up for/);

  const text = await exportText(
    page,
    sheet.getByRole("button", { name: "Export sheet", exact: true }),
  );
  assert.match(
    text,
    /Range · 75 m · 5 CP\r?\n[^\n]*starting limit is 10 m[^\n]*\r?\nAim across a broad road/,
  );
  assert.match(text, /Included · Strength · Peak/);
  assert.match(text, /Silhouette — Swept wing/);
  assert.match(text, /dark feathered edge/);
  assert.match(text, /Find people you can show up for/);

  const draft = await exportText(
    page,
    sheet.getByRole("button", { name: "Export draft", exact: true }),
  );
  assert.deepEqual(JSON.parse(draft), build);

  await range.getByRole("button", { name: "Range", exact: true }).click();
  await sheet.waitFor({ state: "hidden" });
  await page.locator('[id="07.range"]').waitFor();

  const mobile = await openSheet({ width: 375, height: 750 });
  assert.ok(
    await mobile.sheet.evaluate(
      (dialog) => dialog.scrollWidth <= dialog.clientWidth,
    ),
  );
  await mobile.sheet
    .getByRole("link", { name: "Ghoul Abilities", exact: true })
    .click();
  assert.ok(
    await mobile.sheet
      .getByRole("heading", { name: "Ghoul Abilities", exact: true })
      .isVisible(),
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS sheet descriptions, selected benchmarks, package benefits, configurations, chapter links, editable draft, text export and mobile layout.",
  );
} finally {
  await browser.close();
}
