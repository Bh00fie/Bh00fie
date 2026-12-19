// Draws the career card ("The route so far") as a self-contained SVG. The fonts are
// embedded because GitHub shows README images through a proxy that blocks outside
// requests. Ember palette from the abhinandanthour.com redesign, Anton and Inter,
// and the pixel hiker from the site's footer.
import { readFileSync } from 'node:fs';

const W = 880;
const P = { bg: '#faf7f2', ink: '#16181a', accent: '#c2410c', onAccent: '#ffffff' };

// ---- small helpers ----
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const r1 = (n) => Math.round(n * 10) / 10;

// Blend two hex colours: t = 0 gives a, t = 1 gives b.
export function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

// Rough text width, for wrapping (SVG text doesn't wrap by itself).
const inter = (text, size, weight = 400) => text.length * size * (weight >= 700 ? 0.58 : 0.54);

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

// <text> with an entrance animation. delay in seconds; d = the display face.
function text(x, y, value, { size = 16, weight = 400, fill, anchor = 'start', d = false, delay = 0 } = {}) {
  const font = d ? ' class="d f"' : ' class="f"';
  const a = anchor === 'start' ? '' : ` text-anchor="${anchor}"`;
  const w = d ? '' : ` font-weight="${weight}"`;
  return `<text x="${r1(x)}" y="${r1(y)}" font-size="${size}"${w}${a} fill="${fill}"${font} style="animation-delay:${delay}s">${esc(value)}</text>`;
}

// ---- fonts and styles ----
function fonts() {
  const b64 = (f) => readFileSync(new URL(`./fonts/${f}`, import.meta.url)).toString('base64');
  return (
    `@font-face{font-family:WA;src:url(data:font/woff2;base64,${b64('anton.woff2')}) format('woff2')}` +
    `@font-face{font-family:WI;font-weight:100 900;src:url(data:font/woff2;base64,${b64('inter.woff2')}) format('woff2')}`
  );
}

const STYLE = `
text{font-family:WI,Inter,system-ui,-apple-system,'Segoe UI',sans-serif}
.d{font-family:WA,Anton,Impact,'Arial Narrow',sans-serif}
.f{animation:up .7s cubic-bezier(.2,.7,.2,1) both}
@keyframes up{from{opacity:0;transform:translateY(14px)}}
.fade{animation:fade .9s ease both}
@keyframes fade{from{opacity:0}}
.draw{stroke-dasharray:1;animation:draw 2.2s cubic-bezier(.4,0,.2,1) both}
@keyframes draw{from{stroke-dashoffset:1}}
.lg{opacity:0;animation:lg .64s steps(1) infinite}
.lg0{opacity:1}
@keyframes lg{0%{opacity:1}25%,100%{opacity:0}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;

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

// x, y: top-left. The legs step through their four frames.
function hiker(x, y, s) {
  const colours = { b: P.ink, s: mix(P.ink, P.bg, 0.45), p: P.accent };
  let out = `<g shape-rendering="crispEdges">${pixels(BODY, x, y, s, colours)}`;
  const legY = y + BODY.length * s;
  LEG_FRAMES.forEach((frame, i) => {
    out += `<g class="lg lg${i}" style="animation-delay:${r1(i * 0.16)}s">${pixels(frame, x, legY, s, colours)}</g>`;
  });
  return out + '</g>';
}

// ---- the card ----
// profile: { name, journey: [{ when, place, what, now? }] }, oldest stop first.
export function journeyCard(profile) {
  const H = 536;
  const muted = mix(P.ink, P.bg, 0.4);
  const stops = profile.journey;
  const n = stops.length;
  const colW = (W - 96 - (n - 1) * 16) / n;
  const colX = (i) => 48 + i * (colW + 16);
  const ground = 296;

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
${text(48, 68, 'All time', { size: 18, weight: 600, fill: muted })}
${text(46, 138, 'THE ROUTE SO FAR', { size: 60, d: true, fill: P.ink, delay: 0.1 })}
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
  body += hiker(r1(sx - 3.5 * hs), r1(sy - 12 * hs - 9), hs);

  const title = `${profile.name}'s route so far: ${stops.map((x) => `${x.place}, ${x.what} (${x.when})`).join('; ')}.`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>${fonts()}${STYLE}</style>
<rect width="${W}" height="${H}" rx="28" fill="${P.bg}"/>
${body}
</svg>
`;
}
