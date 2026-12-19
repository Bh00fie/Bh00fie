// node --test 'generator/*.test.mjs'
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { heroCard, journeyCard, numbersCard, reposCard } from './cards.mjs';
import { currentStreak, longestStreak, pickYear, summarise, windowFor } from './stats.mjs';

const fixture = JSON.parse(await readFile(new URL('fixtures/sample.json', import.meta.url), 'utf8'));
const profile = JSON.parse(await readFile(new URL('../profile.json', import.meta.url), 'utf8'));
const today = new Date('2026-12-19T12:00:00Z');
const days = (...counts) => counts.map((count, i) => ({ date: `2026-03-${String(i + 1).padStart(2, '0')}`, count }));

test('pickYear keeps last year for the first fortnight of January', () => {
  assert.equal(pickYear(null, new Date('2027-01-10T00:00:00Z')), 2026);
  assert.equal(pickYear(null, new Date('2027-01-15T00:00:00Z')), 2027);
  assert.equal(pickYear(null, today), 2026);
  assert.equal(pickYear(2024, today), 2024);
});

test('windowFor stops at today, or at 31 December for a past year', () => {
  assert.equal(windowFor(2026, today).to, today);
  assert.equal(windowFor(2025, today).to.toISOString(), '2025-12-31T23:59:59.000Z');
  assert.equal(windowFor(2026, today).from.toISOString(), '2026-01-01T00:00:00.000Z');
});

test('longestStreak finds the longest run of active days', () => {
  assert.deepEqual(longestStreak(days(1, 2, 0, 1, 1, 1, 0)), { days: 3, from: '2026-03-04', to: '2026-03-06' });
  assert.equal(longestStreak(days(0, 0)).days, 0);
});

test('currentStreak is not broken by a quiet today', () => {
  const d = days(0, 1, 1, 0);
  assert.equal(currentStreak(d, new Date('2026-03-04T12:00:00Z')), 2);
  assert.equal(currentStreak(d, new Date('2026-03-05T12:00:00Z')), 0);
});

test('summarise names public repos only and weights languages by commits', () => {
  const s = summarise(fixture.user, { year: 2026, today });
  assert.equal(s.total, 515);
  assert.deepEqual(s.topRepos.map((r) => r.name), ['sample-agent-toolkit', 'sample-portfolio-site', 'a-very-long-sample-repository-name-for-testing']);
  assert.equal(s.privateCommits, 128);
  assert.ok(Math.abs(s.languages.reduce((n, l) => n + l.share, 0) - 1) < 1e-9);
  assert.ok(s.languages.length <= 5);
});

test('every card draws, with no private repo names and no gaps in the data', () => {
  const s = summarise(fixture.user, { year: 2026, today });
  for (const draw of [heroCard, numbersCard, reposCard, journeyCard]) {
    const svg = draw(s, profile);
    assert.match(svg, /^<svg [^>]*role="img"/);
    assert.match(svg, /<\/svg>\s*$/);
    assert.match(svg, /<title>[^<]+<\/title>/);
    assert.doesNotMatch(svg, /private-one|private-two|undefined|NaN|null/);
  }
});

test('a year with nothing in it still draws', () => {
  const empty = structuredClone(fixture.user);
  const cc = empty.contributionsCollection;
  cc.contributionCalendar.totalContributions = 0;
  for (const w of cc.contributionCalendar.weeks) for (const d of w.contributionDays) d.contributionCount = 0;
  cc.commitContributionsByRepository = [];
  cc.restrictedContributionsCount = 0;
  const s = summarise(empty, { year: 2026, today });
  for (const draw of [heroCard, numbersCard, reposCard, journeyCard]) {
    assert.doesNotMatch(draw(s, profile), /undefined|NaN/);
  }
});
