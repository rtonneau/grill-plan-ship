// tests/session-texts.test.js — session-texts.js, the design and plan texts for outside tools.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const h = require('./helpers');

const read = (root) => h.json(root, 'session-texts.js');
const states = (d) => [d.design, d.specChanges, d.plan, d.tickets].map((x) => x.state);
const resume = (root) => path.join(h.sessionDir(root), '01-grill', 'resume.md');
const grillPayload = (prep, size, tail = '', body = (s) => `${s}.`) => `**Size:** ${size}\n\n${prep.sections.map((s) => `## ${s}\n\n${body(s)}\n`).join('\n')}${tail}`;
const MARKS = /gps:fill|^--- (ticket|spec): /m;
const textsOf = (d) => [d.design.text, d.plan.text, ...d.tickets.items.map((t) => t.text),
  ...d.specChanges.capabilities.flatMap((c) => [...c.added, ...c.modified].map((r) => r.text))].filter(Boolean);

function assertNone(data, code) {
  assert.deepStrictEqual(states(data), ['none', 'none', 'none', 'none']);
  assert.deepStrictEqual([data.sessionId, data.draft, data.approval, data.design.text, data.plan.text], [null, null, null, null, null]);
  assert.deepStrictEqual([data.specChanges.capabilities, data.tickets.items], [[], []]);
  assert.strictEqual(data.currentProblem.code, code);
  assert.ok(data.currentProblem.message && data.currentProblem.hint);
}

{
  // High-risk, from nothing to a saved plan. The command never changes anything.
  const root = h.gitProject('gps-texts-');
  assertNone(read(root), 'no-work-dir');
  h.ok(root, 'start.js', ['texts']);
  const id = h.currentSession(root);
  const started = read(root);
  assert.deepStrictEqual(Object.keys(started), ['schemaVersion', 'gpsVersion', 'sessionId', 'currentProblem', 'design', 'specChanges', 'plan', 'tickets', 'draft', 'approval']);
  assert.strictEqual(started.schemaVersion, 1);
  assert.deepStrictEqual([started.sessionId, started.currentProblem, started.draft, started.approval], [id, null, null, null]);
  assert.deepStrictEqual(states(started), ['none', 'none', 'none', 'none'], 'the template is not a design');

  // An unfilled skeleton: shown without markers, with problems and no approval.
  const prep = h.json(root, 'write-prepare.js');
  fs.writeFileSync(prep.payloadPath, prep.skeleton);
  const unfilled = read(root);
  assert.strictEqual(unfilled.design.state, 'draft');
  for (const text of textsOf(unfilled)) assert.doesNotMatch(text, MARKS);
  assert.ok(unfilled.draft.problems.length > 0);
  assert.strictEqual(unfilled.approval, null);

  // A design that waits: same verdict as write-apply.js --check. A fenced separator is content.
  fs.writeFileSync(prep.payloadPath, grillPayload(prep, 'High-risk', '', (s) => (s === 'Notes' ? '```\n--- ticket: 01-x ---\n```' : `${s}.`)));
  const before = h.snapshot(root);
  const waiting = read(root);
  const text = h.ok(root, 'session-texts.js').out;
  const check = h.json(root, 'write-apply.js', ['--check']);
  assert.deepStrictEqual(h.snapshot(root), before, 'nothing changed');
  assert.deepStrictEqual(states(waiting), ['draft', 'draft', 'none', 'none']);
  assert.deepStrictEqual(waiting.draft, { target: 'design', fingerprint: check.fingerprint, problems: [] });
  assert.deepStrictEqual(waiting.approval, { target: 'design', question: `Approve the design of ${id}?`, approve: 'Approve' });
  assert.deepStrictEqual(waiting.approval, check.approval);
  assert.match(waiting.design.text, /--- ticket: 01-x ---/);
  assert.match(text, /^Design: draft$/m);
  assert.ok(text.includes(waiting.draft.fingerprint) && text.includes(waiting.approval.question));

  // Any change of the payload changes the fingerprint, also one that no text shows.
  fs.appendFileSync(prep.payloadPath, '\n');
  const touched = read(root);
  assert.strictEqual(touched.design.text, waiting.design.text);
  assert.notStrictEqual(touched.draft.fingerprint, waiting.draft.fingerprint);

  // Saved with that fingerprint: the same text.
  h.ok(root, 'write-apply.js', ['--draft', touched.draft.fingerprint]);
  const saved = read(root);
  assert.deepStrictEqual(states(saved), ['saved', 'saved', 'none', 'none']);
  assert.strictEqual(saved.design.text, waiting.design.text);
  assert.strictEqual(saved.design.text, fs.readFileSync(resume(root), 'utf-8'));
  assert.deepStrictEqual([saved.draft, saved.approval], [null, null]);

  // The plan, started, drafted and saved.
  h.ok(root, 'plan.js');
  assert.deepStrictEqual(states(read(root)), ['saved', 'saved', 'none', 'none'], 'the plan template is not a plan');
  const planPrep = h.json(root, 'write-prepare.js');
  // The blocks are in the wrong order: a draft lists its tickets in execution order, as once saved.
  const [head, first, second] = h.planPayload(planPrep, [{ slug: 'a', model: 'fast' }, { slug: 'b' }]).split(/^(?=--- ticket: )/m);
  assert.match(second, /^--- ticket: 02-b/);
  fs.writeFileSync(planPrep.payloadPath, `${head}${second.trimEnd()}\n\n${first}`);
  const planned = read(root);
  assert.deepStrictEqual(states(planned), ['saved', 'saved', 'draft', 'draft']);
  assert.deepStrictEqual(planned.approval, { target: 'plan', question: `Approve the plan of ${id}?`, approve: 'Approve' });
  assert.deepStrictEqual(planned.tickets.items.map((t) => [t.num, t.slug]), [['01', 'a'], ['02', 'b']]);
  assert.match(planned.tickets.items[0].text, /^# Ticket 01: a\n\n\*\*Model:\*\* fast/);
  for (const t of textsOf({ ...planned, design: { text: null } })) assert.doesNotMatch(t, MARKS);
  h.ok(root, 'write-apply.js', ['--draft', planned.draft.fingerprint]);
  const done = read(root);
  assert.deepStrictEqual(states(done), ['saved', 'saved', 'saved', 'saved']);
  assert.deepStrictEqual([done.plan.text, done.tickets.items], [planned.plan.text, planned.tickets.items]);
  assert.deepStrictEqual([done.draft, done.approval], [null, null]);

  // Broken or absent sessions.
  const config = fs.readFileSync(h.configPath(root), 'utf-8');
  const configPath = h.configPath(root);
  fs.writeFileSync(configPath, '{ broken');
  h.assertFails(h.run(root, 'session-texts.js', ['--json']), 1);
  fs.writeFileSync(configPath, JSON.stringify({ ...JSON.parse(config), finished_at: '2027-01-02T00:00:00.000Z' }));
  assertNone(read(root), 'finished-session');
  const pointer = path.join(h.sessionsDir(root), '.current-session');
  fs.writeFileSync(pointer, '2027-01-01__gone');
  assertNone(read(root), 'missing-session');
  fs.rmSync(pointer);
  fs.writeFileSync(configPath, config);
  assertNone(read(root), 'no-pointer');

  // No pointer, but one unfinished session owns the branch: reported, and the pointer stays absent.
  fs.writeFileSync(configPath, JSON.stringify({ ...JSON.parse(config), git: { branch: 'main' } }));
  const owned = h.snapshot(root);
  assert.strictEqual(read(root).sessionId, id);
  assert.deepStrictEqual(h.snapshot(root), owned);
  assert.ok(!fs.existsSync(pointer));
}

{
  // The gate by size: a Small design and a Standard plan have none.
  const root = h.gitProject('gps-texts-size-');
  h.ok(root, 'start.js', ['sized']);
  const prep = h.json(root, 'write-prepare.js');
  fs.writeFileSync(prep.payloadPath, grillPayload(prep, 'Small (one file)'));
  const small = read(root);
  assert.deepStrictEqual([small.design.state, small.draft.problems, small.approval], ['draft', [], null]);
  fs.writeFileSync(prep.payloadPath, grillPayload(prep, 'Standard'));
  assert.ok(read(root).approval);
  h.ok(root, 'write-apply.js');
  h.ok(root, 'plan.js');
  const planPrep = h.json(root, 'write-prepare.js');
  fs.writeFileSync(planPrep.payloadPath, h.planPayload(planPrep, [{ slug: 'a' }]));
  const plan = read(root);
  assert.deepStrictEqual([plan.plan.state, plan.draft.problems, plan.approval], ['draft', [], null]);
  fs.mkdirSync(path.join(root, 'empty', '.work', 'sessions'), { recursive: true });
  assertNone(read(path.join(root, 'empty')), 'no-sessions');
}

{
  // Spec changes, from the draft and from the saved delta.
  const requirement = (name, text = 'It SHALL work.') => `### Requirement: ${name}\n${text}\n\n#### Scenario: ${name} works\n- WHEN used\n- THEN it works\n`;
  const root = h.gitProject('gps-texts-spec-');
  fs.mkdirSync(path.join(root, '.work', 'specs', 'auth'), { recursive: true });
  fs.writeFileSync(path.join(root, '.work', 'specs', 'auth', 'spec.md'),
    `# Auth\n\n## Purpose\n\nSign in.\n\n## Requirements\n\n${['One', 'Two', 'Three'].map((n) => requirement(n)).join('\n')}`);
  h.ok(root, 'start.js', ['specced']);
  const prep = h.json(root, 'write-prepare.js');
  fs.writeFileSync(prep.payloadPath, prep.skeleton);
  for (const text of textsOf(read(root))) assert.doesNotMatch(text, MARKS);
  fs.writeFileSync(prep.payloadPath, grillPayload(prep, 'Standard', `
--- spec: cart ---
## Purpose

Shop.

## ADDED Requirements

${requirement('Add')}
--- spec: auth ---
## RENAMED Requirements

- FROM: One
- TO: Uno

## REMOVED Requirements

### Requirement: Two
Not needed.

## MODIFIED Requirements

${requirement('Three', 'It MUST work.')}`));
  // Written cart first: listed by name, as once saved.
  const draft = read(root);
  assert.deepStrictEqual(draft.draft.problems, []);
  const body = (name, text) => `${text}\n\n#### Scenario: ${name} works\n\n- WHEN used\n- THEN it works`;
  const capabilities = [
    { name: 'auth', purpose: null, added: [], modified: [{ name: 'Three', text: body('Three', 'It MUST work.') }], removed: [{ name: 'Two', reason: 'Not needed.' }], renamed: [{ from: 'One', to: 'Uno' }] },
    { name: 'cart', purpose: 'Shop.', added: [{ name: 'Add', text: body('Add', 'It SHALL work.') }], modified: [], removed: [], renamed: [] },
  ];
  assert.deepStrictEqual(draft.specChanges, { state: 'draft', capabilities });
  assert.doesNotMatch(draft.design.text, MARKS);
  h.ok(root, 'write-apply.js');
  assert.deepStrictEqual(read(root).specChanges, { state: 'saved', capabilities });
}

h.done('session-texts.test.js');
