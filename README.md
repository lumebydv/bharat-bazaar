# Bharat Bazaar

A business simulation of the Indian economy. You start with one farm and one shop. Ninety rival companies already own farms, factories, mines and stores, and everything they make, buy and sell sets the prices.

- `src/world.js`: the rival economy. Production, demand, stocks, prices, investment. No drawing.
- `src/flow.js`: the city's people. Where they live, how they travel along the streets, and which shop each household picks.
- `src/rivals.js`: five local firms in each city. Each simulates its options, learns how you react, and negotiates.
- `src/economy.js`: confidence, borrowing, inflation and the Reserve Bank's rate, and the causes behind each price move.
- `src/future.js`: the strategy room. Plays copies of the game forward with and without a plan.
- `src/engine.js`: your company. Exchange, contracts, construction, research, boardroom, bonds, shares, statements. No drawing.
- `src/data.js`, `src/story.js`: 122 goods, 72 buildings, headlines, tenders, assistant questions, goals.
- `src/cities.js`, `src/land.js`: thirty real city areas, their plots, land prices, neighbours, tenants and branches.
- `src/ui.js`, `src/pages/`, `src/parts.js`: the interface and its charts. `src/tour.js`: the guided tours.
- `src/town.js`, `src/ground.js`, `src/models.js`, `src/walkers.js`, `src/kit.js`: the 3D city, its buildings and people, and the graphics settings.
- `src/sound.js`, `src/music.js`: sound made in code. Music is off until the player turns it on.
- `src/account.js`: saving to the player's own Google Drive, and backup files.
- `android/`: the Android app, a small shell around the same game.
- `public/cities/`: one map file for each area. `maps/` holds the Python that made them from open data (`ov.py`, `und.py`, `addr.py`, `div.py` download, `build.py` builds).

`npm install`, then `npm start` to play at http://localhost:5173 or `npm run build` for `dist/`.

Checks without a browser: `node test/books.mjs` (a random player using every feature, books checked nightly), `engine.mjs` (pacing), `styles.mjs` (strategies compared), `cities.mjs` (every city can be played), `land.mjs`, `special.mjs`, `flow.mjs` (people and streets), `rivals.mjs` (what the firms decide), `future.mjs` (forecasts). With Chrome: `play.cjs` (moving an old company in, touch, saving, silence, speed), `tour.cjs` and `tour4.cjs`, `views.cjs` (every page), `street.cjs` (people), `tour30.cjs` (pictures of the cities), `app.cjs` (the packed game with a stand-in for Android and Google Drive), `levels.cjs` (loudness), `thumb.cjs` (cover picture).

Map data: © OpenStreetMap contributors (ODbL), Overture Maps Foundation, with building outlines by Microsoft and Google. Most building heights are guesses. All companies are invented. Prices start from typical Indian wholesale prices and are not live quotes.
