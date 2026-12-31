// the engine, bundled for Node, with its maps loaded
import * as esbuild from 'esbuild'; import fs from 'node:fs';
await esbuild.build({ entryPoints: ['src/engine.js', 'src/data.js', 'src/world.js', 'src/land.js', 'src/cities.js', 'src/future.js', 'src/rivals.js'], bundle: true, splitting: true, format: 'esm', outdir: 'test/out/e', outExtension: { '.js': '.mjs' }, logLevel: 'error' });
const [E, D, Wd, L, C, F, V] = await Promise.all(['engine', 'data', 'world', 'land', 'cities', 'future', 'rivals'].map((n) => import(`./out/e/${n}.mjs`))); export { E, D, Wd, L, C, F, V }; export const X = { ...E, ...D, ...L, ...C };
export const load = (...ids) => ids.map((i) => L.maps[i] || L.addMap(C.parse(JSON.parse(fs.readFileSync(`public/cities/${i}.json`))))); load('noida');
