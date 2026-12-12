#!/usr/bin/env node
// Remplace les REPLACE_* d'un fichier d'environnement par les variables d'environnement du même nom.
//   REPLACE_REVENUECAT_ANDROID_KEY -> REVENUECAT_ANDROID_KEY
//   REPLACE_SUPPORT_EMAIL          -> SUPPORT_EMAIL
//   REPLACE_PRIVACY_POLICY_URL     -> PRIVACY_POLICY_URL
// Sans --optional, échoue si une variable manque. Avec --optional, la valeur manquante devient vide.
import { readFileSync, writeFileSync } from 'node:fs';

const [file, ...flags] = process.argv.slice(2);
const optional = flags.includes('--optional');
if (!file) {
  console.error('Usage : node tools/inject-env.mjs <fichier> [--optional]');
  process.exit(2);
}
let src = readFileSync(file, 'utf8');
const missing = [];
src = src.replace(/REPLACE_([A-Z0-9_]+)/g, (_, name) => {
  const v = process.env[name];
  if (v === undefined || v === '') {
    missing.push(name);
    return optional ? '' : `REPLACE_${name}`;
  }
  return v.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
});
if (missing.length && !optional) {
  console.error(`Variables manquantes : ${[...new Set(missing)].join(', ')}`);
  process.exit(1);
}
writeFileSync(file, src);
console.log(`Configuration injectée dans ${file}`);
