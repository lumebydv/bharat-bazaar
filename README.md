# Bharat Bazaar

A business simulation of the Indian economy. You start with one farm and one shop. Ninety rival companies already own farms, factories, mines and stores, and everything they make, buy and sell sets the prices.

- `src/world.js`: the rival economy. Production, demand, stocks, prices, investment. No drawing.
- `src/engine.js`: your company. Exchange, contracts, construction, research, boardroom, bonds, shares, statements. No drawing.
- `src/data.js`, `src/story.js`: 122 goods, 72 buildings, headlines, tenders, assistant questions, goals.
- `src/ui.js`, `src/pages/`, `src/parts.js`: the interface and its charts.
- `src/cities.js`, `src/land.js`: thirty real city areas, their plots, land prices, neighbours, tenants and branches.
- `src/town.js`, `src/ground.js`, `src/models.js`, `src/kit.js`: the 3D city and its buildings. `src/tour.js`: the guided tour. `src/sound.js`: sound effects. There is no music.
- `public/cities/`: one map file for each area. `maps/` holds the Python that made them from open data (`ov.py`, `und.py`, `addr.py`, `div.py` download, `build.py` builds).

`npm install`, then `npm start` to play at http://localhost:5173 or `npm run build` for `dist/`.

Checks without a browser: `node test/books.mjs` (a random player using every feature, books checked nightly), `engine.mjs` (pacing), `styles.mjs` (strategies compared), `cities.mjs` (every city can be played), `land.mjs`, `special.mjs`. With Chrome: `play.cjs` (moving an old company in, touch, saving, silence, speed), `tour.cjs`, `views.cjs` (every page), `tour30.cjs` (pictures of the cities), `thumb.cjs` (cover picture).

Map data: © OpenStreetMap contributors (ODbL), Overture Maps Foundation, with building outlines by Microsoft and Google. Most building heights are guesses. All companies are invented. Prices start from typical Indian wholesale prices and are not live quotes.
