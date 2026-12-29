// Emberdeep — build the single self-contained docs/index.html shipped on
// GitHub Pages (mrchatam/emberdeep) from the modular source in game/.
//
// What it does:
//   1. Reads game/index.html for the stylesheet + script load order.
//   2. Inlines the CSS into a <style> block and each JS module into its own
//      <script> block, preserving order (modules attach to global ED).
//   3. Rewrites every './assets/...' string literal in JS/CSS to a base64
//      data URI so the bundle needs zero external requests (offline-safe).
//   4. Writes docs/index.html and prints a size/manifest summary.
//
// Usage: node tools/build-docs.mjs [--check]
//   --check  build in memory and fail if docs/index.html is stale.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const gameDir = join(root, 'game');
const outPath = join(root, 'docs', 'index.html');
const checkOnly = process.argv.includes('--check');

const MIME = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml',
};

const dataUriCache = new Map();
function assetDataUri(rel) {
  if (dataUriCache.has(rel)) return dataUriCache.get(rel);
  const file = join(gameDir, rel.replace(/^\.\//, ''));
  if (!existsSync(file)) throw new Error(`Missing asset referenced by source: ${rel}`);
  const ext = rel.slice(rel.lastIndexOf('.')).toLowerCase();
  const mime = MIME[ext];
  if (!mime) throw new Error(`No MIME type known for asset: ${rel}`);
  const uri = `data:${mime};base64,${readFileSync(file).toString('base64')}`;
  dataUriCache.set(rel, uri);
  return uri;
}

function inlineAssets(code, label) {
  let count = 0;
  const out = code.replace(/(['"])(\.\/assets\/[^'"]+)\1/g, (m, q, rel) => {
    count++;
    return `${q}${assetDataUri(rel)}${q}`;
  });
  return { code: out, count };
}

const indexHtml = readFileSync(join(gameDir, 'index.html'), 'utf8');

const cssHrefs = [...indexHtml.matchAll(/<link[^>]+href="(\.\/[^"]+\.css)"/g)].map((m) => m[1]);
const scriptSrcs = [...indexHtml.matchAll(/<script[^>]+src="(\.\/[^"]+\.js)"><\/script>/g)].map((m) => m[1]);
if (!cssHrefs.length || !scriptSrcs.length) {
  throw new Error('Could not find stylesheet/scripts in game/index.html');
}

let assetRefs = 0;
let html = indexHtml;

for (const href of cssHrefs) {
  const css = readFileSync(join(gameDir, href.replace(/^\.\//, '')), 'utf8');
  const inlined = inlineAssets(css, href);
  assetRefs += inlined.count;
  html = html.replace(
    new RegExp(`<link[^>]+href="${href.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^>]*>`),
    () => `<style>\n${inlined.code}\n</style>`,
  );
}

for (const src of scriptSrcs) {
  const js = readFileSync(join(gameDir, src.replace(/^\.\//, '')), 'utf8');
  if (js.includes('</script')) throw new Error(`${src} contains </script — cannot inline safely`);
  const inlined = inlineAssets(js, src);
  assetRefs += inlined.count;
  html = html.replace(
    `<script src="${src}"></script>`,
    () => `<script>\n${inlined.code}\n</script>`,
  );
}

const leftover = html.match(/(?:src|href)="\.\/[^"]+"/g);
if (leftover) throw new Error(`Uninlined local references remain: ${leftover.join(', ')}`);

const banner = '<!-- Built from game/ by tools/build-docs.mjs — do not edit by hand. -->\n';
html = html.replace('<!doctype html>', `<!doctype html>\n${banner}`);

const bytes = Buffer.byteLength(html, 'utf8');
if (checkOnly) {
  const current = existsSync(outPath) ? readFileSync(outPath, 'utf8') : null;
  if (current !== html) {
    console.error('STALE: docs/index.html does not match game/ source. Run: node tools/build-docs.mjs');
    process.exit(1);
  }
  console.log(`OK: docs/index.html is current (${bytes} bytes, ${scriptSrcs.length} scripts, ${dataUriCache.size} unique assets inlined).`);
} else {
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, html);
  console.log(`Built docs/index.html: ${bytes} bytes (${(bytes / 1048576).toFixed(2)} MiB), ` +
    `${scriptSrcs.length} scripts, ${cssHrefs.length} stylesheet(s), ` +
    `${assetRefs} asset references, ${dataUriCache.size} unique assets inlined.`);
}
