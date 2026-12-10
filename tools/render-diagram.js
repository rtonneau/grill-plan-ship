// Usage: node tools/render-diagram.js <in.svg> <out.png>
// Renders at 1.5x the SVG's viewBox size, transparent outside the rounded background.
// CHROMIUM_PATH names the browser (default /opt/pw-browsers/chromium); playwright or playwright-core.
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
let pw;
try { pw = require('playwright'); } catch { pw = require('playwright-core'); }

(async () => {
  const [src, dest] = process.argv.slice(2);
  const vb = /viewBox="0 0 (\d+) (\d+)"/.exec(fs.readFileSync(src, 'utf8'));
  if (!vb) throw new Error(`${src}: no viewBox="0 0 W H"`);
  const b = await pw.chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/opt/pw-browsers/chromium' });
  const p = await b.newPage({ viewport: { width: Number(vb[1]), height: Number(vb[2]) }, deviceScaleFactor: 1.5 });
  await p.goto(pathToFileURL(path.resolve(src)).href);
  await p.screenshot({ path: dest, omitBackground: true });
  await b.close();
})();
