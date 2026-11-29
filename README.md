# Tokyo Ghoul Interactive CYOA

A browser-based fan CYOA with 18 chapters. A new build opens at Difficulty & Currency. Click an illustrated card to choose it. Choices with tiers, targets, or custom forms open an editor. Related branches open as the build develops.

## Play

Open the GitHub Pages site or use the standalone HTML in a browser. The build library exports and imports JSON drafts. The build sheet summarizes your selections and point balance. Local saves stay in the browser where you made them.

Open **Ghoul Abilities → Kagune Lab** once you have a Kagune type. Customize forms, compare them side by side, or preview them together on one host. The 3D preview requires WebGL 2. Appearance edits save with your build.

The ledger uses the project's current working prices. The build sheet labels unpriced World and equipment choices. The character gallery applies era eligibility. Exact numerical inheritance remains open for the profiles that lack starting snapshots.

## Development

Use Node 22.12 or newer. Run `npm ci` and `npm run dev` for local development. Run `npm run build` to produce the static site in `dist`. GitHub Pages serves the build in `docs`. When preparing a new deployment, update that directory with the latest contents of `dist` and retain its `.nojekyll` file.

To build a standalone offline copy with the 3D models embedded, run `node package-offline.mjs Tokyo_Ghoul_CYOA.html`.

Run `node --test pricing-check.mjs context-check.mjs` for the rules checks. The browser checks accept a test URL and use the installed Microsoft Edge browser.

## Artwork

Each illustration has a source and creator credit in the in-game gallery and the manifests in `public/art`. The sources include publishers' publicly available artwork, museum collections, Wikimedia Commons, and artwork by the credited [Game-icons.net artists](https://game-icons.net/about.html). Tokyo Ghoul was created by Sui Ishida.
