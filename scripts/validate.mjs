import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const manifest = JSON.parse(readFileSync('manifest.webmanifest', 'utf8'));
if (manifest.name !== 'SOUQI | سوقي' || manifest.start_url !== './' || manifest.scope !== './')
  throw new Error('Invalid PWA manifest');
if (manifest.display !== 'standalone' || !Array.isArray(manifest.icons) || manifest.icons.length < 2)
  throw new Error('PWA install metadata is incomplete');

for (const icon of manifest.icons) {
  if (!icon.src || !existsSync(join('.', icon.src))) throw new Error('Missing PWA icon: ' + icon.src);
  const bytes = readFileSync(join('.', icon.src));
  const png = bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if (icon.type === 'image/png') {
    if (!png) throw new Error('PWA icon is not a valid PNG: ' + icon.src);
    const actual = bytes.readUInt32BE(16) + 'x' + bytes.readUInt32BE(20);
    if (icon.sizes !== actual) throw new Error('PWA icon size mismatch: ' + icon.src + ' (' + actual + ')');
  }
}

const htmlFiles = readdirSync('.').filter(name => name.endsWith('.html'));
const missing = [];
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  for (const match of html.matchAll(/(?:src|href)=["']([^"'#?]+)["']/g)) {
    const asset = match[1];
    if (/^(?:https?:|data:|mailto:|tel:|javascript:)/i.test(asset)) continue;
    if (!existsSync(join('.', asset))) missing.push(file + ' -> ' + asset);
  }
  if (!html.includes('rel="manifest"') || !html.includes('js/pwa.js'))
    throw new Error('PWA manifest or registration script missing from ' + file);
}
if (missing.length) throw new Error('Missing local assets:\\n' + missing.join('\\n'));

const sw = readFileSync('sw.js', 'utf8');
const shellMatch = sw.match(/const SHELL = \\[([\\s\\S]*?)\\];/);
if (!shellMatch) throw new Error('Service worker shell list not found');
const shellAssets = [...shellMatch[1].matchAll(/['"]([^'"]+)['"]/g)].map(m => m[1]);
const missingShell = shellAssets.filter(asset => !existsSync(join('.', asset.replace(/^\\.\\//, ''))));
if (missingShell.length) throw new Error('Missing service-worker assets:\\n' + missingShell.join('\\n'));

for (const path of ['sw.js','assets/souqi-mark.svg','css/style.css','js/firebase.js','js/home.js','seller-store.html','seller-products.html','seller-inventory.html','seller-logs.html','js/seller-store.js','js/seller-products.js','js/seller-inventory.js','js/seller-logs.js','stores.html','store.html','js/stores.js','js/public-store.js']) {
  if (!existsSync(path)) throw new Error('Missing required file: ' + path);
}
for (const file of ['seller.html','seller-store.html','seller-products.html','seller-inventory.html','seller-logs.html','orders.html','stores.html','store.html']) {
  const html = readFileSync(file, 'utf8');
  const ids = [...html.matchAll(/\\bid=["']([^"']+)["']/g)].map(m => m[1]);
  if (new Set(ids).size !== ids.length) throw new Error('Duplicate HTML id in ' + file);
}
console.log('SOUQI static validation passed: ' + htmlFiles.length + ' HTML pages, manifest icons, service-worker assets, and local links.');
