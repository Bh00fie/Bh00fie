// Draws the profile cards as self-contained SVG. The fonts are embedded because GitHub
// shows README images through a proxy that blocks outside requests. Palettes come from
// the abhinandanthour.com redesign, type is Anton and Inter, and the pixel art follows
// the hiker in the site's footer.
//
//   journeyCard  "The route so far"   (ember)
//   stackCard    "What I work with"   (bougainvillea)
//   likesCard    "Things I like"      (cobalt)
import { readFileSync } from 'node:fs';

const W = 880;

export const PALETTES = {
  ember: { bg: '#faf7f2', ink: '#16181a', accent: '#c2410c', onAccent: '#ffffff' },
  bougainvillea: { bg: '#efebe3', ink: '#2f3a14', accent: '#bf1063', onAccent: '#ffffff' },
  cobalt: { bg: '#f3d78f', ink: '#3a1e10', accent: '#1f46d6', onAccent: '#ffffff' },
};

// ---- small helpers ----
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const r1 = (n) => Math.round(n * 10) / 10;

// Blend two hex colours: t = 0 gives a, t = 1 gives b.
export function mix(a, b, t) {
  const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

// Rough text widths, for wrapping and laying out chips (SVG text doesn't wrap by itself).
const inter = (text, size, weight = 400) => text.length * size * (weight >= 700 ? 0.58 : weight >= 600 ? 0.56 : 0.54);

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
function text(x, y, value, { size = 16, weight = 400, fill, anchor = 'start', d = false, delay = 0, after = '' } = {}) {
  const font = d ? ' class="d f"' : ' class="f"';
  const a = anchor === 'start' ? '' : ` text-anchor="${anchor}"`;
  const w = d ? '' : ` font-weight="${weight}"`;
  return `<text x="${r1(x)}" y="${r1(y)}" font-size="${size}"${w}${a} fill="${fill}"${font} style="animation-delay:${delay}s">${esc(value)}${after}</text>`;
}

// ---- fonts and styles ----
let fontCss;
function fonts() {
  if (fontCss) return fontCss;
  const b64 = (f) => readFileSync(new URL(`./fonts/${f}`, import.meta.url)).toString('base64');
  fontCss =
    `@font-face{font-family:WA;src:url(data:font/woff2;base64,${b64('anton.woff2')}) format('woff2')}` +
    `@font-face{font-family:WI;font-weight:100 900;src:url(data:font/woff2;base64,${b64('inter.woff2')}) format('woff2')}`;
  return fontCss;
}

// fr2..fr8: frame-by-frame loops (see frames() below).
const FRAME_KEYS = [2, 3, 4, 5, 6, 7, 8].map((n) => `@keyframes fr${n}{0%{opacity:1}${r1(100 / n)}%,100%{opacity:0}}`).join('');

const STYLE = `
text{font-family:WI,Inter,system-ui,-apple-system,'Segoe UI',sans-serif}
.d{font-family:WA,Anton,Impact,'Arial Narrow',sans-serif}
.f{animation:up .7s cubic-bezier(.2,.7,.2,1) both}
@keyframes up{from{opacity:0;transform:translateY(14px)}}
.fade{animation:fade .9s ease both}
@keyframes fade{from{opacity:0}}
.pop{transform-box:fill-box;transform-origin:50% 50%;animation:pop .5s cubic-bezier(.2,.7,.2,1.2) both}
@keyframes pop{from{opacity:0;transform:translateY(10px) scale(.9)}}
.draw{stroke-dasharray:1;animation:draw 2.2s cubic-bezier(.4,0,.2,1) both}
@keyframes draw{from{stroke-dashoffset:1}}
.blink{animation:blink 1.1s steps(1) infinite}
@keyframes blink{50%{fill-opacity:0}}
${FRAME_KEYS}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;

function svg({ height, P, title, body }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>${fonts()}${STYLE}</style>
<rect width="${W}" height="${height}" rx="28" fill="${P.bg}"/>
${body}
</svg>
`;
}

// The small label and big title every card opens with.
function heading(P, label, title, after = '') {
  return text(48, 68, label, { size: 18, weight: 600, fill: mix(P.ink, P.bg, 0.4) }) + text(46, 138, title, { size: 60, d: true, fill: P.ink, delay: 0.1, after });
}

// ---- pixel art ----
// rows: strings where each character is a colour key and '.' is empty.
function pixels(rows, x0, y0, s, colours) {
  let out = '';
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) {
      const k = row[x];
      if (k !== '.') out += `<rect x="${r1(x0 + x * s)}" y="${r1(y0 + y * s)}" width="${s}" height="${s}" fill="${colours[k]}"/>`;
    }
  });
  return out;
}

const mirror = (rows) => rows.map((r) => [...r].reverse().join(''));

// A frame-by-frame loop: each picture shows for period / n seconds in turn. Only the
// first is visible without animation, so it is also the reduced-motion picture.
function frames(list, period) {
  const n = list.length;
  return list
    .map((pic, i) => `<g style="opacity:${i ? 0 : 1};animation:fr${n} ${period}s steps(1) ${r1((i * period * 100) / n) / 100}s infinite">${pic}</g>`)
    .join('');
}

// The hiker from PixelTrail.jsx on abhinandanthour.com.
const BODY = ['..bbb..', '.bbbbb.', '..sss..', '..sss..', '.pbbb..', '.pbbbb.', '.pbbb..', '..bbb..', '..bbb..'];
const LEG_FRAMES = [
  ['..b.b..', '..b.b..', '..b.b..'],
  ['..bbb..', '.b...b.', '.b...b.'],
  ['..b.b..', '..b.b..', '..b.b..'],
  ['..bbb..', '.b...b.', '..b..b.'],
];

function hiker(x, y, s, P) {
  const colours = { b: P.ink, s: mix(P.ink, P.bg, 0.45), p: P.accent };
  const legY = y + BODY.length * s;
  return `<g shape-rendering="crispEdges">${pixels(BODY, x, y, s, colours)}${frames(LEG_FRAMES.map((f) => pixels(f, x, legY, s, colours)), 0.64)}</g>`;
}

// ---- 1. the route so far ----
// profile.journey: [{ when, place, what, now? }], oldest stop first.
export function journeyCard(profile) {
  const P = PALETTES.ember;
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
${heading(P, 'All time', 'THE ROUTE SO FAR')}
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
  return svg({ height: H, P, title, body });
}

// ---- 2. what I work with ----
// profile.stack: [{ group, items: [...], brief? }]. A brief group is drawn lighter.
export function stackCard(profile) {
  const P = PALETTES.bougainvillea;
  const muted = mix(P.ink, P.bg, 0.4);
  const cx0 = 268, cxMax = W - 48;
  const chipH = 34, gap = 8, size = 15;
  let body = heading(P, profile.stackLabel || 'The toolkit', 'WHAT I WORK WITH', `<tspan class="blink" fill="${P.accent}">_</tspan>`);

  let top = 168;
  profile.stack.forEach((row, r) => {
    const brief = Boolean(row.brief);
    // Lay the chips out left to right, wrapping when a line is full.
    const chips = [];
    let x = cx0, line = 0;
    for (const item of row.items) {
      const w = inter(item, size, 600) + 26;
      if (x > cx0 && x + w > cxMax) {
        x = cx0;
        line += 1;
      }
      chips.push({ item, x, w, line });
      x += w + gap;
    }
    const lines = line + 1;
    const rowH = 16 + lines * chipH + line * gap + 16;
    const chipY = (l) => top + 16 + l * (chipH + gap);
    const delay = 0.25 + r * 0.1;

    body += text(48, chipY(0) + 25, row.group.toUpperCase(), { size: 22, d: true, fill: brief ? muted : P.ink, delay });
    chips.forEach((c, i) => {
      const y = chipY(c.line);
      const shape = brief
        ? `<rect x="${r1(c.x + 0.75)}" y="${r1(y + 0.75)}" width="${r1(c.w - 1.5)}" height="${chipH - 1.5}" rx="${chipH / 2}" fill="none" stroke="${mix(P.ink, P.bg, 0.45)}" stroke-width="1.5" stroke-dasharray="4 4"/>`
        : `<rect x="${r1(c.x)}" y="${y}" width="${r1(c.w)}" height="${chipH}" rx="${chipH / 2}" fill="${mix(P.accent, P.bg, 0.86)}"/>`;
      const label = `<text x="${r1(c.x + c.w / 2)}" y="${y + 22}" font-size="${size}" font-weight="600" text-anchor="middle" fill="${brief ? muted : P.ink}">${esc(c.item)}</text>`;
      body += `<g class="pop" style="animation-delay:${r1(delay + 0.1 + i * 0.05)}s">${shape}${label}</g>`;
    });
    top += rowH;
    if (r < profile.stack.length - 1) {
      body += `<line x1="48" x2="${W - 48}" y1="${top}" y2="${top}" stroke="${mix(P.ink, P.bg, 0.84)}" stroke-width="1.5" class="fade" style="animation-delay:${delay}s"/>`;
    }
  });

  const H = top + 36;
  const title = `What ${profile.name} works with. ${profile.stack.map((r) => `${r.group}: ${r.items.join(', ')}`).join('. ')}.`;
  return svg({ height: H, P, title, body });
}

// ---- 3. things I like ----
// Each scene is drawn on a grid of s-pixel cells inside its tile (41 x 36 cells).
const SCENES = {
  // A climber working up a wall of holds towards a flag.
  climbing(P, ox, oy, s) {
    const hold = [P.accent, mix(P.accent, P.bg, 0.45), mix(P.ink, P.bg, 0.35)];
    const holds = [
      [6, 30, 0], [14, 33, 1], [30, 31, 2], [9, 22, 2], [33, 24, 0], [27, 17, 1],
      [8, 13, 0], [15, 6, 1], [34, 9, 2], [6, 4, 2], [29, 3, 0], [22, 27, 0],
    ];
    let out = '';
    for (const [x, y, k] of holds) out += pixels(['.cc', 'ccc', 'cc.'], ox + x * s, oy + y * s, s, { c: hold[k] });
    // The flag at the top of the route, and the anchor the rope runs from.
    out += pixels(['bppp', 'bppp', 'bpp.', 'b...', 'b...', 'oo..'], ox + 21 * s, oy, s, { b: P.ink, p: P.accent, o: P.ink });
    const colours = { b: P.ink, s: mix(P.ink, P.bg, 0.45), p: P.accent };
    const rope = mix(P.accent, P.bg, 0.35);
    // The site's hiker, one hand reaching for the next hold and one foot stepping up.
    const reach = [
      's........',
      'b..bbb...',
      'b.bbbbb..',
      '.b.sss...',
      '..bsss...',
      '..pbbb...',
      '..pbbbbb.',
      '..pbbb.b.',
      '...bbb.s.',
      '...bbb...',
      '...b.bb..',
      '...b...b.',
      '..bb.....',
    ];
    const other = mirror(reach);
    const ys = [21, 17, 13, 9];
    return out + frames(ys.map((y, i) =>
      `<rect x="${ox + 21 * s}" y="${oy + 6 * s}" width="${s}" height="${(y + 9 - 6) * s}" fill="${rope}"/>` +
      pixels(i % 2 ? other : reach, ox + 17 * s, oy + y * s, s, colours)), 2.4);
  },

  // A bar chart that builds up, with a coin spinning over the tallest bar.
  finance(P, ox, oy, s) {
    const base = 32;
    const heights = [5, 9, 7, 12, 17];
    const bar = (i, h) => `<rect x="${ox + (6 + i * 6) * s}" y="${oy + (base - h) * s}" width="${4 * s}" height="${h * s}" fill="${i === heights.length - 1 ? P.accent : mix(P.ink, P.bg, 0.5)}"/>`;
    const chart = (n) => heights.slice(0, n).map((h, i) => bar(i, h)).join('');
    let out = `<rect x="${ox + 3 * s}" y="${oy + base * s}" width="${35 * s}" height="${s}" fill="${P.ink}"/>`;
    // The full chart holds for a while, then it builds again bar by bar.
    out += frames([5, 5, 5, 1, 2, 3, 4].map(chart), 4.2);
    const c = { o: P.ink, y: P.accent, w: mix(P.accent, '#ffffff', 0.65) };
    const coin = [
      ['..oooo..', '.oyyyyo.', 'oywyyyyo', 'oywyyyyo', 'oyyyyyyo', 'oyyyyyyo', '.oyyyyo.', '..oooo..'],
      ['..ooo...', '.oyyyo..', '.owyyo..', '.owyyo..', '.oyyyo..', '.oyyyo..', '.oyyyo..', '..ooo...'],
      ['...oo...', '..oyyo..', '..owyo..', '..oyyo..', '..oyyo..', '..oyyo..', '..oyyo..', '...oo...'],
      ['...o....', '...o....', '...o....', '...o....', '...o....', '...o....', '...o....', '...o....'],
    ];
    const spin = [0, 1, 2, 3, 2, 1].map((k) => pixels(coin[k], ox + 29 * s, oy + 4 * s, s, c));
    return out + frames(spin, 1.2);
  },

  // A die rolling, and a meeple hopping along the board.
  boardgames(P, ox, oy, s) {
    const die = (pips) => {
      const rows = ['.ooooooooo.', ...Array(9).fill('offfffffffo'), '.ooooooooo.'].map((r) => [...r]);
      for (const [x, y] of pips) rows[y][x] = 'o';
      return rows.map((r) => r.join(''));
    };
    const P1 = [[5, 5]], P2 = [[3, 3], [7, 7]], P3 = [[3, 3], [5, 5], [7, 7]];
    const P4 = [[3, 3], [7, 3], [3, 7], [7, 7]], P5 = [...P4, [5, 5]], P6 = [...P4, [3, 5], [7, 5]];
    const dc = { o: P.ink, f: mix(P.bg, '#ffffff', 0.75) };
    const faces = [P5, P2, P6, P3, P1, P4].map((p) => pixels(die(p), ox + 26 * s, oy + 3 * s, s, dc));
    let out = frames(faces, 2.4);

    // The board: five squares in a row.
    const sq = [mix(P.ink, P.bg, 0.72), mix(P.ink, P.bg, 0.55)];
    for (let i = 0; i < 5; i += 1) out += `<rect x="${ox + (3 + i * 7) * s}" y="${oy + 29 * s}" width="${7 * s}" height="${5 * s}" fill="${sq[i % 2]}"/>`;
    const meeple = ['..mmm..', '..mmm..', 'mmmmmmm', '.mmmmm.', '..mmm..', '.mm.mm.', 'mm...mm'];
    const at = (x, lift) => pixels(meeple, ox + x * s, oy + (22 - lift) * s, s, { m: P.accent });
    const hops = [];
    for (let i = 0; i < 4; i += 1) hops.push(at(3 + i * 7, 0), at(6.5 + i * 7, 3));
    return out + frames(hops, 2.4);
  },
};

export const SCENE_NAMES = Object.keys(SCENES);

// profile.likes: [{ scene, label }], scene one of SCENE_NAMES.
export function likesCard(profile) {
  const P = PALETTES.cobalt;
  const likes = profile.likes;
  const n = likes.length;
  const tw = (W - 96 - (n - 1) * 16) / n, th = 228, ty = 168, s = 6;
  let body = heading(P, profile.likesLabel || 'Away from the keyboard', 'THINGS I LIKE');
  likes.forEach((like, i) => {
    const draw = SCENES[like.scene];
    if (!draw) throw new Error(`No scene called "${like.scene}" (have: ${SCENE_NAMES.join(', ')})`);
    const tx = 48 + i * (tw + 16);
    const delay = 0.3 + i * 0.15;
    // Centre the scene's 41 x 36 cells in the tile.
    const ox = Math.round(tx + (tw - 41 * s) / 2), oy = ty + Math.round((th - 36 * s) / 2);
    body +=
      `<g class="fade" style="animation-delay:${delay}s">` +
      `<rect x="${r1(tx)}" y="${ty}" width="${r1(tw)}" height="${th}" rx="20" fill="${mix(P.bg, P.ink, 0.08)}"/>` +
      `<g shape-rendering="crispEdges">${draw(P, ox, oy, s)}</g></g>` +
      text(tx + 4, ty + th + 40, like.label, { size: 22, weight: 800, fill: P.ink, delay: delay + 0.1 });
  });
  const H = ty + th + 76;
  const title = `Things ${profile.name} likes: ${likes.map((l) => l.label).join(', ')}.`;
  return svg({ height: H, P, title, body });
}
