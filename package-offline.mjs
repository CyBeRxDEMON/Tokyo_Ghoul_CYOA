import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { build } from "vite";

// Embed the production build so the local edition also runs directly from file://.
const output = process.argv[2];
if (!output) throw new Error("Supply the output HTML path.");
const directory = fs.mkdtempSync(
  path.join(os.tmpdir(), "tokyo-ghoul-offline-"),
);
try {
  await build({ mode: "offline", build: { outDir: directory } });
  packageOffline();
} finally {
  fs.rmSync(directory, { recursive: true, force: true });
}

function packageOffline() {
  const assets = path.join(directory, "assets");
  const find = (ext) =>
    fs.readdirSync(assets).find((name) => name.endsWith(ext));
  const encode = (filename, type) =>
    "data:" + type + ";base64," + fs.readFileSync(filename).toString("base64");
  const credits = [
    "credits.json",
    "native-credits.json",
    "external-credits.json",
    "curated-credits.json",
    "choice-photo-credits.json",
    "editorial-art-credits.json",
  ].flatMap((f) =>
    JSON.parse(fs.readFileSync(path.join(directory, "art", f), "utf8")),
  );
  const media = Object.fromEntries(
    [...new Set(credits.map((p) => p.file))].map((filename) => [
      filename,
      encode(path.join(directory, "art", filename), "image/webp"),
    ]),
  );
  const css = fs
    .readFileSync(path.join(assets, find(".css")), "utf8")
    .replace(/url\(([^)]+)\)/g, (match, url) => {
      const filename = path.basename(url.replace(/["']/g, ""));
      return filename.endsWith(".woff2") || filename.endsWith(".woff")
        ? "url(" +
            encode(
              path.join(assets, filename),
              "font/" + path.extname(filename).slice(1),
            ) +
            ")"
        : match;
    });
  const js = fs
    .readFileSync(path.join(assets, find(".js")), "utf8")
    .replace(/<\/script/gi, "<\\/script");
  const json = (value) => JSON.stringify(value).replace(/</g, "\\u003c");
  const kagune = path.join(directory, "kagune");
  const models = Object.fromEntries(
    fs
      .readdirSync(kagune)
      .filter((name) => name.endsWith(".glb"))
      .map((name) => [
        path.basename(name, ".glb"),
        encode(path.join(kagune, name), "model/gltf-binary"),
      ]),
  );
  const page = fs
    .readFileSync(path.join(directory, "index.html"), "utf8")
    .replace(/<script type="module"[^>]*><\/script>/, "")
    .replace(/<link rel="stylesheet"[^>]*>/, () => "<style>" + css + "</style>")
    .replace(
      "</body>",
      () =>
        '<script type="application/json" id="software-licenses">' +
        json(fs.readFileSync(path.join(directory, "licenses.txt"), "utf8")) +
        "</script><script>window.__tgMedia=" +
        json(media) +
        ";window.__tgCredits=" +
        json(credits) +
        ";window.__tgKagune=" +
        json(models) +
        '</script><script type="module">' +
        js +
        "</script></body>",
    );
  fs.writeFileSync(output, page);
}
