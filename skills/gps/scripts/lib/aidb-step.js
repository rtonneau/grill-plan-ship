// skills/gps/scripts/lib/aidb-step.js
//
// The step `aidb gps record` gets for one history event. The contract is
// AIDB's docs/gps.md: a field it does not list, or a wrong value, makes it
// refuse the whole step. The resume and the deltas are read as
// `aidb gps import` reads them, so both give the same design. Apart from
// aidb.js, which stays a leaf: spec-store.js requires git.js.

const fs = require('fs');
const path = require('path');
const { toLines } = require('./guard');
const { fenceTracker } = require('./ticket-model');
const { readSessionDeltas } = require('./spec-store');

const FILL_RE = /<!--\s*gps:fill\b/;
// aidb takes these words, followed by nothing, a space or punctuation.
const SIZE_RE = /^(small|standard|high-risk)(?=$|[\s.,;:(\u2013\u2014])/i;
const SIZES = { small: 'Small', standard: 'Standard', 'high-risk': 'High-risk' };

// The text trimmed, or null when it is empty or still holds a template marker.
function filled(text) {
  const value = String(text).trim();
  return value && !FILL_RE.test(value) ? value : null;
}

// { size, design } of the saved resume, each null when the resume has none.
function readResume(sessionDir) {
  const text = fs.readFileSync(path.join(sessionDir, '01-grill', 'resume.md'), 'utf-8');
  const fence = fenceTracker();
  const reason = [];
  let title = null;
  let size = null;
  let approach = false;
  for (const line of toLines(text)) {
    const code = fence.inCode(line);
    if (!code && line.startsWith('## ')) approach = line.trimEnd() === '## Architecture & Approach';
    else if (approach) reason.push(line);
    else if (!code && line.startsWith('# Session:')) title = filled(line.slice('# Session:'.length));
    else if (!code && line.startsWith('**Size:**')) size = filled(line.slice('**Size:**'.length));
  }
  const word = size && size.match(SIZE_RE);
  const why = filled(reason.join('\n'));
  return {
    size: word ? SIZES[word[1].toLowerCase()] + size.slice(word[1].length) : null,
    design: title && why ? { title, reason: why } : null,
  };
}

const names = (values) => values.map(filled).filter(Boolean);

// The requirement names one delta changes.
const specChange = ({ capability, delta }) => ({
  capability,
  added: names(delta.added.map((r) => r.name)),
  modified: names(delta.modified.map((r) => r.name)),
  removed: names(delta.removed.map((r) => r.name)),
  renamed: delta.renamed.filter(({ from, to }) => filled(from) && filled(to)),
});

// `entry` is the saved history event; its files and backfilled flag stay out.
function buildStep(sessionDir, config, entry) {
  const step = {
    schemaVersion: 1,
    session: config.session_id || path.basename(sessionDir),
    event: entry.event,
    at: entry.at,
    phase: entry.phase,
  };
  if (entry.detail) step.detail = entry.detail;

  if (entry.event === 'grill_written') {
    const { size, design } = readResume(sessionDir);
    if (size) step.size = size;
    if (design) step.design = design;
  }
  let deltas = [];
  if (entry.event === 'grill_written' || entry.event === 'spec_merged') {
    deltas = readSessionDeltas(sessionDir);
  } else if (entry.event === 'spec_amended') {
    deltas = readSessionDeltas(sessionDir).filter((d) => entry.detail && d.capability === entry.detail.capability);
  }
  if (deltas.length > 0) step.spec = deltas.map(specChange);
  return step;
}

module.exports = { buildStep };
