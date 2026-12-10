// Writes the three README diagrams (docs/gps-*.svg) from the data below.
// Usage: node tools/gen-diagrams.js [outDir]   (default: docs)
// Edit the text here, bump VERSION, regenerate, then render each with tools/render-diagram.js.
const fs = require('fs');
const path = require('path');

const VERSION = '4.2.2';
const W = 1600;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const STYLE = `
    <style>
      .bg { fill: #0b1020; }
      .panel { fill: #121a2f; stroke: #2b3657; stroke-width: 1.5; }
      .header { fill: #1b2542; stroke: #3b4b7a; stroke-width: 1; }
      .phase { font: 700 20px "Inter", "Segoe UI", Arial, sans-serif; fill: #f8fbff; letter-spacing: 0.5px; }
      .phaseSmall { font: 600 13px "Inter", "Segoe UI", Arial, sans-serif; fill: #f8fbff; }
      .h1 { font: 700 36px "Inter", "Segoe UI", Arial, sans-serif; fill: #f8fbff; }
      .sub { font: 500 17px "Inter", "Segoe UI", Arial, sans-serif; fill: #d9e6ff; }
      .colTitle { font: 700 16px "Inter", "Segoe UI", Arial, sans-serif; fill: #dbe7ff; letter-spacing: 0.8px; }
      .cardTitle { font: 700 18px "Inter", "Segoe UI", Arial, sans-serif; fill: #f8fbff; letter-spacing: 0.4px; }
      .text { font: 500 14px "Inter", "Segoe UI", Arial, sans-serif; fill: #ced9ff; }
      .strong { font: 700 14px "Inter", "Segoe UI", Arial, sans-serif; fill: #f8fbff; }
      .note { font: italic 500 13px "Inter", "Segoe UI", Arial, sans-serif; fill: #9fb0d9; }
      .mono { font: 600 13px "JetBrains Mono", "Consolas", monospace; fill: #9dd8ff; }
      .arrow { stroke: #8da8ff; stroke-width: 3.5; fill: none; stroke-linecap: round; stroke-linejoin: round; }
      .thin { stroke-width: 2.5; }
      .dashed { stroke-dasharray: 8 6; }
    </style>
    <marker id="arrowhead" markerWidth="10" markerHeight="10" refX="7" refY="3" orient="auto">
      <path d="M0,0 L0,6 L8,3 z" fill="#8da8ff" />
    </marker>`;

const COLORS = {
  scout: '#f2c14e', grill: '#ff7a59', plan: '#56c596', ship: '#6ea8ff',
  finish: '#b07cff', release: '#3fc1c9', anytime: '#5b6688', contract: '#9dd8ff',
};

function doc(h, title, desc, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${h}" role="img" aria-labelledby="svg-title svg-desc" focusable="false">
  <title id="svg-title">${esc(title)}</title>
  <desc id="svg-desc">${esc(desc)}</desc>

  <defs>${STYLE}
  </defs>

  <rect class="bg" x="0" y="0" width="${W}" height="${h}" rx="28" />
${body.join('\n')}
</svg>
`;
}

// Text lines: 'text', 'm:mono', 'n:note', 's:strong'; a '>' after the prefix indents by 16.
function lines(x, y, items, step = 26) {
  return items.map((raw, i) => {
    let s = raw;
    const kind = { 'm:': 'mono', 'n:': 'note', 's:': 'strong' }[s.slice(0, 2)];
    if (kind) s = s.slice(2);
    let dx = 0;
    if (s.startsWith('>')) { dx = 16; s = s.slice(1); }
    return `    <text class="${kind || 'text'}" x="${x + dx}" y="${y + i * step}">${esc(s)}</text>`;
  }).join('\n');
}

const panel = (x, y, w, h) => `    <rect class="panel" x="${x}" y="${y}" width="${w}" height="${h}" rx="18"/>`;
const header = (x, y, w, label) => `  <rect class="header" x="${x}" y="${y}" width="${w}" height="48" rx="14"/>
  <text class="colTitle" x="${x + w / 2}" y="${y + 30}" text-anchor="middle">${esc(label)}</text>`;

function pill(x, y, w, h, color, label, sub, outline) {
  const shape = outline
    ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="26" fill="none" stroke="${color}" stroke-width="2.5"${outline === 'dashed' ? ' class="dashed"' : ''}/>`
    : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="26" fill="${color}"/>`;
  const cy = y + h / 2 + (sub ? -2 : 7);
  return `    ${shape}
    <text class="${label.length > 8 ? 'phaseSmall' : 'phase'}" x="${x + w / 2}" y="${cy}" text-anchor="middle">${esc(label)}</text>${sub ? `
    <text class="phaseSmall" x="${x + w / 2}" y="${cy + 22}" text-anchor="middle">${esc(sub)}</text>` : ''}`;
}

// ---------------------------------------------------------------- workflow

function workflow() {
  const COL = { cmd: [190, 360], act: [590, 420], out: [1050, 340], auto: [1420, 140] };
  const rows = [
    {
      id: 'scout', label: 'SCOUT', sub: '(optional)', outline: 'dashed', h: 130,
      cmd: ['m:/gps scout [direction]', 'm:/gps scout --from <review-file>'],
      act: ['• Review the architecture, one explorer per area', '• Or group an existing review\'s findings', '• One start seed per candidate'],
      out: ['m:.work/sessions/scout-reports/*.html', 'm:.work/sessions/.pending-seeds.json', '/gps start <slug> picks a seed up'],
    },
    {
      id: 'grill', label: 'GRILL', h: 150,
      cmd: ['m:/gps start <name>', 'm:/gps start --issue <title>', 'm:/gps start --worktree <name>'],
      act: ['• Size the work: Small, Standard, High-risk', '• Questions with a recommended answer first', '• High-risk: settle failure and rollback paths', '• Approve the design: the one design gate'],
      out: ['m:.work/.../01-grill/resume.md', '>records the Size', 'm:.work/GLOSSARY.md · .work/adr/', 'GitHub + --issue: files the issue'],
    },
    {
      id: 'plan', label: 'PLAN', h: 170,
      cmd: ['m:/gps plan', 'n:saves the grill first if pending'],
      act: ['• Draft tickets: one reviewable change each', '• Optional hints: model fast | medium | heavy,', '>effort low … xhigh (Jev may judge them)', '• Plan check: High-risk or 4+ tickets', '• High-risk: you approve the tickets'],
      out: ['m:.work/.../02-plan/plan.md', 'm:.work/.../02-plan/tickets/', 'm:>NN-<slug>.md', 'GitHub: the session branch'],
    },
    {
      id: 'ship', label: 'SHIP', h: 170,
      cmd: ['m:/gps ship [N]', 'm:>[--inline | --delegate]', 'm:>[--headless] [--auth <mode>]', 'n:saves the plan first if pending', 'n:N: only ticket N'],
      act: ['• Per ticket: inline, a child, or headless claude -p', '• Smallest complete change, Verification Step run', '• Risky delegated ticket: a fresh reviewer', '• Parent accepts: one commit per ticket', '• One recovery pass, then the ticket blocks'],
      out: ['m:.work/.../03-implement/', 'm:>NN-<slug>/commit-log.md', 'base SHA, test result, review notes', 'A full ship chains /gps finish'],
    },
    {
      id: 'finish', label: 'FINISH', h: 190,
      cmd: ['m:/gps finish [--review]', 'm:/gps finish --close-issue', 'm:/gps finish --keep-issue', 'n:a chained finish asks nothing'],
      act: ['• --review: read-only review of the whole branch', '• Changelog fragment, if enabled', '• Refuse unrelated tracked leftovers', '• Push the branch, open the PR', '• List the shortcut: comments the session added', '• Commit .work/, back to the base branch'],
      out: ['m:.work/.../INDEX.md', 'm:.work/changelog/<session>.md', 'PR and issue comment (GitHub)', 'Worktree session: branch kept'],
    },
    {
      id: 'release', label: 'RELEASE', h: 130,
      cmd: ['m:/gps release', 'm:/gps release --publish', 'n:when you choose; never under auto'],
      act: ['• Suggest the version from the fragments', '• CHANGELOG, version files, tag vX.Y.Z', '• Push and GitHub Release after your yes'],
      out: ['m:CHANGELOG.md', 'm:chore(release): X.Y.Z + tag vX.Y.Z'],
    },
  ];

  const body = [];
  body.push(`  <text class="h1" x="60" y="76">grill-plan-ship (GPS) workflow · v${VERSION}</text>`);
  body.push(`  <text class="sub" x="60" y="108">${esc('The size of the work sets the process. The agent does the judgment; every exact step is a script.')}</text>`);

  // Size strip
  const sizes = [
    ['SMALL', 'start → implement, verify, commit → finish', 'no plan, no branch, no PR'],
    ['STANDARD', 'grill → plan → ship → finish', 'one design approval'],
    ['HIGH-RISK', 'Standard, plus rollback paths in the design,', 'ticket approval and a plan check'],
  ];
  body.push('  <g id="sizes">');
  body.push(pill(40, 140, 140, 84, '#2b3657', 'SIZE', null, false));
  sizes.forEach(([t, a, b], i) => {
    const x = 190 + i * 460;
    body.push(panel(x, 140, i === 2 ? 450 : 440, 84));
    body.push(`    <text class="strong" x="${x + 24}" y="${172}">${t}</text>`);
    body.push(lines(x + 120, 172, [a, 'n:' + b], 26));
  });
  body.push('  </g>');

  const hy = 256;
  body.push(header(COL.cmd[0], hy, COL.cmd[1], 'COMMAND'));
  body.push(header(COL.act[0], hy, COL.act[1], 'WHAT HAPPENS'));
  body.push(header(COL.out[0], hy, COL.out[1], 'OUTPUT'));
  body.push(header(COL.auto[0], hy, COL.auto[1], 'AUTO'));

  let y = 330;
  const GAP = 36;
  const pos = {};
  for (const r of rows) {
    pos[r.id] = { y, h: r.h };
    body.push(`  <g id="phase-${r.id}">`);
    body.push(pill(40, y, 140, r.h, COLORS[r.id], r.label, r.sub, r.outline));
    for (const k of ['cmd', 'act', 'out']) {
      const [x, w] = COL[k];
      body.push(panel(x, y, w, r.h));
      body.push(lines(x + 24, y + 38, r[k]));
    }
    body.push('  </g>');
    y += r.h + GAP;
  }
  const H = y - GAP + 50;

  // Arrows between phases; finish → release is dashed (your call).
  for (let i = 0; i < rows.length - 1; i++) {
    const a = pos[rows[i].id];
    const top = a.y + a.h;
    const dashed = rows[i + 1].id === 'release' ? ' dashed' : '';
    body.push(`  <path class="arrow${dashed}" marker-end="url(#arrowhead)" d="M110,${top} L110,${top + GAP - 12}"/>`);
  }

  // Small work skips plan and ship: dashed path on the left edge, grill → finish.
  const g = pos.grill; const f = pos.finish;
  const y1 = g.y + g.h - 40; const y2 = f.y + 40;
  body.push(`  <g id="small-path">
    <path class="arrow thin dashed" marker-end="url(#arrowhead)" d="M40,${y1} L20,${y1} L20,${y2} L32,${y2}"/>
    <text class="phaseSmall" transform="translate(14,${(y1 + y2) / 2}) rotate(-90)" text-anchor="middle">Small work</text>
  </g>`);

  // Auto lane: grill to finish.
  const top = g.y; const bottom = f.y + f.h;
  const mid = (top + bottom) / 2;
  body.push(`  <g id="lane-auto">
    <rect class="panel" x="1420" y="${top}" width="140" height="${bottom - top}" rx="18"/>
    <path class="arrow" marker-end="url(#arrowhead)" d="M1446,${top + 24} L1446,${bottom - 30}"/>
    <text class="mono" transform="translate(1490,${mid}) rotate(-90)" text-anchor="middle">${esc('/gps auto [--delegate|--inline] [--headless] [--review] [plan|ship|finish]')}</text>
    <text class="text" transform="translate(1516,${mid}) rotate(-90)" text-anchor="middle">From the current phase to the target (default finish), without stopping</text>
    <text class="note" transform="translate(1540,${mid}) rotate(-90)" text-anchor="middle">Its flags hold for every ticket; High-risk tickets still need your approval; never releases</text>
  </g>`);

  return doc(H, `GPS v${VERSION} workflow diagram`,
    'The size of the work sets the process: small work goes from start straight to finish; standard work runs GRILL, PLAN, SHIP and FINISH; high-risk work adds rollback paths, ticket approval and a plan check. An optional SCOUT phase comes first and RELEASE, when you choose, last. Each phase shows its commands, what happens and what it writes; a side lane shows /gps auto running from the current phase to finish.',
    body);
}

// ---------------------------------------------------------------- roles

function roles() {
  const body = [];
  body.push(`  <text class="h1" x="60" y="76">Who implements, who checks · v${VERSION}</text>`);
  body.push(`  <text class="sub" x="60" y="108">${esc('Each child gets a shared brief. Only the parent accepts, commits and changes session state.')}</text>`);

  const modes = [
    ['INLINE', 'm:--inline', ['The parent implements the ticket in this', 'session. Model and effort hints are ignored.']],
    ['DELEGATE', 'm:--delegate', ['A fresh child implements and verifies it on', 'the ticket\'s hinted model and effort.']],
    ['HEADLESS  (opt-in, Claude Code)', 'm:--headless  --auth subscription|api-key', ['Each child is its own claude -p process; its', 'credential is checked, ship.maxBudgetUsd caps it.']],
  ];
  body.push('  <g id="ticket-modes">');
  body.push(pill(40, 150, 140, 150, COLORS.ship, 'TICKET', 'how it runs'));
  modes.forEach(([t, flag, text], i) => {
    const x = 190 + i * 460;
    body.push(panel(x, 150, i === 2 ? 450 : 440, 150));
    body.push(`    <text class="cardTitle" x="${x + 24}" y="186">${esc(t)}</text>`);
    body.push(lines(x + 24, 214, [flag, ...text], 26));
  });
  body.push(`    <text class="note" x="190" y="328">${esc('Without a flag the agent picks inline or delegate per ticket: delegate when hints differ from the session or the ticket would crowd its context.')}</text>`);
  body.push('  </g>');

  const COL = { role: [190, 300], does: [510, 450], when: [980, 420], tools: [1420, 140] };
  const hy = 360;
  body.push(header(COL.role[0], hy, COL.role[1], 'ROLE (CHILD AGENT)'));
  body.push(header(COL.does[0], hy, COL.does[1], 'WHAT IT DOES'));
  body.push(header(COL.when[0], hy, COL.when[1], 'RUNS WHEN · SETTING'));
  body.push(header(COL.tools[0], hy, COL.tools[1], 'TOOLS'));

  const rows = [
    {
      phase: 'scout', label: 'SCOUT', outline: 'dashed', agent: 'gps-scout',
      does: ['Explores one area of a large codebase', 'and returns candidate seeds'],
      when: ['/gps scout on a codebase too large', 'for one context: one child per area'],
      tools: 'read-only',
    },
    {
      phase: 'plan', label: 'PLAN', agent: 'gps-plan-checker',
      does: ['Critiques the drafted tickets against', 'the grill before they are saved'],
      when: ['m:review.plan', 's:auto: High-risk or 4+ tickets', 'always · off'],
      tools: 'read-only',
    },
    {
      phase: 'ship', label: 'SHIP', agent: 'gps-implementer',
      does: ['Implements and verifies one ticket:', 'the smallest complete change, and fills', 'its commit log; never commits'],
      when: ['A delegated or headless ticket', '(the agent\'s pick, --delegate', 'or --headless)'],
      tools: 'writes',
    },
    {
      phase: 'ship', label: 'SHIP', agent: 'gps-reviewer',
      does: ['Reviews the ticket\'s frozen diff: findings', 'with severity and file/line; P3 for code', 'no Acceptance Criterion needs'],
      when: ['m:review.ticket', 's:risk: security, migrations, public API,', 'or no check seen passing · strict · off'],
      tools: 'read-only',
    },
    {
      phase: 'finish', label: 'FINISH', agent: 'gps-branch-reviewer',
      does: ['Reviews the whole branch before the PR;', 'one fix pass, then unresolved findings', 'stop the finish'],
      when: ['m:review.branch', 's:typed: only with --review', 'risk (High-risk work) · always'],
      tools: 'read-only',
    },
  ];
  let y = 428;
  const RH = 112;
  for (const r of rows) {
    body.push(`  <g id="role-${r.agent}">`);
    body.push(pill(40, y, 140, RH, COLORS[r.phase], r.label, null, r.outline));
    for (const k of ['role', 'does', 'when', 'tools']) {
      const [x, w] = COL[k];
      body.push(panel(x, y, w, RH));
    }
    body.push(lines(COL.role[0] + 24, y + 38, ['m:' + r.agent, 'n:grill-plan-ship:' + r.agent]));
    body.push(lines(COL.does[0] + 24, y + 38, r.does));
    body.push(lines(COL.when[0] + 24, y + 38, r.when));
    body.push(`    <text class="${r.tools === 'writes' ? 'strong' : 'text'}" x="${COL.tools[0] + 70}" y="${y + RH / 2 + 5}" text-anchor="middle">${r.tools}</text>`);
    body.push('  </g>');
    y += RH + 18;
  }

  body.push('  <g id="rules">');
  body.push(panel(190, y + 6, 1370, 86));
  body.push(lines(214, y + 42, [
    'read-only: no Edit, Write or NotebookEdit · no child can start another · Claude Code runs them as plugin agents, Codex runs the same briefs',
    'The parent assesses every finding and rejects one only with evidence; one correction pass per ticket, then it blocks.',
  ], 28));
  body.push('  </g>');
  const H = y + 6 + 86 + 40;

  return doc(H, `GPS v${VERSION} delegation and review diagram`,
    'How a ticket runs (inline, delegated, or headless claude -p on request) and the five child roles: scout explorers, the plan checker (review.plan), the implementer, the ticket reviewer (review.ticket) and the branch reviewer (review.branch), with when each runs and its tool limits.',
    body);
}

// ---------------------------------------------------------------- anytime

function anytime() {
  const body = [];
  body.push(`  <text class="h1" x="60" y="76">Any time, and the script contract · v${VERSION}</text>`);
  const cards = [
    ['/gps status · /gps help', 'Every session and the next step /', 'any command or question explained'],
    ['/gps handoff · /gps write', 'Checkpoint to HANDOFF.md /', 'save the agreed grill or plan now'],
    ['/gps clean', 'Drop sessions, seeds or orphan', 'scratch dirs, after your yes'],
    ['/gps init · /gps config', 'First-run setup / GitHub, Jev,', 'review and release settings'],
  ];
  body.push('  <g id="band-anytime">');
  body.push(pill(40, 120, 140, 120, COLORS.anytime, 'ANYTIME'));
  cards.forEach(([m, a, b], i) => {
    const x = 190 + i * 345;
    body.push(panel(x, 120, i === 3 ? 335 : 325, 120));
    body.push(lines(x + 22, 156, ['m:' + m, a, b], 28));
  });
  body.push('  </g>');

  body.push('  <g id="band-contract">');
  body.push(`    <rect x="40" y="270" width="140" height="100" rx="26" fill="none" stroke="${COLORS.contract}" stroke-width="2"/>
    <text class="phaseSmall" x="110" y="314" text-anchor="middle">SCRIPT</text>
    <text class="phaseSmall" x="110" y="334" text-anchor="middle">CONTRACT</text>`);
  body.push(panel(190, 270, 1370, 100));
  body.push(lines(212, 306, [
    'm:node ${CLAUDE_SKILL_DIR}/scripts/<name>.js [args] [--json] [--help]',
    'stdout: text relayed as is (--json: one object) · ⚠️ warnings never stop · exit 1: ❌ + hint, stop · exit 2: usage error · Next: names the next command',
  ], 34));
  body.push('  </g>');

  return doc(410, `GPS v${VERSION} commands usable at any time`,
    'Commands usable at any point of a session (status, help, handoff, write, clean, init, config) and the contract every gps script follows: stdout relayed as is, warnings never stop, exit 1 with a hint, exit 2 for a usage error, and a Next: line naming the next command.',
    body);
}

const out = process.argv[2] || 'docs';
const files = { 'gps-workflow.svg': workflow(), 'gps-roles.svg': roles(), 'gps-anytime.svg': anytime() };
for (const [name, content] of Object.entries(files)) {
  fs.writeFileSync(path.join(out, name), content);
  console.log(path.join(out, name));
}
