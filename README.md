# Bharat Bazaar

A business and city simulation on real Indian streets. There are two jobs, and you can do both. Build a company from one farm and one shop, or take charge of the Nagar Nigam and run the city itself.

In the company you start with one farm and one shop. Ninety rival companies already own farms, factories, mines and stores, and everything they make, buy and sell sets the prices.

- `src/world.js`: the rival economy. Production, demand, stocks, prices, investment. No drawing.
- `src/flow.js`: the city's people. Where they live, how they travel along the streets, and which shop each household picks.
- `src/rivals.js`: five local firms in each city. Each simulates its options, learns how you react, and negotiates.
- `src/economy.js`: confidence, borrowing, inflation and the Reserve Bank's rate, and the causes behind each price move.
- `src/future.js`: the strategy room. Plays copies of the game forward with and without a plan.
- `src/engine.js`: your company. Exchange, contracts, construction, research, boardroom, bonds, shares, statements. No drawing.
- `src/data.js`, `src/story.js`: 122 goods, 84 buildings to own and 20 a city can build, headlines, tenders, assistant questions, goals.
- `src/cities.js`, `src/land.js`: thirty real city areas, their plots, land prices, neighbours, tenants and branches.
- `src/civic.js`, `src/asks.js`: the Nagar Nigam. Neighbourhoods with their own water, streets, lamps and opinions; budgets, rules, works, complaints, state schemes, the city survey and elections. No drawing.
- `src/roads.js`: the road network junction by junction, and the evening traffic that finds its own way through it. Trials of a plan run on a copy.
- `src/photo.js`, `src/walls.js`, `src/trees.js`, `src/cars.js`, `src/streets.js`: the light, the photographed walls and trees, vehicles, and what the city office puts on the street.
- `art/`: Python for Blender that photographs building fronts and trees from every side of the light, and works out the sky. `python3 art/facade.py`, `trees.py`, `sky.py`, then `pack.py` writes `public/art/`.
- `src/ui.js`, `src/pages/`, `src/parts.js`: the interface and its charts. `src/tour.js`: the guided tours.
- `src/town.js`, `src/ground.js`, `src/models.js`, `src/walkers.js`, `src/kit.js`: the 3D city, its buildings and people, and the graphics settings.
- `src/sound.js`, `src/music.js`: sound made in code. Music is off until the player turns it on.
- `src/account.js`: saving to the player's own Google Drive, and backup files.
- `android/`: the Android app, a small shell around the same game.
- `public/cities/`: one map file for each area. `maps/` holds the Python that made them from open data (`ov.py`, `und.py`, `addr.py`, `div.py` download, `build.py` builds).

`npm install`, then `npm start` to play at http://localhost:5173 or `npm run build` for `dist/`.

Checks without a browser: `node test/books.mjs` (a random player using every feature, books checked nightly), `engine.mjs` (pacing), `styles.mjs` (strategies compared), `cities.mjs` (every city can be played), `land.mjs`, `special.mjs`, `flow.mjs` (people and streets), `rivals.mjs` (what the firms decide), `future.mjs` (forecasts), `civic.mjs` (an idle mayor against a working one), `roads.mjs` (traffic). With Chrome: `play.cjs` (moving an old company in, touch, saving, silence, speed), `mayor.cjs` (a month at the city office), `tour.cjs`, `views.cjs` (every page), `street.cjs` (people), `tour30.cjs` (pictures of the cities), `app.cjs` (the packed game with a stand-in for Android and Google Drive), `levels.cjs` (loudness), `thumb.cjs` (cover picture).

Map data: © OpenStreetMap contributors (ODbL), Overture Maps Foundation, with building outlines by Microsoft and Google. Most building heights are guesses. All companies are invented. Prices start from typical Indian wholesale prices and are not live quotes.
