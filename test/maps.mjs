// loads city maps from disk for the tests that run without a browser
import fs from 'node:fs'; import { parse } from '../src/cities.js'; import { addMap } from '../src/land.js';
export const load = (...ids) => ids.map((i) => addMap(parse(JSON.parse(fs.readFileSync(new URL(`../public/cities/${i}.json`, import.meta.url))))));
