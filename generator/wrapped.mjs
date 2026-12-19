// Rebuilds the profile cards in cards/ from this year's GitHub activity.
//
//   GITHUB_TOKEN=... node generator/wrapped.mjs       (what the daily workflow runs)
//   node generator/wrapped.mjs --fixture generator/fixtures/sample.json [--out dir] [--today 2026-12-19]
//
// The words (name, tagline, the route so far) come from profile.json.
// Private repos are counted but never named.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { heroCard, journeyCard, numbersCard, reposCard } from './cards.mjs';
import { pickYear, summarise, windowFor } from './stats.mjs';

const root = new URL('../', import.meta.url);

const QUERY = `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    repositories(ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false, first: 100) {
      totalCount
      nodes { stargazerCount }
    }
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalPullRequestContributions
      totalPullRequestReviewContributions
      totalIssueContributions
      totalRepositoryContributions
      restrictedContributionsCount
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
      commitContributionsByRepository(maxRepositories: 25) {
        repository { name isPrivate primaryLanguage { name } }
        contributions { totalCount }
      }
    }
  }
}`;

async function fetchUser(login, from, to, token) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-cards' },
    body: JSON.stringify({ query: QUERY, variables: { login, from: from.toISOString(), to: to.toISOString() } }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.errors || !body.data?.user) {
    throw new Error(`GitHub API: ${res.status} ${JSON.stringify(body.errors || body.message || body).slice(0, 400)}`);
  }
  return body.data.user;
}

const { values: args } = parseArgs({ options: { fixture: { type: 'string' }, out: { type: 'string' }, today: { type: 'string' } } });

const profile = JSON.parse(await readFile(new URL('profile.json', root), 'utf8'));
const today = args.today ? new Date(args.today + 'T12:00:00Z') : new Date();
const year = pickYear(profile.year, today);

let user;
if (args.fixture) {
  user = JSON.parse(await readFile(args.fixture, 'utf8')).user;
} else {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error('Set GITHUB_TOKEN, or pass --fixture to build from saved data.');
  const { from, to } = windowFor(year, today);
  user = await fetchUser(profile.login, from, to, token);
}

const stats = summarise(user, { year, today });
const out = args.out ? pathToFileURL(path.resolve(args.out) + '/') : new URL('cards/', root);
await mkdir(out, { recursive: true });
const cards = { hero: heroCard, numbers: numbersCard, repos: reposCard, journey: journeyCard };
for (const [name, draw] of Object.entries(cards)) {
  await writeFile(new URL(`${name}.svg`, out), draw(stats, profile));
}
console.log(`Built ${Object.keys(cards).length} cards for ${year}: ${stats.total} contributions, longest streak ${stats.longestStreak.days} days.`);
