// Writes docs/banner.svg: the README banner, a city road network where each gps step
// is a pin on the route and /gps auto is an express shortcut from start to finish.
// Usage: node tools/gen-banner.js [out.svg]   then   node tools/render-diagram.js docs/banner.svg banner.png
const fs = require('fs');

const W = 1600;
const H = 420;
const BG = '#0b1020';

// Street centre lines: irregular spacing so the blocks read as a city, not a grid.
const XS = [600, 700, 830, 940, 1070, 1190, 1290, 1420, 1560];
const YS = [-10, 92, 205, 300, 430];
const STREET = 26;

function blocks() {
  const out = [];
  const parks = new Set(['2,1', '6,2', '4,0', '7,3']);
  const merged = new Set(['1,2', '5,0']); // a block that spans the next column
  for (let i = 0; i < XS.length - 1; i++) {
    for (let j = 0; j < YS.length - 1; j++) {
      if (merged.has(`${i - 1},${j}`)) continue;
      const x0 = XS[i] + STREET / 2;
      const x1 = (merged.has(`${i},${j}`) ? XS[i + 2] : XS[i + 1]) - STREET / 2;
      const y0 = YS[j] + STREET / 2;
      const y1 = YS[j + 1] - STREET / 2;
      const park = parks.has(`${i},${j}`);
      out.push(`<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" rx="10" fill="${park ? '#13302c' : '#141d36'}" stroke="${park ? '#1d4a40' : '#1f2b4d'}" stroke-width="1.5"/>`);
      if (!park) {
        // A few building footprints inside each block.
        const bw = (x1 - x0 - 24) / 2;
        const bh = (y1 - y0 - 24) / 2;
        if (bw > 14 && bh > 14) {
          const seed = (i * 7 + j * 13) % 4;
          for (let k = 0; k < 4; k++) {
            if (k === seed) continue;
            const bx = x0 + 8 + (k % 2) * (bw + 8);
            const by = y0 + 8 + Math.floor(k / 2) * (bh + 8);
            out.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="4" fill="#18223f"/>`);
          }
        }
      } else {
        out.push(`<circle cx="${(x0 + x1) / 2 - 14}" cy="${(y0 + y1) / 2 - 6}" r="11" fill="#1d4a40"/>`,
          `<circle cx="${(x0 + x1) / 2 + 12}" cy="${(y0 + y1) / 2 + 8}" r="14" fill="#1d4a40"/>`);
      }
    }
  }
  return out.join('\n    ');
}

// The route follows the streets; stops sit at different heights on purpose.
const ROUTE = [[XS[0], YS[3]], [XS[1], YS[3]], [XS[1], YS[1]], [XS[3], YS[1]], [XS[3], YS[2]], [XS[4], YS[2]], [XS[4], YS[1]], [XS[6], YS[1]], [XS[6], YS[3]], [XS[7], YS[3]], [XS[7], YS[2]], [XS[8] - 40, YS[2]]];
const routeD = 'M' + ROUTE.map((p) => p.join(',')).join(' L');

const STOPS = [
  { x: XS[0] + 50, y: YS[3], color: '#ff5a6e', glyph: 'dot', label: 'start' },
  { x: XS[1], y: YS[1] + 70, color: '#ff7a59', glyph: 'flame', label: 'grill' },
  { x: XS[3], y: YS[2], color: '#56c596', glyph: 'list', label: 'plan' },
  { x: XS[4] + 80, y: YS[1], color: '#6ea8ff', glyph: 'commit', label: 'ship' },
  { x: XS[6], y: YS[3] - 30, color: '#b07cff', glyph: 'check', label: 'finish' },
  { x: XS[7] + 50, y: YS[2], color: '#3fc1c9', glyph: 'tag', label: 'release', left: true },
];

function glyph(kind, cx, cy) {
  const w = 'fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"';
  switch (kind) {
    case 'dot': return `<circle cx="${cx}" cy="${cy}" r="8" fill="#ffffff"/>`;
    case 'flame': return `<path d="M${cx},${cy - 13} C${cx + 12},${cy - 2} ${cx + 11},${cy + 12} ${cx},${cy + 13} C${cx - 11},${cy + 12} ${cx - 11},${cy + 1} ${cx - 4},${cy - 4} C${cx - 3},${cy + 2} ${cx},${cy + 3} ${cx + 1},${cy + 1} C${cx + 2},${cy - 3} ${cx - 2},${cy - 8} ${cx},${cy - 13} Z" fill="#ffffff"/>`;
    case 'list': return `<path d="M${cx - 11},${cy - 8} H${cx + 11} M${cx - 11},${cy} H${cx + 11} M${cx - 11},${cy + 8} H${cx + 5}" ${w}/>`;
    case 'commit': return `<circle cx="${cx}" cy="${cy}" r="6.5" ${w}/><path d="M${cx - 14},${cy} H${cx - 7} M${cx + 7},${cy} H${cx + 14}" ${w}/>`;
    case 'check': return `<path d="M${cx - 10},${cy + 1} L${cx - 3},${cy + 8} L${cx + 11},${cy - 8}" ${w}/>`;
    case 'tag': return `<path d="M${cx - 11},${cy - 11} H${cx + 1} L${cx + 12},${cy} L${cx + 1},${cy + 11} H${cx - 11} Z" ${w}/><circle cx="${cx - 4}" cy="${cy - 4}" r="2.5" fill="#ffffff"/>`;
    default: return '';
  }
}

function pin({ x, y, color, glyph: g, label, left }) {
  const lw = label.length * 9.5 + 18;
  const lx = left ? x - 30 - lw : x + 30;
  const r = 24;
  const hy = y - 46;
  const body = `M${x},${y} C${x - 8},${y - 14} ${x - r},${hy + 16} ${x - r},${hy} A${r},${r} 0 1 1 ${x + r},${hy} C${x + r},${hy + 16} ${x + 8},${y - 14} ${x},${y} Z`;
  return `<g class="stop" id="stop-${label}">
      <ellipse cx="${x}" cy="${y + 2}" rx="14" ry="5" fill="#000000" opacity="0.45"/>
      <path d="${body}" fill="${color}" stroke="${BG}" stroke-width="4"/>
      ${glyph(g, x, hy)}
      <rect x="${lx}" y="${hy - 13}" width="${lw}" height="26" rx="13" fill="${BG}" opacity="0.85"/>
      <text x="${lx + 9}" y="${hy + 5}" class="label">${label}</text>
    </g>`;
}

// /gps auto: an express underpass from start to finish, below the route.
const s = STOPS[0];
const f = STOPS[4];
const autoD = `M${s.x + 18},${s.y + 6} Q${(s.x + f.x) / 2},${H + 110} ${f.x - 14},${f.y + 10}`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="banner-title banner-desc">
  <title id="banner-title">grill-plan-ship</title>
  <desc id="banner-desc">A city road network: the route runs through pins for start, grill, plan, ship, finish and release; a dashed express road labelled /gps auto jumps from start straight to finish.</desc>
  <defs>
    <style>
      .label { font: 700 15px "Inter", "Segoe UI", Arial, sans-serif; fill: #e8efff; letter-spacing: 0.4px; }
      .title { font: 800 64px "Inter", "Segoe UI", Arial, sans-serif; fill: #f8fbff; letter-spacing: -0.5px; }
      .tag { font: 500 21px "Inter", "Segoe UI", Arial, sans-serif; fill: #c9d6f5; }
      .mono { font: 700 15px "JetBrains Mono", "Consolas", monospace; fill: #9dd8ff; }
      .autoLabel { font: 700 18px "JetBrains Mono", "Consolas", monospace; fill: #9dd8ff; paint-order: stroke; stroke: #0e1530; stroke-width: 6px; }
    </style>
    <clipPath id="frame"><rect x="0" y="0" width="${W}" height="${H}" rx="28"/></clipPath>
    <linearGradient id="fade" x1="0" x2="1" y1="0" y2="0">
      <stop offset="0" stop-color="${BG}" stop-opacity="1"/>
      <stop offset="0.3" stop-color="${BG}" stop-opacity="1"/>
      <stop offset="0.38" stop-color="${BG}" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.62" cy="0.45" r="0.6">
      <stop offset="0" stop-color="#1b2a55" stop-opacity="0.9"/>
      <stop offset="1" stop-color="${BG}" stop-opacity="0"/>
    </radialGradient>
    <marker id="autoHead" markerWidth="12" markerHeight="12" refX="6" refY="4" orient="auto">
      <path d="M0,0 L0,8 L9,4 z" fill="#9dd8ff"/>
    </marker>
  </defs>
  <g clip-path="url(#frame)">
    <rect width="${W}" height="${H}" fill="#0e1530"/>
    <rect width="${W}" height="${H}" fill="url(#glow)"/>
    ${blocks()}
    <path d="${routeD}" fill="none" stroke="${BG}" stroke-width="16" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="${routeD}" fill="none" stroke="#8da8ff" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="${routeD}" fill="none" stroke="#dbe5ff" stroke-width="2" stroke-dasharray="2 12" stroke-linecap="round"/>
    <path id="auto" d="${autoD}" fill="none" stroke="${BG}" stroke-width="14" stroke-linecap="round"/>
    <path d="${autoD}" fill="none" stroke="#9dd8ff" stroke-width="5.5" stroke-dasharray="14 10" stroke-linecap="round" marker-end="url(#autoHead)"/>
    <text class="autoLabel" dy="-14"><textPath href="#auto" startOffset="46%" text-anchor="middle">/gps auto</textPath></text>
    ${STOPS.map(pin).join('\n    ')}
    <rect width="${W}" height="${H}" fill="url(#fade)"/>
    <text class="title" x="64" y="180">grill-plan-ship</text>
    <text class="tag" x="66" y="226">From request to pull request, with as</text>
    <text class="tag" x="66" y="256">much process as the work deserves.</text>
    <text class="mono" x="66" y="312">/gps start → plan → ship → finish</text>
    <text class="mono" x="66" y="340" style="fill:#7f8fb8">AI coding agent plugin · Claude Code, Codex</text>
    <text class="mono" x="66" y="368" style="fill:#7f8fb8">MIT license</text>
  </g>
</svg>
`;

fs.writeFileSync(process.argv[2] || 'docs/banner.svg', svg);
