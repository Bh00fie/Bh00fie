// node --test 'generator/*.test.mjs'
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { SCENE_NAMES, journeyCard, likesCard, mix, stackCard } from './cards.mjs';

const profile = JSON.parse(await readFile(new URL('../profile.json', import.meta.url), 'utf8'));
const cards = { journeyCard, stackCard, likesCard };

test('profile.json has a name and a route, with exactly one stop marked now', () => {
  assert.ok(profile.name);
  assert.ok(profile.journey.length >= 2);
  for (const stop of profile.journey) for (const key of ['when', 'place', 'what']) assert.ok(stop[key], `${key} missing`);
  assert.equal(profile.journey.filter((s) => s.now).length, 1);
});

test('profile.json lists a stack and likes the cards can draw', () => {
  assert.ok(profile.stack.length > 0);
  for (const row of profile.stack) {
    assert.ok(row.group);
    assert.ok(row.items.length > 0);
  }
  for (const like of profile.likes) {
    assert.ok(SCENE_NAMES.includes(like.scene), `no scene for ${like.scene}`);
    assert.ok(like.label);
  }
});

test('every card draws, with a title for screen readers and no gaps in the data', () => {
  for (const [name, draw] of Object.entries(cards)) {
    const svg = draw(profile);
    assert.match(svg, /^<svg [^>]*role="img"/, name);
    assert.match(svg, /<\/svg>\s*$/, name);
    assert.match(svg, /<title>[^<]+<\/title>/, name);
    assert.doesNotMatch(svg, /undefined|NaN|null/, name);
  }
});

test('each card shows what profile.json says', () => {
  const journey = journeyCard(profile);
  for (const stop of profile.journey) assert.ok(journey.includes(stop.when), stop.when);
  const stack = stackCard(profile);
  for (const row of profile.stack) for (const item of row.items) assert.ok(stack.includes(`>${item}</text>`), item);
  const likes = likesCard(profile);
  for (const like of profile.likes) assert.ok(likes.includes(like.label), like.label);
});

test('text from profile.json is escaped', () => {
  const svg = journeyCard({ name: 'A', journey: [{ when: '1', place: 'R&D <lab>', what: 'x' }, { when: '2', place: 'y', what: 'z', now: true }] });
  assert.ok(svg.includes('R&amp;D &lt;lab&gt;'));
});

test('an unknown scene is an error, not a blank tile', () => {
  assert.throws(() => likesCard({ name: 'A', likes: [{ scene: 'skydiving', label: 'Skydiving' }] }), /No scene called "skydiving"/);
});

test('mix blends colours', () => {
  assert.equal(mix('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(mix('#c2410c', '#faf7f2', 0), '#c2410c');
});
