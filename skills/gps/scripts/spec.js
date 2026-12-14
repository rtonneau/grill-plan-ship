#!/usr/bin/env node

/**
 * spec.js [list] [--json]                       capabilities, requirement and scenario counts, traced scenarios
 * spec.js on [--json]                           turn spec mode on (creates .work/specs/)
 * spec.js validate [--session] [--json]         check the living specs (and the session's delta)
 * spec.js coverage [--json]                     which tickets name each delta scenario
 * spec.js baseline --from <payload> [--json]    write and commit the first living specs of an existing area
 * spec.js map [--json]                         signals for mapping an existing area (writes nothing): capabilities, directories, seeds, Ideas
 * spec.js amend <capability> --from <file>      replace (or add) the session's delta for a capability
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
const { main } = require('./lib/cli');
const { GpsError, UsageError, isSlug, toLines, replaceFile } = require('./lib/guard');
const { parseSpec, parseDelta, validateSpec, validateDelta, renderSpec } = require('./lib/spec');
const { commitFiles } = require('./lib/git');
const { resolveSession } = require('./lib/session-store');
const { resolveWriteTarget } = require('./lib/write-target');
const { recordEvent, sessionPath } = require('./lib/history');
const {
  specsDir, livingSpecPath, isSpecMode, readLivingSpecs, sessionDeltaPath, readSessionDeltas, traceKey, tracedKeys, deltaCoverage, areaSignals, pendingSeedSlugs, openIdeaNames,
} = require('./lib/spec-store');

const MARKER_RE = /^--- spec: (.+?) ---\s*$/;
const DELTA_SYNTAX_RE = /^## (ADDED|MODIFIED|REMOVED|RENAMED) Requirements\s*$/m;

const failList = (headline, errors, hint) => new GpsError(`${headline}\n${errors.map((e) => `  - ${e}`).join('\n')}`, hint);

function list(projectRoot) {
  if (!isSpecMode(projectRoot)) {
    return { text: 'Spec mode is off (no .work/specs/).\nNext: /gps spec on', data: { enabled: false, capabilities: [] } };
  }
  const living = readLivingSpecs(projectRoot);
  const keys = living.flatMap(({ capability, spec }) => spec.requirements.flatMap((r) => r.scenarios.map((s) => traceKey(capability, s.name))));
  const traced = tracedKeys(projectRoot, keys);
  const capabilities = living.map(({ capability, spec }) => ({
    capability,
    title: spec.title,
    requirements: spec.requirements.length,
    scenarios: spec.requirements.flatMap((r) => r.scenarios.map((s) => ({ name: s.name, traced: traced.has(traceKey(capability, s.name)) }))),
  }));
  const lines = [`Spec mode: on (${capabilities.length} ${capabilities.length === 1 ? 'capability' : 'capabilities'})`];
  for (const c of capabilities) {
    lines.push(`- ${c.capability}: ${c.requirements} requirements, ${c.scenarios.length} scenarios`);
    for (const s of c.scenarios) lines.push(`  - ${s.traced ? 'traced' : 'untraced'}: ${s.name}`);
  }
  if (capabilities.length === 0) lines.push('Next: /gps spec baseline (describe the area already built), or /gps start <feature-name>.');
  return { text: lines.join('\n'), data: { enabled: true, capabilities } };
}

// Read-only signals for mapping an existing area: the agent explores, then writes the map.
function map(projectRoot) {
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

function on(projectRoot) {
  const dir = specsDir(projectRoot);
  if (fs.existsSync(dir)) return { text: 'Spec mode is already on (.work/specs/ exists).', data: { enabled: true, created: false } };
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, '.gitkeep'), '');
  return { text: '✅ Spec mode on: created .work/specs/.\nNext: /gps spec baseline, or /gps start <feature-name>.', data: { enabled: true, created: true } };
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
  const commit = commitFiles(projectRoot, files, `chore(gps): spec baseline ${names.join(' ')}`);
  if (!commit.ok) {
    throw new GpsError(`Wrote ${files.join(', ')} but could not commit them: ${commit.reason}`, `Commit them by hand: ${commit.commands.join(' && ')}`);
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
  usage: 'spec.js [list|on|validate [--session]|coverage|map|baseline --from <payload>|amend <capability> --from <file>] [--json]',
  positionals: { min: 0, max: 2 },
  options: { from: 'string', session: 'boolean' },
  run({ positionals, options, projectRoot }) {
    const command = positionals[0] || 'list';
    if (options.from && command !== 'baseline' && command !== 'amend') throw new UsageError('--from only goes with baseline or amend.');
    if (positionals.length > 1 && command !== 'amend') throw new UsageError(`${command} takes no argument.`);
    if (options.session && command !== 'validate') throw new UsageError('--session only goes with validate.');
    if (command === 'list') return list(projectRoot);
    if (command === 'map') return map(projectRoot);
    if (command === 'on') return on(projectRoot);
    if (command === 'validate') return validate(projectRoot, options);
    if (command === 'coverage') return coverage(projectRoot);
    if (command === 'baseline') return baseline(projectRoot, options);
    if (command === 'amend') return amend(projectRoot, positionals[1], options);
    throw new UsageError(`Unknown spec command "${command}".`);
  },
});
