// Mette il sito costruito nella cartella principale del repository, da dove GitHub Pages lo serve.
import { cpSync, rmSync, writeFileSync } from 'node:fs';
const casa = new URL('../', import.meta.url), fatto = new URL('./dist/', import.meta.url);
rmSync(new URL('app/', casa), { recursive: true, force: true });
cpSync(new URL('app/', fatto), new URL('app/', casa), { recursive: true });
for (const f of ['index.html', 'servizio.js']) cpSync(new URL(f, fatto), new URL(f, casa));
writeFileSync(new URL('.nojekyll', casa), '');
