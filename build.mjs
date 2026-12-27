// Bundles the game into dist/. With --serve, also hosts it and rebuilds on change.
import { cpSync, mkdirSync } from 'node:fs';
import * as esbuild from 'esbuild';

mkdirSync('dist', { recursive: true });
cpSync('index.html', 'dist/index.html');
cpSync('public', 'dist', { recursive: true });
const options = { entryPoints: ['src/main.js'], bundle: true, minify: true, target: 'es2020', outfile: 'dist/game.js', logLevel: 'warning' };

if (process.argv.includes('--serve')) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  const { port } = await ctx.serve({ servedir: 'dist', port: 5173 });
  console.log(`Bharat Bazaar is running at http://localhost:${port}`);
} else await esbuild.build(options);
