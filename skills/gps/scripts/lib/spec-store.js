// skills/gps/scripts/lib/spec-store.js
//
// Where living specs and a session's deltas sit on disk, and the checks
// that read them: traces in tracked files, ticket coverage of delta scenarios,
// recorded trace gaps.
//
//   .work/specs/<capability>/spec.md     living spec (spec mode is on when .work/specs/ exists)
//   .work/specs/TRACE-GAPS.md           scenarios no test can trace, on purpose
//   <session>/01-grill/spec/<capability>.md   the session's delta for that capability

const fs = require('fs');
const path = require('path');
const { parseSpec, parseDelta } = require('./spec');
const { toLines } = require('./guard');
const { trackedFiles, commitFilesSince, commitsSince } = require('./git');
const { listTickets } = require('./ticket-queue');

const MAX_TRACE_FILE_BYTES = 1024 * 1024;
const CHURN_DAYS = 180;

const specsDir = (projectRoot) => path.join(projectRoot, '.work', 'specs');
const livingSpecPath = (projectRoot, capability) => path.join(specsDir(projectRoot), capability, 'spec.md');
const mapPath = (projectRoot) => path.join(specsDir(projectRoot), 'MAP.md');
const isSpecMode = (projectRoot) => fs.existsSync(specsDir(projectRoot));

// [{ capability, file, text, spec }] sorted by capability.
function readLivingSpecs(projectRoot) {
  if (!isSpecMode(projectRoot)) return [];
  return fs.readdirSync(specsDir(projectRoot)).sort()
    .map((capability) => ({ capability, file: livingSpecPath(projectRoot, capability) }))
    .filter(({ file }) => fs.existsSync(file))
    .map((entry) => {
      const text = fs.readFileSync(entry.file, 'utf-8');
      return { ...entry, text, spec: parseSpec(text) };
    });
}

const sessionDeltaPath = (sessionDir, capability) => path.join(sessionDir, '01-grill', 'spec', `${capability}.md`);

// The session's existing delta files (01-grill/spec/*.md), sorted.
function sessionDeltaPaths(sessionDir) {
  const dir = path.dirname(sessionDeltaPath(sessionDir, 'x'));
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter((f) => f.endsWith('.md')).sort().map((f) => path.join(dir, f));
}

// [{ capability, file, text, delta }] for the session's deltas.
function readSessionDeltas(sessionDir) {
  return sessionDeltaPaths(sessionDir).map((file) => {
    const text = fs.readFileSync(file, 'utf-8');
    return { capability: path.basename(file, '.md'), file, text, delta: parseDelta(text) };
  });
}

// The scenario names of a delta's ADDED and MODIFIED requirements.
const deltaScenarios = (delta) => [...delta.added, ...delta.modified].flatMap((r) => r.scenarios.map((s) => s.name));

const traceKey = (capability, scenario) => `${capability}/${scenario}`;

// The set of "<capability>/<scenario>" keys among `keys` that a tracked file
// outside .work/ marks with "scenario: <capability>/<scenario>".
function tracedKeys(projectRoot, keys) {
  const found = new Set();
  if (keys.length === 0) return found;
  const marks = (text, key) => {
    for (let at = text.indexOf(`scenario: ${key}`); at !== -1; at = text.indexOf(`scenario: ${key}`, at + 1)) {
      // the name ends the line or is followed by a closer such as */ or -->, not more words
      const rest = text.slice(at + 'scenario: '.length + key.length).split('\n', 1)[0];
      if (/^\s*($|[^\w\s])/.test(rest)) return true;
    }
    return false;
  };
  for (const rel of trackedFiles(projectRoot)) {
    if (rel.startsWith('.work/') || found.size === keys.length) continue;
    const file = path.join(projectRoot, rel);
    let text;
    try {
      if (fs.statSync(file).size > MAX_TRACE_FILE_BYTES) continue;
      text = fs.readFileSync(file, 'utf-8');
    } catch {
      continue; // deleted from disk, or a directory (submodule)
    }
    if (!text.includes('scenario: ')) continue;
    for (const key of keys) if (!found.has(key) && marks(text, key)) found.add(key);
  }
  return found;
}

const TRACE_GAP_RE = /^- ([^/\s]+)\/(.+?) — ([a-z]+) — (.+?)\s*$/;

// [{ capability, scenario, reason, evidence }] from the TRACE-GAPS.md lines
// "- <capability>/<scenario> — <reason> — <evidence>"; every other line is ignored.
function readTraceGaps(projectRoot) {
  const file = path.join(specsDir(projectRoot), 'TRACE-GAPS.md');
  if (!fs.existsSync(file)) return [];
  return toLines(fs.readFileSync(file, 'utf-8'))
    .map((line) => line.match(TRACE_GAP_RE))
    .filter(Boolean)
    .map(([, capability, scenario, reason, evidence]) => ({ capability, scenario, reason, evidence }));
}

// The text of a ticket's Acceptance Criteria (up to the next bold field).
function criteriaText(ticketText) {
  const start = ticketText.search(/^\*\*Acceptance Criteria:\*\*/m);
  if (start === -1) return '';
  const rest = ticketText.slice(start + 1);
  const end = rest.search(/\n\*\*[^*\n]+:\*\*/);
  return end === -1 ? rest : rest.slice(0, end);
}

// The backtick spans of a ticket's criteria, trimmed: the only place a scenario
// is named, so a longer name never covers a shorter one. shortcut: a scenario
// name holding a backtick cannot be named, rename it with spec.js amend.
const namedSpans = (criteria) => new Set([...criteria.matchAll(/`([^`\n]+)`/g)].map((m) => m[1].trim()));

// Each delta scenario with the tickets (done or pending) whose Acceptance
// Criteria name it as `<capability>/<scenario>` (exact, case-sensitive):
// { deltas: [{ capability, scenarios: [{ name, tickets: [{ num, done }] }] }], uncovered: ['<capability>/<scenario>'] }.
// Finish reuses it.
function deltaCoverage(sessionDir) {
  const tickets = listTickets(sessionDir).tickets.map((t) => ({
    num: t.num, done: t.done, named: namedSpans(criteriaText(fs.readFileSync(t.ticketPath, 'utf-8'))),
  }));
  const uncovered = [];
  const deltas = readSessionDeltas(sessionDir).map(({ capability, delta }) => ({
    capability,
    scenarios: deltaScenarios(delta).map((name) => {
      const key = traceKey(capability, name);
      const named = tickets.filter((t) => t.named.has(key)).map(({ num, done }) => ({ num, done }));
      if (named.length === 0) uncovered.push(key);
      return { name, tickets: named };
    }),
  }));
  return { deltas, uncovered };
}

const isTestFile = (rel) => /(^|\/)(tests?|__tests__)\//.test(rel) || /\.(test|spec)\.[^/]*$|_test\.[^/]*$/.test(rel);

// The directory a file counts under: its first two segments ('.' at the root).
const areaOf = (rel) => {
  const dirs = rel.split('/').slice(0, -1);
  return dirs.length === 0 ? '.' : dirs.slice(0, 2).join('/');
};

// Per directory holding tracked files (outside .work/): { dir, files, testFiles, commits },
// commits being those of the last 180 days that touched it. Sorted by dir.
function areaSignals(projectRoot) {
  const areas = new Map();
  for (const rel of trackedFiles(projectRoot)) {
    if (rel.startsWith('.work/')) continue;
    const dir = areaOf(rel);
    if (!areas.has(dir)) areas.set(dir, { dir, files: 0, testFiles: 0, commits: 0 });
    const a = areas.get(dir);
    a.files++;
    if (isTestFile(rel)) a.testFiles++;
  }
  for (const files of commitFilesSince(projectRoot, CHURN_DAYS)) {
    for (const dir of new Set(files.map(areaOf))) if (areas.has(dir)) areas.get(dir).commits++;
  }
  return [...areas.values()].sort((a, b) => (a.dir < b.dir ? -1 : a.dir > b.dir ? 1 : 0));
}

// Slugs of the scouted seeds not started yet (.work/sessions/.pending-seeds.json).
// Read-only on purpose: seeds-store moves a corrupt file aside, this never writes.
function pendingSeedSlugs(projectRoot) {
  try {
    const seeds = JSON.parse(fs.readFileSync(path.join(projectRoot, '.work', 'sessions', '.pending-seeds.json'), 'utf-8'));
    return seeds && typeof seeds === 'object' && !Array.isArray(seeds) ? Object.keys(seeds) : [];
  } catch {
    return [];
  }
}

// Names (file name without .md) of the Ideas in .work/idea/ whose status is neither promoted nor dropped.
function openIdeaNames(projectRoot) {
  const dir = path.join(projectRoot, '.work', 'idea');
  let names;
  try {
    names = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile() && e.name.endsWith('.md')).map((e) => e.name).sort();
  } catch {
    return [];
  }
  return names.filter((name) => {
    const front = fs.readFileSync(path.join(dir, name), 'utf-8').match(/^---\r?\n([\s\S]*?)\r?\n---/);
    const status = front && front[1].match(/^status:\s*(\S+)/m);
    return !status || !['promoted', 'dropped'].includes(status[1]);
  }).map((name) => name.slice(0, -3));
}

// The saved map's stamp: { date, commits } with commits the number of commits since the
// map's commit, the map's own commit apart (null when that commit is unknown here); null without a readable map.
function readMapStamp(projectRoot) {
  let text;
  try {
    text = fs.readFileSync(mapPath(projectRoot), 'utf-8');
  } catch {
    return null;
  }
  const date = text.match(/^Date: (\S+)\s*$/m);
  const sha = text.match(/^Commit: ([0-9a-f]{7,40})\s*$/m);
  return date ? { date: date[1], commits: sha ? commitsSince(projectRoot, sha[1], '.work/specs/MAP.md') : null } : null;
}

module.exports = {
  mapPath, readMapStamp,
  isTestFile, areaSignals, pendingSeedSlugs, openIdeaNames,
  specsDir, livingSpecPath, isSpecMode, readLivingSpecs, sessionDeltaPath, sessionDeltaPaths, readSessionDeltas, deltaScenarios, traceKey, tracedKeys, readTraceGaps, deltaCoverage,
};
