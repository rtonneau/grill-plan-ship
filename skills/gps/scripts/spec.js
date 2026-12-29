#!/usr/bin/env node

/**
 * spec.js [list] [--json]                       capabilities, requirement and scenario counts, traced scenarios and trace gaps
 * spec.js on [--json]                           turn spec mode on (creates .work/specs/)
 * spec.js validate [--session] [--json]         check the living specs (and the session's delta)
 * spec.js coverage [--json]                     which tickets name each delta scenario
 * spec.js baseline --from <payload> [--json]    write and commit the first living specs of an existing area
 * spec.js map [--json]                         signals for mapping an existing area (writes nothing): capabilities, directories, seeds, Ideas
 * spec.js map --from <entries.json> [--json]   print the spec map; with spec mode on, save it as .work/specs/MAP.md and commit it
 * spec.js amend <capability> --from <file>      replace (or add) the session's delta for a capability
 * spec.js report [--json]                      write and commit .work/specs/REPORT.html: the living specs in full, traces, map, spec history and open sessions
 *
 * /gps spec. A baseline payload holds one block per capability:
 *   --- spec: <capability> ---
 *   # <Title>
 *   ## Purpose
 *   ...
 *   ## Requirements
 *   ### Requirement: ... / #### Scenario: ... (living-spec syntax, not delta syntax)
 * An amend file holds one delta (delta syntax, no marker line).
 */

const fs = require('fs');
const path = require('path');
const { main, warn } = require('./lib/cli');
const { GpsError, UsageError, isSlug, toLines, replaceFile, mdCell, localDate } = require('./lib/guard');
const { parseSpec, parseDelta, validateSpec, validateDelta, renderSpec } = require('./lib/spec');
const { commitFiles, headSha, aidbEventFiles } = require('./lib/git');
const { sendSpecs } = require('./lib/aidb-specs');
const { resolveSession, sessionsDirOf } = require('./lib/session-store');
const { buildStatusReport } = require('./lib/status');
const { resolveWriteTarget } = require('./lib/write-target');
const { recordEvent, sessionPath } = require('./lib/history');
const { loadTemplate } = require('./lib/templates');
const {
  specsDir, livingSpecPath, isSpecMode, readLivingSpecs, sessionDeltaPath, readSessionDeltas, traceKey, traceLocations, tracedKeys, readTraceGaps, deltaCoverage, areaSignals, pendingSeedSlugs, openIdeaNames, mapPath, readMapStamp, specHistory, capabilitiesChangedSince, specCommitsSince,
} = require('./lib/spec-store');

const MARKER_RE = /^--- spec: (.+?) ---\s*$/;
const DELTA_SYNTAX_RE = /^## (ADDED|MODIFIED|REMOVED|RENAMED) Requirements\s*$/m;

const scenarioKeys = (living) => living.flatMap(({ capability, spec }) => spec.requirements.flatMap((r) => r.scenarios.map((s) => traceKey(capability, s.name))));
// The trace gaps by "<capability>/<scenario>" key: { reason, evidence }.
const gapsByKey = (projectRoot) => new Map(readTraceGaps(projectRoot).map((g) => [traceKey(g.capability, g.scenario), { reason: g.reason, evidence: g.evidence }]));
const failList = (headline, errors, hint) => new GpsError(`${headline}\n${errors.map((e) => `  - ${e}`).join('\n')}`, hint);

function list(projectRoot) {
  if (!isSpecMode(projectRoot)) {
    return { text: 'Spec mode is off (no .work/specs/).\nNext: /gps spec on', data: { enabled: false, capabilities: [] } };
  }
  const living = readLivingSpecs(projectRoot);
  const traced = tracedKeys(projectRoot, scenarioKeys(living));
  const gaps = gapsByKey(projectRoot);
  const scenarioState = (key, name) => {
    if (traced.has(key)) return { name, traced: true };
    return gaps.has(key) ? { name, traced: false, gap: gaps.get(key) } : { name, traced: false };
  };
  const capabilities = living.map(({ capability, spec }) => ({
    capability,
    title: spec.title,
    requirements: spec.requirements.length,
    scenarios: spec.requirements.flatMap((r) => r.scenarios.map((s) => scenarioState(traceKey(capability, s.name), s.name))),
  }));
  const lines = [`Spec mode: on (${capabilities.length} ${capabilities.length === 1 ? 'capability' : 'capabilities'})`];
  for (const c of capabilities) {
    const states = c.scenarios.map((s) => (s.traced ? 'traced' : s.gap ? 'trace gap' : 'untraced'));
    const counts = ['traced', 'trace gap', 'untraced'].map((state) => `${states.filter((x) => x === state).length} ${state}`);
    lines.push(`- ${c.capability}: ${c.requirements} requirements, ${c.scenarios.length} scenarios (${counts.join(', ')})`);
    c.scenarios.forEach((s, i) => lines.push(`  - ${states[i]}: ${s.name}`));
  }
  const saved = readMapStamp(projectRoot);
  if (saved) lines.push(`Spec map saved ${saved.date}${saved.commits === null ? '' : ` (${saved.commits} ${saved.commits === 1 ? 'commit' : 'commits'} since)`}.`);
  if (capabilities.length === 0) lines.push('Next: /gps spec map (or /gps spec baseline <area>), or /gps start <feature-name>.');
  return { text: lines.join('\n'), data: { enabled: true, capabilities, map: saved && { date: saved.date, commits: saved.commits } } };
}

// Read-only signals for mapping an existing area: the agent explores, then writes the map.
function map(projectRoot, { from }) {
  if (from) return saveMap(projectRoot, from);
  const capabilities = readLivingSpecs(projectRoot).map(({ capability, spec }) => ({
    capability, purpose: spec.purpose, requirements: spec.requirements.length,
  }));
  const data = { capabilities, areas: areaSignals(projectRoot), seeds: pendingSeedSlugs(projectRoot), ideas: openIdeaNames(projectRoot) };
  const lines = [`Capabilities (${capabilities.length})`, ...capabilities.map((c) => `- ${c.capability}: ${c.requirements} requirements${c.purpose ? ` - ${c.purpose}` : ''}`)];
  lines.push(`Directories (${data.areas.length}): files, test files, commits in the last 180 days`);
  lines.push(...data.areas.map((a) => `- ${a.dir}: ${a.files} files, ${a.testFiles} tests, ${a.commits} commits`));
  lines.push(`Pending seeds (${data.seeds.length})`, ...data.seeds.map((s) => `- ${s}`));
  lines.push(`Open Ideas (${data.ideas.length})`, ...data.ideas.map((i) => `- ${i}`));
  lines.push('Next: explore the directories, then run spec.js map --from <entries.json>.');
  return { text: lines.join('\n'), data };
}

const STATUSES = ['specced', 'partial', 'unspecced'];
const STRENGTHS = ['Strong', 'Worth exploring', 'Speculative'];
const isText = (v) => typeof v === 'string' && v.trim() !== '';

// The payload { direction, rows } checked against the living specs: the rows, or every problem.
function checkMapEntries(projectRoot, file) {
  let entries;
  try {
    entries = JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch (err) {
    throw new GpsError(`Cannot read the map entries ${file}: ${err.message}`, 'Write { "direction": ..., "rows": [...] } to that file first.');
  }
  const errors = [];
  if (!entries || typeof entries !== 'object' || Array.isArray(entries) || !Array.isArray(entries.rows)) {
    throw failList('The map entries are malformed:', ['expected { "direction": <text or null>, "rows": [...] }']);
  }
  if (entries.direction !== null && typeof entries.direction !== 'string') errors.push('direction must be text or null');
  const living = new Set(readLivingSpecs(projectRoot).map((l) => l.capability));
  const seen = new Set();
  entries.rows.forEach((row, i) => {
    const at = `row ${i + 1}${row && row.slug ? ` (${row.slug})` : ''}`;
    if (!row || typeof row !== 'object' || Array.isArray(row)) return errors.push(`${at}: must be an object`);
    if (!isSlug(row.slug)) errors.push(`${at}: slug must be a lowercase slug (letters, digits, hyphens)`);
    else if (seen.has(row.slug)) errors.push(`${at}: duplicate slug`);
    else seen.add(row.slug);
    if (!STATUSES.includes(row.status)) errors.push(`${at}: status must be one of ${STATUSES.join(', ')}`);
    if (!STRENGTHS.includes(row.strength)) errors.push(`${at}: strength must be one of ${STRENGTHS.join(', ')}`);
    if (!isText(row.purpose)) errors.push(`${at}: purpose must be non-empty text`);
    if (!Array.isArray(row.files) || row.files.length === 0 || !row.files.every(isText)) errors.push(`${at}: files must be a non-empty list of paths`);
    if (!Number.isInteger(row.requirements) || row.requirements < 0) errors.push(`${at}: requirements must be a non-negative integer`);
    if (row.status === 'partial' && !isText(row.gap)) errors.push(`${at}: a partial row needs a non-empty gap`);
    if (isSlug(row.slug) && STATUSES.includes(row.status)) {
      if (row.status !== 'unspecced' && !living.has(row.slug)) errors.push(`${at}: status ${row.status} but no living spec ${row.slug}`);
      if (row.status === 'unspecced' && living.has(row.slug)) errors.push(`${at}: status unspecced but a living spec ${row.slug} exists`);
    }
  });
  if (errors.length > 0) throw failList(`${errors.length} map problem${errors.length === 1 ? '' : 's'} (nothing was written):`, errors, 'Fix the entries file and run spec.js map --from again.');
  return entries;
}

const nextCommand = (row) => (row.status === 'unspecced' ? `/gps spec baseline ${row.slug} (${row.files.join(', ')})` : row.status === 'partial' ? `/gps start ${row.slug}` : '');

function saveMap(projectRoot, from) {
  const entries = checkMapEntries(projectRoot, from);
  const rank = (row) => STRENGTHS.indexOf(row.strength) * 2 + (row.status === 'specced' ? 1 : 0);
  const rows = entries.rows.map((r) => ({ ...r, next: nextCommand(r) })).sort((a, b) => rank(a) - rank(b) || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  const table = [
    '| Slug | Status | Strength | Purpose | Files | Requirements | Gap | Next |',
    '| --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows.map((r) => `| ${[r.slug, r.status, r.strength, r.purpose, r.files.join(', '), r.requirements, r.gap || '', r.next ? `\`${r.next}\`` : ''].map(mdCell).join(' | ')} |`),
  ].join('\n');
  const date = localDate();
  const sha = headSha(projectRoot);
  const data = { direction: entries.direction, rows, date, sha, saved: false };
  if (!isSpecMode(projectRoot)) {
    return { text: `${table}\n\nThe map was not saved: spec mode is off.\nNext: /gps spec on`, data };
  }
  const file = mapPath(projectRoot);
  const stamp = [`Date: ${date}`, `Commit: ${sha || 'none'}`, `Direction: ${entries.direction || 'none'}`].join('\n');
  replaceFile(file, `# Spec map\n\n${stamp}\n\n${table}\n`);
  const rel = path.relative(projectRoot, file).split(path.sep).join('/');
  const commit = commitFiles(projectRoot, [rel], 'chore(gps): spec map');
  if (!commit.ok) {
    throw new GpsError(`Wrote ${rel} but could not commit it: ${commit.reason}`, `Commit it by hand: ${commit.commands.join(' && ')}`);
  }
  return {
    text: `${table}\n\n✅ Map saved and committed (${commit.sha ? commit.sha.slice(0, 7) : 'no sha'}): ${rel}\nNext: pick a row and run its command.`,
    data: { ...data, saved: true, path: rel, sha: sha, commit: commit.sha },
  };
}

// The page: the template with the data as a script literal. \u003c for every
// "<" keeps "</script>" and "<!--" in a spec from closing or hiding the script.
const reportPage = (data) => loadTemplate('spec-report.html')
  .replace('/*DATA*/null', () => JSON.stringify(data).replace(/</g, '\\u003c'));

// Everything the spec report shows: the living specs in full with their traces,
// the saved map, the specs' history on this branch and the open sessions' deltas.
// Written to .work/specs/REPORT.html and committed alone; the same bytes are left alone.
function report(projectRoot) {
  if (!isSpecMode(projectRoot)) throw new GpsError('Spec mode is off (no .work/specs/).', 'Run /gps spec on.');
  const living = readLivingSpecs(projectRoot);
  const locations = traceLocations(projectRoot, scenarioKeys(living));
  const gaps = gapsByKey(projectRoot);
  const saved = readMapStamp(projectRoot);
  const rows = saved ? saved.rows : [];
  const changed = saved && saved.sha ? capabilitiesChangedSince(projectRoot, saved.sha) : null;
  const capabilities = living.map(({ capability, spec }) => ({
    name: capability,
    title: spec.title,
    purpose: spec.purpose,
    map: rows.find((r) => r.slug === capability) || null,
    changedSinceMap: changed ? changed.has(capability) : null,
    requirements: spec.requirements.map((r) => ({
      name: r.name,
      statement: r.text,
      scenarios: r.scenarios.map((s) => {
        const key = traceKey(capability, s.name);
        const traces = locations.get(key) || [];
        return { name: s.name, steps: s.steps, traced: traces.length > 0, traces, gap: gaps.get(key) || null };
      }),
    })),
  }));
  const history = specHistory(projectRoot);
  const last = history[history.length - 1];
  const openSessions = buildStatusReport(sessionsDirOf(projectRoot), projectRoot).sessions
    .filter((s) => !s.finishedAt && s.phase !== 'finished')
    .map((s) => ({ id: s.sessionId, phase: s.phase, deltas: s.spec ? s.spec.capabilities : [] }));
  const data = {
    specCommit: last ? { sha: last.sha, date: last.date } : null,
    map: saved ? { date: saved.date, sha: saved.sha, commitsSince: saved.commits, specCommitsSince: saved.sha ? specCommitsSince(projectRoot, saved.sha) : null, rows } : null,
    capabilities,
    history,
    openSessions,
    unspecced: rows.filter((r) => r.status === 'unspecced' && !capabilities.some((c) => c.name === r.slug)),
  };
  const scenarios = capabilities.flatMap((c) => c.requirements.flatMap((r) => r.scenarios));
  const count = (n, word, plural = `${word}s`) => `${n} ${n === 1 ? word : plural}`;
  const lines = [
    `Spec report: ${count(capabilities.length, 'capability', 'capabilities')}, ${count(scenarios.length, 'scenario')} (${scenarios.filter((s) => s.traced).length} traced, ${scenarios.filter((s) => !s.traced && s.gap).length} trace gap, ${scenarios.filter((s) => !s.traced && !s.gap).length} untraced).`,
    `History: ${count(history.length, 'spec commit')}${data.specCommit ? `, last ${data.specCommit.sha} on ${data.specCommit.date}` : ''}.`,
    saved ? `Map: ${saved.date}${saved.commits === null ? '' : `, ${count(saved.commits, 'commit')} since`}; ${data.unspecced.length} unspecced.` : 'Map: none.',
    `Open sessions: ${openSessions.length}.`,
  ];
  const file = path.join(specsDir(projectRoot), 'REPORT.html');
  const rel = path.relative(projectRoot, file).split(path.sep).join('/');
  const html = reportPage(data);
  // The page holds no CR (JSON escapes it), so a CRLF checkout (autocrlf) of the same page counts as unchanged.
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf-8').replace(/\r\n/g, '\n') === html) {
    lines.push(`Report unchanged: ${rel} (nothing written, nothing committed).`, `Next: open ${rel} in a browser.`);
    return { text: lines.join('\n'), data: { ...data, path: rel, unchanged: true, commit: null } };
  }
  replaceFile(file, html);
  const commit = commitFiles(projectRoot, [rel], 'chore(gps): spec report');
  if (!commit.ok) {
    throw new GpsError(`Wrote ${rel} but could not commit it: ${commit.reason}`, `Commit it by hand: ${commit.commands.join(' && ')}`);
  }
  lines.push(`✅ Report written and committed (${commit.sha ? commit.sha.slice(0, 7) : 'no sha'}): ${rel}`, `Next: open ${rel} in a browser.`);
  return { text: lines.join('\n'), data: { ...data, path: rel, unchanged: false, commit: commit.sha } };
}

function on(projectRoot) {
  const dir = specsDir(projectRoot);
  if (fs.existsSync(dir)) return { text: 'Spec mode is already on (.work/specs/ exists).', data: { enabled: true, created: false } };
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, '.gitkeep'), '');
  return { text: '✅ Spec mode on: created .work/specs/.\nNext: /gps spec baseline, or /gps start <feature-name>.', data: { enabled: true, created: true } };
}

// A trace gap entry is stale when its scenario is gone or a file traces it now.
function warnStaleGaps(projectRoot, living) {
  const keys = readTraceGaps(projectRoot).map((g) => traceKey(g.capability, g.scenario));
  const existing = new Set(scenarioKeys(living));
  const traced = tracedKeys(projectRoot, keys.filter((key) => existing.has(key)));
  for (const key of keys) {
    if (!existing.has(key)) warn(`TRACE-GAPS.md: "${key}" names no scenario in the living specs; remove or rename the entry.`);
    else if (traced.has(key)) warn(`TRACE-GAPS.md: "${key}" is traced now; remove the entry.`);
  }
}

function validate(projectRoot, { session }) {
  if (!isSpecMode(projectRoot)) throw new GpsError('Spec mode is off (no .work/specs/).', 'Run /gps spec on.');
  const living = readLivingSpecs(projectRoot);
  const errors = living.flatMap(({ capability, spec }) => validateSpec(spec).map((e) => `${capability}: ${e}`));
  let deltas = 0;
  if (session) {
    const { sessionDir } = resolveSession(projectRoot);
    for (const { capability, delta } of readSessionDeltas(sessionDir)) {
      deltas++;
      const current = living.find((l) => l.capability === capability);
      errors.push(...validateDelta(delta, current ? current.spec : null).map((e) => `delta ${capability}: ${e}`));
    }
  }
  warnStaleGaps(projectRoot, living);
  if (errors.length > 0) throw failList(`${errors.length} spec problem${errors.length === 1 ? '' : 's'}:`, errors, 'Fix the spec files, then run spec.js validate again.');
  return {
    text: `✅ ${living.length} living spec${living.length === 1 ? '' : 's'}${session ? ` and ${deltas} session delta${deltas === 1 ? '' : 's'}` : ''} valid.`,
    data: { valid: true, specs: living.length, deltas },
  };
}

function coverage(projectRoot) {
  const { sessionDir } = resolveSession(projectRoot);
  const result = deltaCoverage(sessionDir);
  if (result.deltas.length === 0) return { text: 'This session has no spec delta.', data: result };
  const lines = [];
  for (const { capability, scenarios } of result.deltas) {
    for (const s of scenarios) {
      const named = s.tickets.map((t) => `ticket ${t.num} (${t.done ? 'done' : 'pending'})`).join(', ');
      lines.push(`- ${traceKey(capability, s.name)}: ${named || 'NOT NAMED by any ticket'}`);
    }
  }
  if (result.uncovered.length > 0) {
    throw new GpsError(`${result.uncovered.length} delta scenario${result.uncovered.length === 1 ? ' is' : 's are'} named by no ticket:\n${lines.join('\n')}`,
      'Name each as `<capability>/<scenario>` (in backticks, exact) in a ticket\'s Acceptance Criteria.');
  }
  return { text: `✅ Every delta scenario is named by a ticket:\n${lines.join('\n')}`, data: result };
}

// { capability: text } from the "--- spec: <capability> ---" blocks.
function readPayload(file) {
  let raw;
  try {
    raw = fs.readFileSync(file, 'utf-8');
  } catch {
    throw new GpsError(`Cannot read the payload ${file}.`, 'Write the "--- spec: <capability> ---" blocks to that file first.');
  }
  const blocks = new Map();
  const errors = [];
  let current = null;
  for (const line of toLines(raw)) {
    const marker = line.match(MARKER_RE);
    if (marker) {
      const name = marker[1];
      if (!isSlug(name)) errors.push(`capability "${name}" must be a lowercase slug (letters, digits, hyphens)`);
      if (blocks.has(name)) errors.push(`capability "${name}" appears twice`);
      current = [];
      blocks.set(name, current);
    } else if (current) current.push(line);
    else if (line.trim()) errors.push('text before the first "--- spec: <capability> ---" line');
  }
  if (blocks.size === 0) errors.push('no "--- spec: <capability> ---" block');
  if (errors.length > 0) throw failList('The baseline payload is malformed:', errors);
  return new Map([...blocks].map(([name, lines]) => [name, lines.join('\n')]));
}

function baseline(projectRoot, { from }) {
  if (!from) throw new UsageError('baseline needs --from <payload>.');
  const payload = readPayload(from);
  const errors = [];
  const specs = [];
  for (const [capability, text] of payload) {
    if (fs.existsSync(livingSpecPath(projectRoot, capability))) {
      errors.push(`${capability}: a living spec already exists; change it through a session's spec delta`);
      continue;
    }
    if (DELTA_SYNTAX_RE.test(text)) {
      errors.push(`${capability}: delta syntax (ADDED/MODIFIED/REMOVED/RENAMED); a baseline takes living-spec syntax ("## Purpose", "## Requirements")`);
      continue;
    }
    const spec = parseSpec(text);
    errors.push(...validateSpec(spec).map((e) => `${capability}: ${e}`));
    specs.push({ capability, spec });
  }
  if (errors.length > 0) throw failList('Nothing was written:', errors, 'Fix the payload and run it again.');

  const files = specs.map(({ capability, spec }) => {
    const file = livingSpecPath(projectRoot, capability);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, renderSpec(spec));
    return path.relative(projectRoot, file).split(path.sep).join('/');
  });
  const names = specs.map((s) => s.capability);
  sendSpecs(projectRoot, warn);
  const committed = [...files, ...aidbEventFiles(projectRoot)];
  const commit = commitFiles(projectRoot, committed, `chore(gps): spec baseline ${names.join(' ')}`);
  if (!commit.ok) {
    throw new GpsError(`Wrote ${committed.join(', ')} but could not commit them: ${commit.reason}`, `Commit them by hand: ${commit.commands.join(' && ')}`);
  }
  return {
    text: `✅ Baseline committed (${commit.sha ? commit.sha.slice(0, 7) : 'no sha'}): ${names.join(', ')}.\nNext: /gps start <feature-name>`,
    data: { capabilities: names, files, sha: commit.sha },
  };
}

function amend(projectRoot, capability, { from }) {
  if (!capability || !from) throw new UsageError('amend needs <capability> and --from <file>.');
  if (!isSlug(capability)) throw new UsageError(`capability "${capability}" must be a lowercase slug (letters, digits, hyphens).`);
  if (!isSpecMode(projectRoot)) throw new GpsError('Spec mode is off (no .work/specs/).', 'Run /gps spec on.');
  const { sessionDir, configPath, config } = resolveSession(projectRoot);
  if (resolveWriteTarget(sessionDir).target === 'grill') throw new GpsError('This session has no saved grill yet.', 'Run /gps write first; the grill saves the delta.');
  let text;
  try {
    text = fs.readFileSync(from, 'utf-8').trim();
  } catch {
    throw new GpsError(`Cannot read ${from}.`, 'Write the delta to that file first.');
  }
  const current = readLivingSpecs(projectRoot).find((l) => l.capability === capability);
  const errors = validateDelta(parseDelta(text), current ? current.spec : null);
  if (errors.length > 0) throw failList(`${capability}: the delta is not valid (nothing was written):`, errors, 'Fix the file and run spec.js amend again.');

  const file = sessionDeltaPath(sessionDir, capability);
  const replaced = fs.existsSync(file);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  replaceFile(file, `${text}\n`);
  recordEvent(configPath, config, sessionDir, { event: 'spec_amended', files: [sessionPath(sessionDir, file)], detail: { capability, replaced } });
  return {
    text: `✅ Spec delta ${replaced ? 'replaced' : 'added'} for ${capability}: ${file}\nNext: spec.js coverage (every delta scenario must be named by a ticket)`,
    data: { capability, path: file, replaced },
  };
}

main({
  usage: 'spec.js [list|on|validate [--session]|coverage|map [--from <entries.json>]|baseline --from <payload>|amend <capability> --from <file>|report] [--json]',
  positionals: { min: 0, max: 2 },
  options: { from: 'string', session: 'boolean' },
  run({ positionals, options, projectRoot }) {
    const command = positionals[0] || 'list';
    if (options.from && !['baseline', 'amend', 'map'].includes(command)) throw new UsageError('--from only goes with baseline, amend or map.');
    if (positionals.length > 1 && command !== 'amend') throw new UsageError(`${command} takes no argument.`);
    if (options.session && command !== 'validate') throw new UsageError('--session only goes with validate.');
    if (command === 'list') return list(projectRoot);
    if (command === 'map') return map(projectRoot, options);
    if (command === 'on') return on(projectRoot);
    if (command === 'validate') return validate(projectRoot, options);
    if (command === 'coverage') return coverage(projectRoot);
    if (command === 'baseline') return baseline(projectRoot, options);
    if (command === 'amend') return amend(projectRoot, positionals[1], options);
    if (command === 'report') return report(projectRoot);
    throw new UsageError(`Unknown spec command "${command}".`);
  },
});
