const assert = require('assert');
const h = require('../helpers');
const { ROLES } = require('../../skills/gps/scripts/lib/host-dispatch');
const { buildPrompt, subject, scratchDirOf, assertReviewBase } = require('../../skills/gps/scripts/lib/role-brief');

const root = h.gitProject();
h.shipReady(root, 'brief', [{ slug: 'toggle', model: 'fast', effort: 'low' }]);
const id = h.currentSession(root);
const dir = h.sessionDir(root);

assert.throws(() => subject('implementer', ROLES.implementer, '1', id, dir), /no workspace yet/);
h.ok(root, 'ticket-start.js', ['1']);
const about = subject('implementer', ROLES.implementer, '1', id, dir);
assert.deepStrictEqual([about.id, about.model, about.effort], ['01-toggle', 'fast', 'low']);
const prompt = buildPrompt('implementer', { ...about.vars, projectRoot: root, scratchDir: 'scratch', base: undefined });
assert.match(prompt, /# GPS implementer: ticket 01 \(toggle\)/);
assert.ok(prompt.includes(about.vars.commitLogPath));
assert.doesNotMatch(prompt, /\{\{/);

// Lean rules reach every implementer child (decision 0022).
for (const rule of [/Smallest complete change/, /reuse what this codebase already has/, /never a new one for a few lines/,
  /the Acceptance Criteria win/, /one small test or self-check/, /`shortcut: <the limit>, <when to upgrade>`/,
  /Never cut: validation at trust boundaries/]) assert.match(prompt, rule);
const fs = require('fs');
const path = require('path');
for (const role of ['reviewer', 'branch-reviewer']) {
  const brief = fs.readFileSync(path.join(__dirname, '../../skills/gps/assets', `role-${role}.md`), 'utf8');
  assert.match(brief, /Report at P3 any code that no Acceptance Criterion needs/, `role-${role}.md has the scope check`);
  assert.match(brief, /This is a scope finding, not a style finding\./);
  assert.match(brief, /Avoid speculative or style-only findings/);
}

assert.strictEqual(scratchDirOf('s', {}), '.scratch/tests/s');
assert.strictEqual(scratchDirOf('s', { scratch_dir: 'x' }), 'x');
assertReviewBase(root, h.git(root, 'rev-parse', 'HEAD'));
assert.throws(() => assertReviewBase(root, '0'.repeat(40)), /not an available commit/);

console.log('lib/role-brief.test.js: all assertions passed');
