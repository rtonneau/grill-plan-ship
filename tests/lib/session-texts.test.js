// tests/lib/session-texts.test.js — the text summary; the data is covered by tests/session-texts.test.js.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { buildSessionTexts, renderSessionTexts } = require('../../skills/gps/scripts/lib/session-texts');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gps-session-texts-'));
const empty = buildSessionTexts(dir);
assert.strictEqual(empty.currentProblem.code, 'no-work-dir');
assert.strictEqual(renderSessionTexts(empty), `${empty.currentProblem.message}\n${empty.currentProblem.hint}`);
fs.rmSync(dir, { recursive: true, force: true });

const texts = {
  sessionId: '2027-01-02__x', currentProblem: null,
  design: { state: 'saved', text: 'd' },
  specChanges: { state: 'saved', capabilities: [{ name: 'auth' }, { name: 'cart' }] },
  plan: { state: 'draft', text: 'p' }, tickets: { state: 'draft', items: [{ num: '01' }] },
  draft: { target: 'plan', fingerprint: 'abc', problems: [] },
  approval: { target: 'plan', question: 'Approve the plan of 2027-01-02__x?', approve: 'Approve' },
};
assert.strictEqual(renderSessionTexts(texts), [
  'Session: 2027-01-02__x', 'Design: saved', 'Spec changes: saved (auth, cart)', 'Plan: draft', 'Tickets: draft (1)',
  'Draft: plan abc', 'Waiting for approval: Approve the plan of 2027-01-02__x?',
].join('\n'));
assert.match(renderSessionTexts({ ...texts, draft: { ...texts.draft, problems: ['No tickets'] }, approval: null }),
  /The draft cannot be saved yet:\n- No tickets$/);

console.log('session-texts.test.js (lib): all assertions passed');
