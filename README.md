# Bharat Bazaar

A business simulation of the Indian economy. You start with one farm and one shop. Ninety rival companies already own farms, factories, mines and stores, and everything they make, buy and sell sets the prices.

- `src/world.js`: the rival economy. Production, demand, stocks, prices, investment. No drawing.
- `src/engine.js`: your company. Exchange, contracts, construction, research, boardroom, bonds, shares, statements. No drawing.
- `src/data.js`, `src/story.js`: 122 goods, 56 buildings, headlines, tenders, assistant questions, goals.
- `src/ui.js`, `src/pages/`, `src/parts.js`: the interface and its charts.
- `src/town.js`, `src/kit.js`: the 3D town. `src/sound.js`: sound effects. There is no music.

`npm install`, then `npm start` to play at http://localhost:5173 or `npm run build` for `dist/`.

Checks: `node test/world.mjs` (prices stay sane), `node test/shock.mjs` (events move prices), `node test/books.mjs` (a random player using every feature, books checked nightly), `node test/engine.mjs` (pacing), `node test/styles.mjs` (strategies compared), `node test/balance.mjs` and `special.mjs` (what each building earns). With Chrome: `touch.cjs`, `save.cjs`, `quiet.cjs`, `first.cjs`, `mid.cjs`.

All companies are invented. Prices start from typical Indian wholesale prices and are not live quotes.
