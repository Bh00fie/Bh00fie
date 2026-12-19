// Redraws cards/journey.svg from profile.json.
//
//   node generator/build.mjs [--out dir]
//
// To change the card, edit profile.json: the workflow in .github/workflows/card.yml
// runs this whenever profile.json changes on main.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { journeyCard } from './card.mjs';

const root = new URL('../', import.meta.url);
const { values: args } = parseArgs({ options: { out: { type: 'string' } } });

const profile = JSON.parse(await readFile(new URL('profile.json', root), 'utf8'));
const out = args.out ? pathToFileURL(path.resolve(args.out) + '/') : new URL('cards/', root);
await mkdir(out, { recursive: true });
await writeFile(new URL('journey.svg', out), journeyCard(profile));
console.log(`Drew the career card with ${profile.journey.length} stops.`);
