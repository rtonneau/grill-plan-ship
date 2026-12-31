// skills/gps/scripts/lib/aidb-specs.js
//
// The living specs as `aidb gps record-specs` gets them, always the full set
// (the contract is AIDB's docs/gps.md), and the send with its warning. Apart
// from aidb.js, which stays a leaf: spec-store.js requires git.js.

const path = require('path');
const { recordSpecs } = require('./aidb');
const { renderSpec } = require('./spec');
const { readLivingSpecs, readSessionDeltas } = require('./spec-store');

// The statement and scenarios as renderSpec writes them, without the heading.
function requirementText(requirement) {
  const heading = `### Requirement: ${requirement.name}\n`;
  const text = renderSpec({ title: '', requirements: [requirement] });
  return text.slice(text.indexOf(heading) + heading.length).trim();
}

// `session` ({ sessionDir, config }) names the session that made this version
// and the renames of its delta; without it neither is sent.
function buildSpecsInput(projectRoot, session) {
  const renames = new Map((session ? readSessionDeltas(session.sessionDir) : [])
    .map(({ capability, delta }) => [capability, delta.renamed]));
  const specs = readLivingSpecs(projectRoot).map(({ capability, spec }) => {
    const renamed = renames.get(capability) || [];
    return {
      capability,
      title: spec.title,
      purpose: spec.purpose || '',
      requirements: spec.requirements.map((r) => ({ name: r.name, text: requirementText(r) })),
      ...(renamed.length > 0 && { renamed }),
    };
  });
  return {
    schemaVersion: 1,
    ...(session && { session: session.config.session_id || path.basename(session.sessionDir) }),
    specs,
  };
}

// Sends the specs when the link and spec mode are on; a failure only warns.
// False when it failed.
function sendSpecs(projectRoot, warn, session) {
  const reason = recordSpecs(projectRoot, () => buildSpecsInput(projectRoot, session));
  if (reason) warn(`Specs not stored in AIDB: ${reason}. Run /gps config --enable-aidb --step link to send them again.`);
  return !reason;
}

module.exports = { buildSpecsInput, sendSpecs };
