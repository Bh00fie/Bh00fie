// Redraws the cards in cards/ from profile.json.
//
//   node generator/build.mjs [--out dir]
//
// To change a card, edit profile.json: the workflow in .github/workflows/card.yml
// runs this whenever profile.json changes on main.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { journeyCard, likesCard, stackCard } from './cards.mjs';

const root = new URL('../', import.meta.url);
const { values: args } = parseArgs({ options: { out: { type: 'string' } } });

const profile = JSON.parse(await readFile(new URL('profile.json', root), 'utf8'));
const out = args.out ? pathToFileURL(path.resolve(args.out) + '/') : new URL('cards/', root);
await mkdir(out, { recursive: true });
const cards = { journey: journeyCard, stack: stackCard, likes: likesCard };
for (const [name, draw] of Object.entries(cards)) {
  await writeFile(new URL(`${name}.svg`, out), draw(profile));
}
console.log(`Drew ${Object.keys(cards).join(', ')}.`);
