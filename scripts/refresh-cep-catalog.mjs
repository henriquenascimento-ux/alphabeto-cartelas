import fs from 'node:fs';

const url = process.env.ALPHA_SITE_URL || 'https://cartelas-fabrijet.alphabeto-4242.chatgpt.site';
const response = await fetch(`${url}/api/site-state`);
if (!response.ok) throw new Error(`Site catalog request failed: ${response.status}`);
const body = await response.json();
const { palettes, printerProfiles } = body.state || {};
if (!Array.isArray(palettes) || !Array.isArray(printerProfiles)) throw new Error('Invalid site catalog response.');
const tpg = JSON.parse(fs.readFileSync('ui/src/data/tpg.json', 'utf8'));
const usedTpg = {};
for (const palette of palettes) for (const item of palette.items || []) {
  const name = Array.isArray(item) ? item[0] : item.name;
  const reference = Array.isArray(item) ? item[1] : item.reference;
  const match = String(reference || name || '').match(/(?:^|\D)(\d{2})-?(\d{4})(?:\D|$)/);
  const key = match ? `${match[1]}-${match[2]}` : '';
  if (key && tpg[key]) usedTpg[key] = tpg[key];
}
const catalog = { format: 'alpha-catalog-v1', exportedAt: new Date().toISOString(), palettes, printerProfiles, tpg: usedTpg };
const targets = process.argv.slice(2).length ? process.argv.slice(2) : ['alpha-ficha', 'alpha-photoshop'];
for (const extension of targets) {
  fs.writeFileSync(`extension/${extension}/catalog.json`, JSON.stringify(catalog));
  fs.writeFileSync(`extension/${extension}/catalog-data.js`, `window.ALPHA_CATALOG = ${JSON.stringify(catalog)};\n`);
}
console.log(`${palettes.length} palettes, ${palettes.reduce((sum, p) => sum + p.items.length, 0)} colors, ${Object.keys(usedTpg).length} TPG references`);
