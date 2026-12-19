// Draws the four profile cards as self-contained SVG: fonts are embedded, because
// GitHub shows README images through a proxy that blocks outside requests.
// Each card uses one of the four palettes from the abhinandanthour.com redesign,
// in Anton and Inter, and the pixel hiker from the site's footer.
import { readFileSync } from 'node:fs';
import { MONTHS, WEEKDAYS } from './stats.mjs';

const W = 880;

export const PALETTES = {
  cobalt: { bg: '#f3d78f', ink: '#3a1e10', accent: '#1f46d6', onAccent: '#ffffff' },
  matcha: { bg: '#4a1430', ink: '#f4e8d6', accent: '#8cc63f', onAccent: '#2a0a1a' },
  bougainvillea: { bg: '#efebe3', ink: '#2f3a14', accent: '#bf1063', onAccent: '#ffffff' },
  ember: { bg: '#faf7f2', ink: '#16181a', accent: '#c2410c', onAccent: '#ffffff' },
};

// ---- small helpers ----
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = (n) => Number(n).toLocaleString('en-GB');
const plural = (n, one, many = one + 's') => `${num(n)} ${n === 1 ? one : many}`;
const r1 = (n) => Math.round(n * 10) / 10;

// Blend two hex colours: t = 0 gives a, t = 1 gives b.
export function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

// Rough text widths, for fitting and wrapping (SVG text doesn't wrap by itself).
const inter = (text, size, weight = 400) => text.length * size * (weight >= 700 ? 0.58 : 0.54);
const anton = (text, size) => text.length * size * 0.47;
const fit = (text, size, max, measure) => Math.min(size, Math.floor((size * max) / Math.max(1, measure(text, size))));

function wrap(text, size, max, weight) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/)) {
    const next = line ? line + ' ' + word : word;
    if (line && inter(next, size, weight) > max) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function clip(text, size, max, weight) {
  if (inter(text, size, weight) <= max) return text;
  let t = text;
  while (t.length > 1 && inter(t + '…', size, weight) > max) t = t.slice(0, -1);
  return t + '…';
}

// <text> with an entrance animation. delay in seconds; d = the display face.
function text(x, y, value, { size = 16, weight = 400, fill, anchor = 'start', d = false, delay = 0, extra = '' } = {}) {
  const font = d ? ' class="d f"' : ' class="f"';
  const a = anchor === 'start' ? '' : ` text-anchor="${anchor}"`;
  const w = d ? '' : ` font-weight="${weight}"`;
  return `<text x="${r1(x)}" y="${r1(y)}" font-size="${size}"${w}${a} fill="${fill}"${font} style="animation-delay:${delay}s"${extra}>${esc(value)}</text>`;
}

// ---- fonts and shared styles ----
let fontCss;
function fonts() {
  if (fontCss) return fontCss;
  const b64 = (f) => readFileSync(new URL(`./fonts/${f}`, import.meta.url)).toString('base64');
  fontCss =
    `@font-face{font-family:WA;src:url(data:font/woff2;base64,${b64('anton.woff2')}) format('woff2')}` +
    `@font-face{font-family:WI;font-weight:100 900;src:url(data:font/woff2;base64,${b64('inter.woff2')}) format('woff2')}`;
  return fontCss;
}

const STYLE = `
text{font-family:WI,Inter,system-ui,-apple-system,'Segoe UI',sans-serif}
.d{font-family:WA,Anton,Impact,'Arial Narrow',sans-serif}
.f{animation:up .7s cubic-bezier(.2,.7,.2,1) both}
@keyframes up{from{opacity:0;transform:translateY(14px)}}
.fade{animation:fade .9s ease both}
@keyframes fade{from{opacity:0}}
.grow{transform-box:fill-box;transform-origin:50% 100%;animation:grow .9s cubic-bezier(.2,.7,.2,1) both}
@keyframes grow{from{transform:scaleY(0)}}
.fill{transform-box:fill-box;transform-origin:0 50%;animation:fillx 5s linear both}
@keyframes fillx{from{transform:scaleX(0)}}
.span{transform-box:fill-box;transform-origin:0 50%;animation:span 1s cubic-bezier(.2,.7,.2,1) both}
@keyframes span{from{transform:scaleX(0)}}
.draw{stroke-dasharray:1;animation:draw 2.2s cubic-bezier(.4,0,.2,1) both}
@keyframes draw{from{stroke-dashoffset:1}}
.lg{opacity:0;animation:lg .64s steps(1) infinite}
.lg0{opacity:1}
@keyframes lg{0%{opacity:1}25%,100%{opacity:0}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;

// The card itself: rounded background, story bars, then the body.
function card({ height, palette, step, title, body }) {
  const P = PALETTES[palette];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>${fonts()}${STYLE}</style>
<rect width="${W}" height="${height}" rx="28" fill="${P.bg}"/>
${storyBars(P, step)}
${body}
</svg>
`;
}

// Four segments along the top, as in a run of stories: done, playing, to come.
function storyBars(P, step) {
  const gap = 8, x0 = 32, w = (W - x0 * 2 - gap * 3) / 4;
  const track = mix(P.ink, P.bg, 0.72);
  return [0, 1, 2, 3]
    .map((i) => {
      const x = r1(x0 + i * (w + gap));
      const base = `<rect x="${x}" y="22" width="${r1(w)}" height="4" rx="2" fill="${i < step - 1 ? P.ink : track}"/>`;
      return i === step - 1 ? base + `<rect x="${x}" y="22" width="${r1(w)}" height="4" rx="2" fill="${P.ink}" class="fill"/>` : base;
    })
    .join('');
}

// ---- the pixel hiker (from PixelTrail.jsx on abhinandanthour.com) ----
const BODY = ['..bbb..', '.bbbbb.', '..sss..', '..sss..', '.pbbb..', '.pbbbb.', '.pbbb..', '..bbb..', '..bbb..'];
const LEG_FRAMES = [
  ['..b.b..', '..b.b..', '..b.b..'],
  ['..bbb..', '.b...b.', '.b...b.'],
  ['..b.b..', '..b.b..', '..b.b..'],
  ['..bbb..', '.b...b.', '..b..b.'],
];

function pixels(rows, x0, y0, s, colours) {
  let out = '';
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) {
      const k = row[x];
      if (k !== '.') out += `<rect x="${x0 + x * s}" y="${y0 + y * s}" width="${s}" height="${s}" fill="${colours[k]}"/>`;
    }
  });
  return out;
}

// x, y: top-left. walking: the legs step through their four frames.
function hiker(x, y, s, P, walking = true) {
  const colours = { b: P.ink, s: mix(P.ink, P.bg, 0.45), p: P.accent };
  let out = `<g shape-rendering="crispEdges">${pixels(BODY, x, y, s, colours)}`;
  const legY = y + BODY.length * s;
  if (!walking) return out + pixels(LEG_FRAMES[0], x, legY, s, colours) + '</g>';
  LEG_FRAMES.forEach((frame, i) => {
    out += `<g class="lg lg${i}" style="animation-delay:${r1(i * 0.16)}s">${pixels(frame, x, legY, s, colours)}</g>`;
  });
  return out + '</g>';
}

// ---- topographic contours, like the site's section dividers ----
function seeded(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296;
}

function smoothClosed(pts) {
  const n = pts.length;
  let d = `M${r1(pts[0][0])},${r1(pts[0][1])}`;
  for (let i = 0; i < n; i += 1) {
    const [p0, p1, p2, p3] = [pts[(i - 1 + n) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${r1(c1[0])},${r1(c1[1])} ${r1(c2[0])},${r1(c2[1])} ${r1(p2[0])},${r1(p2[1])}`;
  }
  return d + 'Z';
}

function contours(cx, cy, { rings = 7, r0 = 26, gap = 30, squash = 0.72, seed = 'trail', stroke, width = 2, summit } = {}) {
  const rnd = seeded(seed);
  const waves = Array.from({ length: 3 }, () => [rnd() * Math.PI * 2, 0.05 + rnd() * 0.07]);
  let out = '';
  for (let k = rings - 1; k >= 0; k -= 1) {
    const r = r0 + k * gap;
    const pts = [];
    for (let i = 0; i < 28; i += 1) {
      const t = (i / 28) * Math.PI * 2;
      const wob = 1 + waves.reduce((s, [ph, amp], j) => s + amp * Math.sin((j + 2) * t + ph + k * 0.35), 0);
      pts.push([cx + Math.cos(t) * r * wob, cy + Math.sin(t) * r * wob * squash]);
    }
    const fill = k === 0 && summit ? summit : 'none';
    out += `<path d="${smoothClosed(pts)}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" class="fade" style="animation-delay:${r1(0.1 + (rings - k) * 0.07)}s"/>`;
  }
  return out;
}

// ---- 1. hero ----
export function heroCard(s, profile) {
  const P = PALETTES.cobalt;
  const H = 440;
  const muted = mix(P.ink, P.bg, 0.3);
  const yearSize = 176;
  const tagline = wrap(profile.tagline, 19, 430);
  const body = `
<clipPath id="hc"><rect width="${W}" height="${H}" rx="28"/></clipPath>
<g clip-path="url(#hc)">
  ${contours(700, 262, { rings: 8, r0: 34, gap: 34, seed: profile.login, stroke: mix(P.accent, P.bg, 0.45), width: 2, summit: mix(P.accent, P.bg, 0.7) })}
  ${hiker(700 - 3.5 * 8, 262 - 12 * 8 + 4, 8, P)}
</g>
${text(48, 92, `@${profile.login} · ${s.year} on GitHub`, { size: 17, weight: 600, fill: muted })}
${text(40, 264, String(s.year), { size: yearSize, d: true, fill: P.ink, delay: 0.1 })}
${text(48, 318, `${profile.name}'s year in code`, { size: 36, weight: 800, fill: P.ink, delay: 0.25 })}
${tagline.map((line, i) => text(48, 358 + i * 27, line, { size: 19, fill: muted, delay: 0.35 + i * 0.05 })).join('\n')}`;
  return card({ height: H, palette: 'cobalt', step: 1, title: `${profile.name}'s ${s.year} on GitHub. ${profile.tagline}`, body });
}

// ---- 2. the numbers ----
export function numbersCard(s, profile) {
  const P = PALETTES.matcha;
  const H = 580;
  const muted = mix(P.ink, P.bg, 0.3);
  const total = num(s.total);
  const big = fit(total, 170, 400, anton);

  // Month bars on the right, the busiest one in full colour.
  const cx0 = 470, cw = 362, base = 262, ch = 150;
  const bw = (cw - 11 * 8) / 12;
  const peak = Math.max(1, ...s.months);
  const months = s.months
    .map((n, i) => {
      const h = n ? Math.max(4, (n / peak) * ch) : 2;
      const x = cx0 + i * (bw + 8);
      const fill = i === s.busiestMonth ? P.accent : mix(P.accent, P.bg, 0.55);
      return (
        `<rect x="${r1(x)}" y="${r1(base - h)}" width="${r1(bw)}" height="${r1(h)}" rx="4" fill="${fill}" class="grow" style="animation-delay:${r1(0.3 + i * 0.05)}s"/>` +
        text(x + bw / 2, base + 24, MONTHS[i][0], { size: 13, weight: 600, fill: i === s.busiestMonth ? P.ink : muted, anchor: 'middle', delay: 0.3 + i * 0.05 })
      );
    })
    .join('');

  const tiles = [
    { label: 'Longest streak', value: num(s.longestStreak.days), note: s.longestStreak.days === 1 ? 'day with commits' : 'days in a row' },
    { label: 'Busiest month', value: s.busiestMonth == null ? '—' : MONTHS[s.busiestMonth], note: s.busiestMonth == null ? 'no activity yet' : plural(s.months[s.busiestMonth], 'contribution') },
    { label: 'Go-to day', value: s.favouriteDay == null ? '—' : WEEKDAYS[s.favouriteDay] + 's', note: 'busiest day of the week' },
  ];
  const tx0 = 48, tw = (W - 96 - 32) / 3, ty = 352, th = 168;
  const tileSvg = tiles
    .map((t, i) => {
      const x = tx0 + i * (tw + 16);
      const delay = 0.6 + i * 0.12;
      const vs = fit(t.value.toUpperCase(), 66, tw - 48, anton);
      return (
        `<rect x="${r1(x)}" y="${ty}" width="${r1(tw)}" height="${th}" rx="20" fill="${mix(P.bg, P.ink, 0.1)}" class="fade" style="animation-delay:${delay}s"/>` +
        text(x + 24, ty + 40, t.label, { size: 16, weight: 600, fill: muted, delay }) +
        text(x + 22, ty + 112, t.value.toUpperCase(), { size: vs, d: true, fill: P.accent, delay: delay + 0.08 }) +
        text(x + 24, ty + 144, t.note, { size: 15, fill: P.ink, delay: delay + 0.12 })
      );
    })
    .join('');

  const range = `1 Jan to ${new Date(s.to + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })} ${s.year}`;
  const sub = [plural(s.activeDays, 'active day'), plural(s.commits, 'commit'), plural(s.pullRequests, 'pull request')].join(' · ');
  const body = `
${text(48, 92, `Contributions in ${s.year}`, { size: 18, weight: 600, fill: muted })}
${text(40, 262, total, { size: big, d: true, fill: P.accent, delay: 0.1 })}
${text(48, 312, sub, { size: 18, fill: P.ink, delay: 0.25 })}
${months}
${tileSvg}
${text(48, H - 30, `github.com/${profile.login}`, { size: 14, weight: 600, fill: muted, delay: 1 })}
${text(W - 48, H - 30, range, { size: 14, weight: 600, fill: muted, anchor: 'end', delay: 1 })}`;
  const title = `${profile.name}'s ${s.year} in numbers: ${total} contributions, a longest streak of ${plural(s.longestStreak.days, 'day')}${s.busiestMonth == null ? '' : `, busiest in ${MONTHS[s.busiestMonth]}`}.`;
  return card({ height: H, palette: 'matcha', step: 2, title, body });
}

// ---- 3. repos and languages ----
export function reposCard(s, profile) {
  const P = PALETTES.bougainvillea;
  const muted = mix(P.ink, P.bg, 0.32);
  let bottom = 170; // lowest baseline drawn so far; the card's height follows it

  let left = text(48, 92, 'Most commits went to', { size: 18, weight: 600, fill: muted });
  if (!s.topRepos.length) {
    left += text(48, 170, s.privateCommits || s.privateContributions ? 'Private work, mostly' : 'A quiet year so far', { size: 30, weight: 800, fill: P.ink, delay: 0.2 });
  }
  s.topRepos.forEach((r, i) => {
    const y = 160 + i * 88;
    const delay = 0.15 + i * 0.12;
    left +=
      text(48, y + 10, String(i + 1), { size: 60, d: true, fill: P.accent, delay }) +
      text(104, y - 8, clip(r.name, 28, 350, 800), { size: 28, weight: 800, fill: P.ink, delay: delay + 0.05 }) +
      text(104, y + 20, [plural(r.commits, 'commit'), r.language].filter(Boolean).join(' · '), { size: 16, weight: 500, fill: muted, delay: delay + 0.1 });
    bottom = Math.max(bottom, y + 20);
  });
  // With a token that can see private repos they arrive as commits; without one,
  // GitHub only gives a count of private contributions (if the profile shares it).
  const privateLine = s.privateCommits
    ? `+ ${plural(s.privateCommits, 'commit')} to private repos`
    : s.privateContributions
      ? `+ ${plural(s.privateContributions, 'contribution')} in private repos`
      : null;
  if (privateLine) {
    const y = 160 + (Math.max(1, s.topRepos.length) - 1) * 88 + 64;
    left += text(48, y, privateLine, { size: 16, weight: 600, fill: P.accent, delay: 0.6 });
    bottom = Math.max(bottom, y);
  }

  // Languages: one stacked bar and a legend.
  const shades = [P.accent, P.ink, mix(P.accent, P.bg, 0.5), mix(P.ink, P.bg, 0.5), mix(P.ink, P.bg, 0.78)];
  const lx = 480, lw = W - 48 - lx;
  let right = text(lx, 92, 'Languages, by commits', { size: 18, weight: 600, fill: muted });
  if (s.languages.length) {
    let x = lx;
    right += `<clipPath id="lb"><rect x="${lx}" y="120" width="${lw}" height="28" rx="14"/></clipPath><g clip-path="url(#lb)">`;
    s.languages.forEach((l, i) => {
      const w = l.share * lw;
      right += `<rect x="${r1(x)}" y="120" width="${r1(w + 0.5)}" height="28" fill="${shades[i]}" class="span" style="animation-delay:${r1(0.2 + i * 0.1)}s"/>`;
      x += w;
    });
    right += '</g>';
    s.languages.forEach((l, i) => {
      const y = 200 + i * 42;
      const delay = 0.35 + i * 0.08;
      right +=
        `<circle cx="${lx + 8}" cy="${y - 7}" r="8" fill="${shades[i]}" class="fade" style="animation-delay:${delay}s"/>` +
        text(lx + 28, y, clip(l.name, 20, 220, 700), { size: 20, weight: 700, fill: P.ink, delay }) +
        text(W - 48, y + 2, `${Math.round(l.share * 100)}%`, { size: 28, d: true, fill: P.accent, anchor: 'end', delay });
      bottom = Math.max(bottom, y + 2);
    });
  } else {
    right += text(lx, 150, 'Nothing to show yet', { size: 22, weight: 700, fill: P.ink, delay: 0.2 });
  }

  // Bottom strip of small numbers.
  const facts = [
    [num(s.stars), s.stars === 1 ? 'star earned' : 'stars earned'],
    [num(s.publicRepos), s.publicRepos === 1 ? 'public repo' : 'public repos'],
    [num(s.newRepos), `new ${s.newRepos === 1 ? 'repo' : 'repos'} in ${s.year}`],
  ];
  const fy = bottom + 108;
  const H = fy + 52;
  const strip =
    `<line x1="48" x2="${W - 48}" y1="${fy - 48}" y2="${fy - 48}" stroke="${mix(P.ink, P.bg, 0.8)}" stroke-width="2" class="fade" style="animation-delay:.7s"/>` +
    facts
      .map(([v, label], i) => {
        const x = 48 + i * 262;
        return text(x, fy, v, { size: 36, d: true, fill: P.ink, delay: 0.8 + i * 0.08 }) + text(x + anton(v, 36) + 12, fy - 3, label, { size: 16, weight: 600, fill: muted, delay: 0.85 + i * 0.08 });
      })
      .join('');

  const top = s.topRepos.map((r) => r.name).join(', ');
  const title = `${profile.name}'s ${s.year} repos and languages.${top ? ` Most commits: ${top}.` : ''}${s.languages.length ? ` Top language: ${s.languages[0].name}.` : ''}`;
  return card({ height: H, palette: 'bougainvillea', step: 3, title, body: left + right + strip });
}

// ---- 4. the route so far ----
export function journeyCard(s, profile) {
  const P = PALETTES.ember;
  const H = 560;
  const muted = mix(P.ink, P.bg, 0.4);
  const stops = profile.journey;
  const n = stops.length;
  const colW = (W - 96 - (n - 1) * 16) / n;
  const colX = (i) => 48 + i * (colW + 16);
  const ground = 320;

  // An elevation profile that climbs through each stop, the last one the summit.
  const pts = stops.map((_, i) => [colX(i) + 22, ground - 34 - (i / Math.max(1, n - 1)) * 128]);
  const line = [[24, ground - 14], ...pts, [W - 24, pts[n - 1][1] + 26]];
  let d = `M${line[0][0]},${line[0][1]}`;
  for (let i = 1; i < line.length; i += 1) {
    const [a, b] = [line[i - 1], line[i]];
    const mx = (a[0] + b[0]) / 2;
    d += `C${r1(mx)},${r1(a[1])} ${r1(mx)},${r1(b[1])} ${r1(b[0])},${r1(b[1])}`;
  }
  const area = `${d}L${W - 24},${ground}L24,${ground}Z`;
  const [sx, sy] = pts[n - 1];

  let body = `
${text(48, 92, 'All time', { size: 18, weight: 600, fill: muted })}
${text(46, 162, 'THE ROUTE SO FAR', { size: 60, d: true, fill: P.ink, delay: 0.1 })}
<path d="${area}" fill="${mix(P.accent, P.bg, 0.88)}" class="fade" style="animation-delay:.2s"/>
<path d="${d}" fill="none" stroke="${P.accent}" stroke-width="4" stroke-linecap="round" pathLength="1" class="draw" style="animation-delay:.2s"/>
<line x1="24" x2="${W - 24}" y1="${ground}" y2="${ground}" stroke="${mix(P.ink, P.bg, 0.82)}" stroke-width="2"/>`;

  stops.forEach((stop, i) => {
    const [x, y] = pts[i];
    const delay = 0.5 + i * 0.25;
    const now = Boolean(stop.now);
    body +=
      `<line x1="${r1(x)}" x2="${r1(x)}" y1="${r1(y + 10)}" y2="${ground + 22}" stroke="${mix(P.ink, P.bg, 0.6)}" stroke-width="2" stroke-dasharray="2 5" class="fade" style="animation-delay:${delay}s"/>` +
      `<circle cx="${r1(x)}" cy="${r1(y)}" r="${now ? 9 : 7}" fill="${now ? P.accent : P.bg}" stroke="${P.accent}" stroke-width="4" class="fade" style="animation-delay:${delay}s"/>`;
    const cx = colX(i);
    let ty = ground + 56;
    body += text(cx, ty, stop.when, { size: 14, weight: 700, fill: P.accent, delay });
    if (now) {
      const pw = 52, px = cx + inter(stop.when, 14, 700) + 12;
      body += `<rect x="${r1(px)}" y="${ty - 15}" width="${pw}" height="22" rx="11" fill="${P.accent}" class="fade" style="animation-delay:${delay}s"/>` + text(px + pw / 2, ty + 1, 'Now', { size: 12, weight: 700, fill: P.onAccent, anchor: 'middle', delay });
    }
    for (const lineText of wrap(stop.place, 21, colW - 8, 800)) {
      ty += 30;
      body += text(cx, ty, lineText, { size: 21, weight: 800, fill: P.ink, delay: delay + 0.05 });
    }
    ty += 6;
    for (const lineText of wrap(stop.what, 15, colW - 8, 400)) {
      ty += 22;
      body += text(cx, ty, lineText, { size: 15, fill: muted, delay: delay + 0.1 });
    }
  });

  // The hiker stands at the summit.
  const hs = 5;
  body += hiker(r1(sx - 3.5 * hs), r1(sy - 12 * hs - 9), hs, P);

  const title = `${profile.name}'s route so far: ${stops.map((x) => `${x.place}, ${x.what} (${x.when})`).join('; ')}.`;
  return card({ height: H, palette: 'ember', step: 4, title, body });
}
