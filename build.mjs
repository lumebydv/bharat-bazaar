// Bundles the game into dist/. --serve hosts it and rebuilds on change. --app makes the copy that goes inside the Android app.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import * as esbuild from 'esbuild';

const app = process.argv.includes('--app'), out = app ? 'android/app/src/main/assets/game' : 'dist', cfg = JSON.parse(readFileSync('config.json')), { version } = JSON.parse(readFileSync('package.json'));
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
let html = readFileSync('index.html', 'utf8'); if (app) html = html.replace(/<link[^>]*fonts\.g[^>]*>\n?/g, '').replace(/<meta name="claude:search"[^>]*>\n?/, '').replace('<style>', `<style>\n${readFileSync('fonts/face.css', 'utf8')}`);
writeFileSync(`${out}/index.html`, html); cpSync('public', out, { recursive: true }); if (app) { rmSync(`${out}/thumb.jpg`, { force: true }); cpSync('fonts', `${out}/fonts`, { recursive: true, filter: (f) => !f.endsWith('.css') }); }
const options = { entryPoints: ['src/main.js'], bundle: true, minify: true, target: 'es2020', outfile: `${out}/game.js`, logLevel: 'warning', define: { __GOOGLE_ID__: JSON.stringify(cfg.googleWebClientId), __VER__: JSON.stringify(version) } };

if (process.argv.includes('--serve')) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  const { port } = await ctx.serve({ servedir: 'dist', port: 5173 });
  console.log(`Bharat Bazaar is running at http://localhost:${port}`);
} else await esbuild.build(options);
