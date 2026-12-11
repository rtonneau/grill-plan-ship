// skills/gps/scripts/lib/spec-store.js
//
// Where living specs and a session's deltas sit on disk, and the checks
// that read them: traces in tracked files, ticket coverage of delta scenarios.
//
//   .work/specs/<capability>/spec.md     living spec (spec mode is on when .work/specs/ exists)
//   <session>/01-grill/spec/<capability>.md   the session's delta for that capability

const fs = require('fs');
const path = require('path');
const { parseSpec, parseDelta } = require('./spec');
const { trackedFiles } = require('./git');
const { listTickets } = require('./ticket-queue');

const MAX_TRACE_FILE_BYTES = 1024 * 1024;

const specsDir = (projectRoot) => path.join(projectRoot, '.work', 'specs');
const livingSpecPath = (projectRoot, capability) => path.join(specsDir(projectRoot), capability, 'spec.md');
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

module.exports = {
  specsDir, livingSpecPath, isSpecMode, readLivingSpecs, sessionDeltaPath, sessionDeltaPaths, readSessionDeltas, deltaScenarios, traceKey, tracedKeys, deltaCoverage,
};
