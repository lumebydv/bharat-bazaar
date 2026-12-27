# Bharat Bazaar

A business simulation of the Indian economy, inspired by games like Sim Companies. 114 goods, 52 building types, one company: yours.

`npm install`, then `npm start` and open http://localhost:5173. `npm run build` writes the finished game to `dist/`.

| File | What it does |
|---|---|
| `src/data.js` | Goods, recipes, buildings, rival companies, news events |
| `src/engine.js` | The whole economy, with no drawing in it: prices, production, stores, research, contracts, bonds, accounts |
| `src/town.js` | The 3D town and its building models |
| `src/icons.js` | The icon for every good |
| `src/ui.js`, `src/main.js` | Pages, clock, saving, touch |
| `src/kit.js`, `src/core.js`, `src/sound.js` | Renderer, maths and synthesised sound |

Recipes are cost shares, so changing a price keeps the economy balanced. `node test/engine.mjs 200` plays 200 days and checks that every day's profit statement matches the change in company value.
