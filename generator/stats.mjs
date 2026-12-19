// Turns the GitHub GraphQL answer into the numbers the cards show.
// Pure functions only, so they can be tested without the network.

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// The year the cards cover: the configured one, else this year, except in the
// first fortnight of January, when last year still makes the better story.
export function pickYear(configured, today) {
  if (configured) return Number(configured);
  const y = today.getUTCFullYear();
  return today.getUTCMonth() === 0 && today.getUTCDate() < 15 ? y - 1 : y;
}

// The window to ask GitHub about: 1 January to today, or to 31 December for a past year.
export function windowFor(year, today) {
  const from = new Date(Date.UTC(year, 0, 1));
  const end = new Date(Date.UTC(year, 11, 31, 23, 59, 59));
  const to = today < end ? today : end;
  return { from, to };
}

const isoDay = (d) => d.toISOString().slice(0, 10);
const addDays = (day, n) => isoDay(new Date(Date.parse(day + 'T00:00:00Z') + n * 86400000));

// Longest run of consecutive days with at least one contribution.
export function longestStreak(days) {
  let best = { days: 0, from: null, to: null };
  let run = 0;
  let start = null;
  let prev = null;
  for (const d of days) {
    if (d.count > 0) {
      run = prev && addDays(prev, 1) === d.date && run > 0 ? run + 1 : 1;
      if (run === 1) start = d.date;
      if (run > best.days) best = { days: run, from: start, to: d.date };
    } else run = 0;
    prev = d.date;
  }
  return best;
}

// Days in a row up to today. A quiet today doesn't break it until the day is over.
export function currentStreak(days, today) {
  const byDate = new Map(days.map((d) => [d.date, d.count]));
  let day = isoDay(today);
  if (!byDate.get(day)) day = addDays(day, -1);
  let n = 0;
  while (byDate.get(day) > 0) {
    n += 1;
    day = addDays(day, -1);
  }
  return n;
}

const maxIndex = (xs) => xs.reduce((best, x, i) => (x > xs[best] ? i : best), 0);

/**
 * @param {object} user  data.user from the GraphQL query in wrapped.mjs
 * @param {{year: number, today: Date}} opts
 */
export function summarise(user, { year, today }) {
  const cc = user.contributionsCollection;
  const { to } = windowFor(year, today);
  const last = isoDay(to);
  const first = `${year}-01-01`;
  const days = cc.contributionCalendar.weeks
    .flatMap((w) => w.contributionDays)
    .map((d) => ({ date: d.date, count: d.contributionCount }))
    .filter((d) => d.date >= first && d.date <= last)
    .sort((a, b) => (a.date < b.date ? -1 : 1));

  const months = Array(12).fill(0);
  const weekdays = Array(7).fill(0);
  let bestDay = { date: null, count: 0 };
  for (const d of days) {
    const date = new Date(d.date + 'T00:00:00Z');
    months[date.getUTCMonth()] += d.count;
    weekdays[date.getUTCDay()] += d.count;
    if (d.count > bestDay.count) bestDay = d;
  }

  // Repos: public ones by name; private ones are only ever counted, never named.
  const byRepo = cc.commitContributionsByRepository.map((r) => ({
    name: r.repository.name,
    private: r.repository.isPrivate,
    language: r.repository.primaryLanguage?.name ?? null,
    commits: r.contributions.totalCount,
  }));
  const topRepos = byRepo
    .filter((r) => !r.private)
    .sort((a, b) => b.commits - a.commits)
    .slice(0, 3)
    .map(({ name, language, commits }) => ({ name, language, commits }));
  const privateCommits = byRepo.filter((r) => r.private).reduce((n, r) => n + r.commits, 0);

  // Languages, weighted by commits this year. Private repos count here without names.
  const weights = new Map();
  for (const r of byRepo) if (r.language) weights.set(r.language, (weights.get(r.language) || 0) + r.commits);
  const totalWeight = [...weights.values()].reduce((a, b) => a + b, 0);
  let languages = [...weights.entries()].sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, share: n / totalWeight }));
  if (languages.length > 5) {
    const rest = languages.slice(4).reduce((s, l) => s + l.share, 0);
    languages = [...languages.slice(0, 4), { name: 'Other', share: rest }];
  }

  const repos = user.repositories;
  const total = cc.contributionCalendar.totalContributions;
  return {
    year,
    from: first,
    to: last,
    complete: last === `${year}-12-31`,
    total,
    commits: cc.totalCommitContributions,
    pullRequests: cc.totalPullRequestContributions,
    reviews: cc.totalPullRequestReviewContributions,
    issues: cc.totalIssueContributions,
    newRepos: cc.totalRepositoryContributions,
    privateContributions: cc.restrictedContributionsCount,
    activeDays: days.filter((d) => d.count > 0).length,
    months,
    busiestMonth: total ? maxIndex(months) : null,
    weekdays,
    favouriteDay: total ? maxIndex(weekdays) : null,
    bestDay: bestDay.count ? bestDay : null,
    longestStreak: longestStreak(days),
    currentStreak: currentStreak(days, to),
    topRepos,
    privateCommits,
    languages,
    stars: repos.nodes.reduce((n, r) => n + r.stargazerCount, 0),
    publicRepos: repos.totalCount,
  };
}
