// node --test 'generator/*.test.mjs'
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { journeyCard, mix } from './card.mjs';

const profile = JSON.parse(await readFile(new URL('../profile.json', import.meta.url), 'utf8'));

test('profile.json has a name and a route, with exactly one stop marked now', () => {
  assert.ok(profile.name);
  assert.ok(profile.journey.length >= 2);
  for (const stop of profile.journey) for (const key of ['when', 'place', 'what']) assert.ok(stop[key], `${key} missing`);
  assert.equal(profile.journey.filter((s) => s.now).length, 1);
});

test('the card draws every stop, with a title for screen readers', () => {
  const svg = journeyCard(profile);
  assert.match(svg, /^<svg [^>]*role="img"/);
  assert.match(svg, /<\/svg>\s*$/);
  assert.match(svg, /<title>[^<]+<\/title>/);
  for (const stop of profile.journey) assert.ok(svg.includes(stop.when), stop.when);
  assert.doesNotMatch(svg, /undefined|NaN|null/);
});

test('text from profile.json is escaped', () => {
  const svg = journeyCard({ name: 'A', journey: [{ when: '1', place: 'R&D <lab>', what: 'x' }, { when: '2', place: 'y', what: 'z', now: true }] });
  assert.ok(svg.includes('R&amp;D &lt;lab&gt;'));
});

test('mix blends colours', () => {
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(mix('#c2410c', '#faf7f2', 0), '#c2410c');
});
