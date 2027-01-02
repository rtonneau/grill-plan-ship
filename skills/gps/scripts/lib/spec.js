// skills/gps/scripts/lib/spec.js
//
// Living specs and the deltas that change them, as plain data. No file I/O.
//
// A living spec is markdown:
//
//   # <Title>
//   ## Purpose
//   <text>
//   ## Requirements
//   ### Requirement: <name>
//   <body text; must contain SHALL or MUST>
//   #### Scenario: <name>
//   - WHEN ...
//   - THEN ...
//
// A delta (what one change does to a spec) has the sections "## Purpose",
// "## ADDED Requirements", "## MODIFIED Requirements" (full requirement
// blocks), "## REMOVED Requirements" (a "### Requirement: <name>" whose body
// is the reason) and "## RENAMED Requirements" ("- FROM: <name>" then
// "- TO: <name>" pairs). An optional "# <Title>" names a new capability.
//
// Parsing never throws: what it cannot place is recorded in `problems`, and
// validateSpec / validateDelta report those along with every other problem.
// Requirement identity is its trimmed name. A delta is applied in the order
// RENAMED, REMOVED, MODIFIED, ADDED; MODIFIED and REMOVED name a requirement
// as it is after RENAMED, and validation walks the same order.

const { fenceTracker } = require('./ticket-model');
const { toLines } = require('./guard');

const TITLE_RE = /^# (.+?)\s*$/;
const SECTION_RE = /^## (.+?)\s*$/;
const REQUIREMENT_RE = /^### Requirement:\s*(.*?)\s*$/;
const SCENARIO_RE = /^#### Scenario:\s*(.*?)\s*$/;
const BULLET_RE = /^\s*[-*]\s+(\S.*?)\s*$/;
const RENAME_RE = /^\s*[-*]\s*(FROM|TO):\s*(.+?)\s*$/;
const DELTA_SECTION_RE = /^(ADDED|MODIFIED|REMOVED|RENAMED) Requirements$/;

// Title, then one { heading, lines } per "## " heading; headings inside
// fenced code are content. Text between the title and the first section
// is a problem, not silently dropped.
function splitSections(text, problems) {
  let title = null;
  const sections = [];
  let current = null;
  const fence = fenceTracker();

  for (const line of toLines(text)) {
    const code = fence.inCode(line);
    const section = !code && line.match(SECTION_RE);
    const heading = !code && !current && title === null && line.match(TITLE_RE);
    if (section) {
      current = { heading: section[1], lines: [] };
      sections.push(current);
    } else if (heading) {
      title = heading[1];
    } else if (current) {
      current.lines.push(line);
    } else if (line.trim()) {
      problems.push('text before the first "## " section');
    }
  }
  return { title, sections };
}

// "### Requirement:" blocks with their "#### Scenario:" bullets.
function parseRequirements(lines, where, problems) {
  const requirements = [];
  let req = null;
  let scenario = null;
  let text = [];
  const fence = fenceTracker();

  const finish = () => {
    if (req) req.text = text.join('\n').trim();
    text = [];
  };

  for (const line of lines) {
    const code = fence.inCode(line);
    const newReq = !code && line.match(REQUIREMENT_RE);
    const newScenario = !code && line.match(SCENARIO_RE);
    if (newReq) {
      finish();
      req = { name: newReq[1], text: '', scenarios: [] };
      scenario = null;
      requirements.push(req);
    } else if (newScenario && req) {
      scenario = { name: newScenario[1], steps: [] };
      req.scenarios.push(scenario);
    } else if (scenario) {
      const bullet = !code && line.match(BULLET_RE);
      if (bullet) scenario.steps.push(bullet[1]);
      else if (line.trim()) problems.push(`${where}: scenario "${scenario.name}" has text that is not a "- " bullet`);
    } else if (req) {
      text.push(line);
    } else if (line.trim()) {
      problems.push(`${where}: text before the first "### Requirement:" heading`);
    }
  }
  finish();
  return requirements;
}

function parseRenames(lines, problems) {
  const renamed = [];
  let from = null;
  const clean = (value) => value.replace(/^`+|`+$/g, '').replace(/^###\s*Requirement:\s*/, '').trim();
  for (const line of lines) {
    const m = line.match(RENAME_RE);
    if (m && m[1] === 'FROM') {
      if (from !== null) problems.push(`RENAMED: FROM "${from}" has no TO`);
      from = clean(m[2]);
    } else if (m && from !== null) {
      renamed.push({ from, to: clean(m[2]) });
      from = null;
    } else if (line.trim()) {
      problems.push(`RENAMED: unexpected line "${line.trim()}" (expected "- FROM: <name>" then "- TO: <name>")`);
    }
  }
  if (from !== null) problems.push(`RENAMED: FROM "${from}" has no TO`);
  return renamed;
}

const joinText = (lines) => lines.join('\n').trim();

function parseSpec(text) {
  const problems = [];
  const { title, sections } = splitSections(text, problems);
  const spec = {
    title: title || '', purpose: null, requirements: [], problems,
  };
  const purpose = [];
  for (const { heading, lines } of sections) {
    if (heading === 'Purpose') purpose.push(...lines);
    else if (heading === 'Requirements') spec.requirements.push(...parseRequirements(lines, 'Requirements', problems));
    else problems.push(`unknown section "## ${heading}"`);
  }
  spec.purpose = joinText(purpose) || null;
  return spec;
}

function parseDelta(text) {
  const problems = [];
  const { title, sections } = splitSections(text, problems);
  const delta = {
    title, purpose: null, added: [], modified: [], removed: [], renamed: [], problems,
  };
  const purpose = [];
  for (const { heading, lines } of sections) {
    const kind = (heading.match(DELTA_SECTION_RE) || [])[1];
    if (heading === 'Purpose') purpose.push(...lines);
    else if (kind === 'ADDED') delta.added.push(...parseRequirements(lines, heading, problems));
    else if (kind === 'MODIFIED') delta.modified.push(...parseRequirements(lines, heading, problems));
    else if (kind === 'REMOVED') {
      for (const r of parseRequirements(lines, heading, problems)) delta.removed.push({ name: r.name, reason: r.text });
    } else if (kind === 'RENAMED') delta.renamed.push(...parseRenames(lines, problems));
    else problems.push(`unknown section "## ${heading}"`);
  }
  delta.purpose = joinText(purpose) || null;
  return delta;
}

function validateRequirement(req, where, errors) {
  if (!req.name) errors.push(`${where}: a requirement has no name`);
  const label = `${where} "${req.name}"`;
  if (!/\b(SHALL|MUST)\b/.test(req.text)) errors.push(`${label}: the text needs SHALL or MUST`);
  if (req.scenarios.length === 0) errors.push(`${label}: no scenario`);
  for (const scenario of req.scenarios) {
    const sLabel = `${label}, scenario "${scenario.name}"`;
    if (!scenario.name) errors.push(`${label}: a scenario has no name`);
    if (!scenario.steps.some((s) => /\bWHEN\b/.test(s))) errors.push(`${sLabel}: no WHEN bullet`);
    if (!scenario.steps.some((s) => /\bTHEN\b/.test(s))) errors.push(`${sLabel}: no THEN bullet`);
  }
}

// A list of problems (empty when the spec is valid), every one found.
function validateSpec(spec) {
  const errors = [...(spec.problems || [])];
  if (!spec.title) errors.push('missing "# <Title>" heading');
  if (!spec.purpose) errors.push('missing "## Purpose" section');
  if (spec.requirements.length === 0) errors.push('no "### Requirement:" under "## Requirements"');
  const seen = new Set();
  const reported = new Set();
  for (const req of spec.requirements) {
    if (seen.has(req.name) && !reported.has(req.name)) {
      errors.push(`duplicate requirement "${req.name}"`);
      reported.add(req.name);
    }
    seen.add(req.name);
    validateRequirement(req, 'requirement', errors);
  }
  return errors;
}

// Walks the delta's sections in merge order over the set of requirement
// names, so each check sees the names as merging would. A name removed
// earlier in the delta may be added again.
function validateDelta(delta, livingSpec) {
  const errors = [...(delta.problems || [])];
  const names = new Set((livingSpec ? livingSpec.requirements : []).map((r) => r.name));
  const exists = (name, where) => {
    if (names.has(name)) return true;
    errors.push(`${where} "${name}": no such requirement${livingSpec ? '' : ' (this is a new capability)'}`);
    return false;
  };

  if (!livingSpec) {
    if (!delta.purpose) errors.push('a new capability needs a "## Purpose" section');
    if (delta.added.length === 0) errors.push('a new capability needs at least one ADDED requirement');
  }
  if (!delta.purpose && delta.added.length + delta.modified.length + delta.removed.length + delta.renamed.length === 0) {
    errors.push('the delta changes nothing');
  }

  for (const { from, to } of delta.renamed) {
    if (!from || !to) errors.push('RENAMED: FROM and TO both need a name');
    else if (exists(from, 'RENAMED FROM')) {
      if (names.has(to)) errors.push(`RENAMED TO "${to}": a requirement with that name already exists`);
      names.delete(from);
      names.add(to);
    }
  }
  for (const { name, reason } of delta.removed) {
    if (exists(name, 'REMOVED')) names.delete(name);
    if (!reason) errors.push(`REMOVED "${name}": give the reason`);
  }
  const modified = new Set();
  for (const req of delta.modified) {
    if (modified.has(req.name)) errors.push(`MODIFIED "${req.name}": named twice`);
    modified.add(req.name);
    exists(req.name, 'MODIFIED');
    validateRequirement(req, 'MODIFIED', errors);
  }
  for (const req of delta.added) {
    if (names.has(req.name)) errors.push(`ADDED "${req.name}": a requirement with that name already exists`);
    names.add(req.name);
    validateRequirement(req, 'ADDED', errors);
  }
  return errors;
}

const clone = (value) => JSON.parse(JSON.stringify(value));

// The spec after the delta, as a new object, or null when no requirement is
// left. Expects a delta that validated: a name it cannot find is skipped,
// never an error. A new capability takes delta.title (renderSpec and
// validateSpec want one; the caller sets it when the delta has none).
function mergeDelta(livingSpec, delta) {
  const base = livingSpec
    ? clone(livingSpec)
    : { title: delta.title || '', purpose: null, requirements: [], problems: [] };
  let requirements = base.requirements;
  for (const { from, to } of delta.renamed) {
    const req = requirements.find((r) => r.name === from);
    if (req) req.name = to;
  }
  const removed = new Set(delta.removed.map((r) => r.name));
  requirements = requirements.filter((r) => !removed.has(r.name));
  for (const mod of clone(delta.modified)) {
    const at = requirements.findIndex((r) => r.name === mod.name);
    if (at !== -1) requirements[at] = mod;
  }
  requirements.push(...clone(delta.added));
  if (requirements.length === 0) return null;
  return { ...base, purpose: delta.purpose || base.purpose, requirements };
}

// A requirement's markdown without its heading: the text, then its scenarios.
function requirementText(req) {
  const out = req.text ? [req.text] : [];
  for (const scenario of req.scenarios) {
    out.push(`#### Scenario: ${scenario.name}`);
    if (scenario.steps.length > 0) out.push(scenario.steps.map((s) => `- ${s}`).join('\n'));
  }
  return out.join('\n\n');
}

// Canonical markdown: one blank line between blocks, one final newline.
function renderSpec(spec) {
  const out = [`# ${spec.title}`];
  if (spec.purpose) out.push('## Purpose', spec.purpose);
  if (spec.requirements.length > 0) out.push('## Requirements');
  for (const req of spec.requirements) {
    out.push(`### Requirement: ${req.name}`);
    const text = requirementText(req);
    if (text) out.push(text);
  }
  return `${out.join('\n\n')}\n`;
}

// How many requirements a delta adds, modifies, removes and renames.
const deltaCounts = (delta) => ({
  added: delta.added.length, modified: delta.modified.length, removed: delta.removed.length, renamed: delta.renamed.length,
});

const describeCounts = (c) => `+${c.added} ~${c.modified} -${c.removed} →${c.renamed}`;

// True when the spec already shows what the delta did: a merge that wrote the
// spec but never got recorded. Changed requirements are compared by content,
// so another change to the same one is not mistaken for it. A missing spec
// stands for a merge that left no requirement.
function deltaApplied(delta, livingSpec) {
  if (!livingSpec) return delta.added.length + delta.modified.length + delta.renamed.length === 0;
  const byName = new Map(livingSpec.requirements.map((r) => [r.name, r]));
  const readded = new Set(delta.added.map((r) => r.name));
  return (!delta.purpose || delta.purpose === livingSpec.purpose)
    && delta.renamed.every(({ from, to }) => byName.has(to) && (readded.has(from) || !byName.has(from)))
    && delta.removed.every(({ name }) => readded.has(name) || !byName.has(name))
    && [...delta.modified, ...delta.added].every((r) => JSON.stringify(byName.get(r.name)) === JSON.stringify(r));
}

const titleOfCapability = (capability) => capability.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

// What merging the session's deltas does to the living specs, nothing written.
//   livings: [{ capability, text, spec }]    deltas: [{ capability, delta }]
// Returns { errors: ['<capability>: <problem>'], writes: [{ capability, text }] }:
// `text` is the new spec.md, or null when no requirement is left (delete it).
// A delta the spec already shows (deltaApplied) writes nothing; one that fits
// neither the spec nor its result is an error. A new capability without a
// "# Title" is titled from its name.
function planMerge(livings, deltas) {
  const errors = [];
  const writes = [];
  for (const { capability, delta } of deltas) {
    const living = livings.find((l) => l.capability === capability);
    const spec = living ? living.spec : null;
    const problems = validateDelta(delta, spec);
    if (problems.length > 0) {
      if (!deltaApplied(delta, spec)) errors.push(...problems.map((p) => `${capability}: ${p}`));
      continue;
    }
    const merged = mergeDelta(spec, { ...delta, title: delta.title || titleOfCapability(capability) });
    const text = merged ? renderSpec(merged) : null;
    if (text !== (living ? living.text : null)) writes.push({ capability, text });
  }
  return { errors, writes };
}

module.exports = {
  parseSpec, parseDelta, validateSpec, validateDelta, mergeDelta, requirementText, renderSpec, deltaCounts, describeCounts, planMerge,
};
