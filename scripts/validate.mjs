import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const manifest = JSON.parse(readFileSync('manifest.webmanifest', 'utf8'));
if (manifest.name !== 'SOUQI | سوقي' || manifest.start_url !== './') throw new Error('Invalid PWA manifest');
const htmlFiles = readdirSync('.').filter(name => name.endsWith('.html'));
const missing = [];
for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8');
  for (const match of html.matchAll(/(?:src|href)=["']([^"'#?]+)["']/g)) {
    const asset = match[1];
    if (/^(?:https?:|data:|mailto:|tel:|javascript:)/i.test(asset)) continue;
    if (!existsSync(join('.', asset))) missing.push(file + ' -> ' + asset);
  }
}
if (missing.length) throw new Error('Missing local assets:\\n' + missing.join('\\n'));
for (const path of ['sw.js','assets/souqi-mark.svg','css/style.css','js/firebase.js','js/home.js','seller-store.html','seller-products.html','seller-inventory.html','seller-logs.html','js/seller-store.js','js/seller-products.js','js/seller-inventory.js','js/seller-logs.js','stores.html','store.html','js/stores.js','js/public-store.js']) {
  if (!existsSync(path)) throw new Error('Missing required file: ' + path);
}
for (const file of ['seller.html','seller-store.html','seller-products.html','seller-inventory.html','seller-logs.html','orders.html','stores.html','store.html']) {
 const html=readFileSync(file,'utf8');
 const ids=[...html.matchAll(/\bid=["']([^"']+)["']/g)].map(m=>m[1]);
 if(new Set(ids).size!==ids.length) throw new Error('Duplicate HTML id in '+file);
}
console.log('SOUQI static validation passed: ' + htmlFiles.length + ' HTML pages, manifest, and local assets.');
