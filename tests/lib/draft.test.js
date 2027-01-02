// tests/lib/draft.test.js — the pending draft, its fingerprint and the approval gate.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const h = require('../helpers');
const { fingerprintOf, approvalFor, readDraft } = require('../../skills/gps/scripts/lib/draft');
const { resolveSession } = require('../../skills/gps/scripts/lib/session-store');

// Any byte counts, and so do the session and the phase.
const fp = (id, target, text) => fingerprintOf(id, target, Buffer.from(text));
assert.strictEqual(fp('s', 'grill', 'a\n'), fp('s', 'grill', 'a\n'));
assert.strictEqual(new Set([
  fp('s', 'grill', 'a\n'), fp('s', 'grill', 'a\r\n'), fp('s', 'grill', 'a \n'), fp('t', 'grill', 'a\n'), fp('s', 'plan', 'a\n'),
]).size, 5);

// The gate by size; an unknown size asks.
const gated = (target, size) => approvalFor('s', target, size) !== null;
assert.deepStrictEqual(['Small (one file)', 'Standard', 'High-risk', 'Small-medium', undefined].map((s) => gated('grill', s)), [false, true, true, true, true]);
assert.deepStrictEqual(['Small', 'Standard', 'High-risk (public API)', 'Medium', undefined].map((s) => gated('plan', s)), [false, false, true, true, true]);
assert.deepStrictEqual(approvalFor('2027-01-02__x', 'grill', 'Standard'), { target: 'design', question: 'Approve the design of 2027-01-02__x?', approve: 'Approve' });
assert.strictEqual(approvalFor('2027-01-02__x', 'plan', 'High-risk').question, 'Approve the plan of 2027-01-02__x?');

const root = h.gitProject('gps-draft-');
h.ok(root, 'start.js', ['draft']);
const read = () => readDraft(root, resolveSession(root));
assert.strictEqual(read(), null, 'no payload');

// An incomplete draft is rendered without "undefined", with its problems and no approval.
const prep = h.json(root, 'write-prepare.js');
fs.writeFileSync(prep.payloadPath, '**Size:** High-risk\n\n## Notes\n\nOnly this.\n');
let draft = read();
assert.match(draft.text, /^# Session: draft[\s\S]*## Notes\n\nOnly this\.\n$/);
assert.doesNotMatch(draft.text, /undefined/);
assert.ok(draft.problems.length > 0);
assert.strictEqual(draft.approval, null);

// Complete: the text is what a save writes, and the plan's gate comes from the saved resume.
fs.writeFileSync(prep.payloadPath, `**Size:** High-risk\n\n${prep.sections.map((s) => `## ${s}\n\n${s}.\n`).join('\n')}`);
draft = read();
assert.deepStrictEqual(draft.problems, []);
assert.strictEqual(draft.approval.target, 'design');
h.ok(root, 'write-apply.js');
assert.strictEqual(fs.readFileSync(draft.targetPath, 'utf-8'), draft.text);
assert.strictEqual(read(), null, 'saved');

h.ok(root, 'plan.js');
const planPrep = h.json(root, 'write-prepare.js');
fs.writeFileSync(planPrep.payloadPath, h.planPayload(planPrep, [{ slug: 'a' }, { slug: '<bad>' }]));
draft = read();
assert.deepStrictEqual(draft.tickets.map((t) => [t.num, t.slug]), [['01', 'a'], [null, '02-<bad>']], 'a badly named ticket is still shown');
assert.match(draft.problems.join('\n'), /Invalid ticket name/);
fs.writeFileSync(planPrep.payloadPath, h.planPayload(planPrep, [{ slug: 'a' }]));
draft = read();
assert.strictEqual(draft.approval.question, `Approve the plan of ${h.currentSession(root)}?`);
h.ok(root, 'write-apply.js', ['--draft', draft.fingerprint]);
assert.strictEqual(fs.readFileSync(path.join(h.sessionDir(root), '02-plan', 'tickets', '01-a.md'), 'utf-8'), draft.tickets[0].text);

h.done('draft.test.js');
