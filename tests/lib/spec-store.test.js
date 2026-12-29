// tests/lib/spec-store.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const h = require('../helpers');
const { isTestFile, tracedKeys, deltaCoverage, isSpecMode, readLivingSpecs, readTraceGaps } = require('../../skills/gps/scripts/lib/spec-store');

const root = h.gitProject('gps-spec-store-');
assert.strictEqual(isSpecMode(root), false);
assert.deepStrictEqual(readLivingSpecs(root), []);

// A trace ends the line or is followed by a closer; a longer name is another scenario.
fs.writeFileSync(path.join(root, 'a.js'), '/* scenario: auth/Login */\n// scenario: auth/Logout now\n');
h.git(root, 'add', 'a.js');
assert.deepStrictEqual([...tracedKeys(root, ['auth/Login', 'auth/Logout', 'auth/Other'])], ['auth/Login']);
assert.strictEqual(tracedKeys(root, []).size, 0);

// No session files: nothing to cover.
assert.deepStrictEqual(deltaCoverage(h.tempProject()), { deltas: [], uncovered: [] });

// A scenario is named only by a backtick span whose trimmed content equals "<capability>/<scenario>", case-sensitive:
// a longer name does not cover a shorter one, nor words or another case around it.
{
  const session = h.tempProject();
  const write = (rel, text) => {
    fs.mkdirSync(path.dirname(path.join(session, rel)), { recursive: true });
    fs.writeFileSync(path.join(session, rel), text);
  };
  const step = '\n- WHEN w\n- THEN t\n';
  write('01-grill/spec/auth.md', `## MODIFIED Requirements\n\n### Requirement: Sign in\nIt SHALL work.\n\n#### Scenario: Valid${step}\n#### Scenario: Valid login${step}\n#### Scenario: Lockout${step}\n#### Scenario: Logged${step}`);
  write('02-plan/tickets/01-a.md', '# Ticket 01: a\n\n**Acceptance Criteria:**\n- [ ] `auth/Valid login holds` and auth/Valid login in plain text\n- [ ] `  auth/Lockout ` is written, but `auth/logged` has another case\n\n**Notes:**\n\nSee `auth/Valid` and `auth/Logged`.\n');
  write('02-plan/tickets/02-b.md', '# Ticket 02: b\n\n**Acceptance Criteria:**\n- [ ] `auth/Valid login`, then auth/Valid and `foo` `auth/Logged` x/a\n');
  const { uncovered, deltas } = deltaCoverage(session);
  assert.deepStrictEqual(uncovered, ['auth/Valid']);
  const named = Object.fromEntries(deltas[0].scenarios.map((s) => [s.name, s.tickets.map((x) => x.num)]));
  assert.deepStrictEqual(named, { Valid: [], 'Valid login': ['02'], Lockout: ['01'], Logged: ['02'] });
}

// Trace gaps: only "- cap/scenario — reason — evidence" lines, CRLF or not; no file, no entries.
{
  const project = h.tempProject();
  assert.deepStrictEqual(readTraceGaps(project), []);
  fs.mkdirSync(path.join(project, '.work', 'specs'), { recursive: true });
  fs.writeFileSync(path.join(project, '.work', 'specs', 'TRACE-GAPS.md'), [
    '# Trace gaps', '', '`- <capability>/<Scenario name> — <lab | window> — <evidence that would prove it>`', '## Gaps',
    '- stage-frame/Restore question at connect — lab — a real stage connected with a saved frame',
    '- auth/Login - lab - hyphens instead of em dashes', '- auth/Login — Lab window — reason is not one word', '- no capability — lab — x', '- auth/Login — lab',
    '- ui/Close — window — a window — closed by hand',
  ].join('\r\n'));
  assert.deepStrictEqual(readTraceGaps(project), [
    { capability: 'stage-frame', scenario: 'Restore question at connect', reason: 'lab', evidence: 'a real stage connected with a saved frame' },
    { capability: 'ui', scenario: 'Close', reason: 'window', evidence: 'a window — closed by hand' },
  ]);
}

assert.deepStrictEqual(['tests/a.js', 'a/test/b.js', 'x/__tests__/y.js', 'a.test.js', 'a.spec.ts', 'a_test.go', 'src/latest/a.js', 'contest.js'].map(isTestFile), [true, true, true, true, true, true, false, false]);

console.log('spec-store.test.js: all assertions passed');
