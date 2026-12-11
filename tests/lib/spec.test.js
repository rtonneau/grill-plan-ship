// tests/lib/spec.test.js
const assert = require('assert');
const {
  parseSpec, parseDelta, validateSpec, validateDelta, mergeDelta, renderSpec, deltaCounts, describeCounts, planMerge,
} = require('../../skills/gps/scripts/lib/spec');

const SPEC = [
  '# Login',
  '',
  '## Purpose',
  '',
  'Let a user sign in.',
  '',
  '## Requirements',
  '',
  '### Requirement: Password sign-in',
  '',
  'The system SHALL accept a valid password.',
  '',
  '#### Scenario: Good password',
  '',
  '- **WHEN** the user sends the right password',
  '- **THEN** a session starts',
  '',
  '### Requirement: Lockout',
  '',
  'The account MUST lock after five failures.',
  '',
  '#### Scenario: Five failures',
  '',
  '- **WHEN** five wrong passwords arrive',
  '- **THEN** the account locks',
  '',
].join('\n');

const req = (name, text = 'It SHALL work.', steps = ['WHEN a', 'THEN b']) => ({
  name, text, scenarios: [{ name: 's', steps }],
});
const mkSpec = (...names) => ({
  title: 'T', purpose: 'P', requirements: names.map((n) => req(n)), problems: [],
});
const mkDelta = (over = {}) => ({
  title: null, purpose: null, added: [], modified: [], removed: [], renamed: [], problems: [], ...over,
});

// parseSpec: title, purpose, requirements, scenarios
{
  const spec = parseSpec(SPEC);
  assert.strictEqual(spec.title, 'Login');
  assert.strictEqual(spec.purpose, 'Let a user sign in.');
  assert.deepStrictEqual(spec.requirements.map((r) => r.name), ['Password sign-in', 'Lockout']);
  assert.strictEqual(spec.requirements[0].text, 'The system SHALL accept a valid password.');
  assert.deepStrictEqual(spec.requirements[0].scenarios, [
    { name: 'Good password', steps: ['**WHEN** the user sends the right password', '**THEN** a session starts'] },
  ]);
  assert.deepStrictEqual(spec.problems, []);
  assert.deepStrictEqual(validateSpec(spec), []);
}

// CRLF and BOM input parse the same
assert.deepStrictEqual(parseSpec(`﻿${SPEC.replace(/\n/g, '\r\n')}`), parseSpec(SPEC));

// headings inside fenced code are content
{
  const text = SPEC.replace(
    'The system SHALL accept a valid password.',
    'The system SHALL accept a valid password.\n\n```md\n### Requirement: Fake\n## Purpose\n#### Scenario: nope\n```',
  );
  const spec = parseSpec(text);
  assert.deepStrictEqual(spec.requirements.map((r) => r.name), ['Password sign-in', 'Lockout']);
  assert.ok(spec.requirements[0].text.includes('### Requirement: Fake'));
  assert.strictEqual(spec.purpose, 'Let a user sign in.');
  assert.deepStrictEqual(validateSpec(spec), []);
}

// unplaceable content is a problem, not silently dropped
assert.ok(validateSpec(parseSpec(`${SPEC}\n## Extra\n\nx\n`)).some((e) => /unknown section "## Extra"/.test(e)));
assert.ok(validateSpec(parseSpec(SPEC.replace('- **WHEN** the user', 'loose text\n- **WHEN** the user')))
  .some((e) => /not a "- " bullet/.test(e)));

// validateSpec lists every problem
{
  const errors = validateSpec(parseSpec([
    '# T', '## Requirements',
    '### Requirement: A', 'It does things.', '',
    '### Requirement: B', 'It SHALL work.', '#### Scenario: no-then', '- WHEN x',
    '### Requirement: B', 'It MUST work.', '#### Scenario: no-when', '- THEN x',
    '### Requirement: C', 'It SHALL work.', '#### Scenario: none', 'text',
  ].join('\n')));
  const has = (re) => assert.ok(errors.some((e) => re.test(e)), `${re} in ${errors.join(' | ')}`);
  has(/missing "## Purpose"/);
  has(/"A": the text needs SHALL or MUST/);
  has(/"A": no scenario/);
  has(/duplicate requirement "B"/);
  has(/"B", scenario "no-then": no THEN/);
  has(/"B", scenario "no-when": no WHEN/);
  has(/"C", scenario "none": no WHEN/);
  has(/"C", scenario "none": no THEN/);
  assert.strictEqual(errors.filter((e) => /duplicate/.test(e)).length, 1);
  assert.ok(validateSpec(parseSpec('')).length >= 3);
}

// parseDelta: all sections
const DELTA = [
  '## Purpose', '', 'New purpose.', '',
  '## ADDED Requirements', '',
  '### Requirement: Fresh', 'It SHALL be new.', '#### Scenario: s', '- WHEN a', '- THEN b', '',
  '## MODIFIED Requirements', '',
  '### Requirement: Lockout', 'The account MUST lock after three failures.', '#### Scenario: s', '- WHEN a', '- THEN b', '',
  '## REMOVED Requirements', '',
  '### Requirement: Old one', 'Replaced by Fresh.', '',
  '## RENAMED Requirements', '',
  '- FROM: `### Requirement: Password sign-in`',
  '- TO: `### Requirement: Sign-in`', '',
].join('\r\n');
{
  const delta = parseDelta(DELTA);
  assert.strictEqual(delta.purpose, 'New purpose.');
  assert.strictEqual(delta.title, null);
  assert.deepStrictEqual(delta.added.map((r) => r.name), ['Fresh']);
  assert.deepStrictEqual(delta.modified.map((r) => r.name), ['Lockout']);
  assert.deepStrictEqual(delta.removed, [{ name: 'Old one', reason: 'Replaced by Fresh.' }]);
  assert.deepStrictEqual(delta.renamed, [{ from: 'Password sign-in', to: 'Sign-in' }]);
  assert.deepStrictEqual(delta.problems, []);
  assert.strictEqual(parseDelta('# Cap\n\n## Purpose\n\nx\n').title, 'Cap');
  assert.ok(parseDelta('## RENAMED Requirements\n- FROM: A\n').problems.some((p) => /no TO/.test(p)));
  assert.ok(parseDelta('## Bogus\n').problems.some((p) => /unknown section/.test(p)));
}

// validateDelta against the living spec
{
  const living = mkSpec('A', 'B');
  const errs = (delta, spec = living) => validateDelta(mkDelta(delta), spec);
  assert.deepStrictEqual(errs({ added: [req('C')], modified: [req('A')], removed: [{ name: 'B', reason: 'gone' }] }), []);
  assert.ok(errs({ modified: [req('Z')] }).some((e) => /MODIFIED "Z": no such requirement/.test(e)));
  assert.ok(errs({ removed: [{ name: 'Z', reason: 'r' }] }).some((e) => /REMOVED "Z": no such/.test(e)));
  assert.ok(errs({ renamed: [{ from: 'Z', to: 'Y' }] }).some((e) => /RENAMED FROM "Z": no such/.test(e)));
  assert.ok(errs({ added: [req('A')] }).some((e) => /ADDED "A": a requirement with that name already exists/.test(e)));
  assert.ok(errs({ renamed: [{ from: 'A', to: 'B' }] }).some((e) => /RENAMED TO "B": .*already exists/.test(e)));
  assert.ok(errs({ removed: [{ name: 'A', reason: '' }] }).some((e) => /give the reason/.test(e)));
  assert.ok(errs({ modified: [req('A', 'no keyword')] }).some((e) => /needs SHALL or MUST/.test(e)));
  assert.ok(errs({}).some((e) => /changes nothing/.test(e)));
  assert.ok(errs({ problems: ['parse trouble'] , purpose: 'x' }).includes('parse trouble'));

  // MODIFIED, REMOVED and ADDED see the names as RENAMED left them
  assert.deepStrictEqual(errs({ renamed: [{ from: 'A', to: 'A2' }], modified: [req('A2')] }), []);
  assert.deepStrictEqual(errs({ renamed: [{ from: 'A', to: 'A2' }], removed: [{ name: 'A2', reason: 'r' }] }), []);
  assert.ok(errs({ renamed: [{ from: 'A', to: 'A2' }], modified: [req('A')] }).some((e) => /MODIFIED "A": no such/.test(e)));
  assert.ok(errs({ renamed: [{ from: 'A', to: 'A2' }], removed: [{ name: 'A', reason: 'r' }] }).some((e) => /REMOVED "A": no such/.test(e)));
  assert.deepStrictEqual(errs({ renamed: [{ from: 'A', to: 'A2' }], added: [req('A')] }), []);
  assert.ok(errs({ renamed: [{ from: 'A', to: 'A2' }], added: [req('A2')] }).some((e) => /ADDED "A2": a requirement/.test(e)));

  // a new capability needs Purpose and ADDED requirements, and has nothing to change
  assert.deepStrictEqual(validateDelta(mkDelta({ purpose: 'P', added: [req('A')] }), null), []);
  const fresh = validateDelta(mkDelta({ modified: [req('A')], removed: [{ name: 'B', reason: 'r' }] }), null);
  assert.ok(fresh.some((e) => /needs a "## Purpose"/.test(e)));
  assert.ok(fresh.some((e) => /at least one ADDED/.test(e)));
  assert.ok(fresh.some((e) => /MODIFIED "A": no such requirement \(this is a new capability\)/.test(e)));
  assert.ok(fresh.some((e) => /REMOVED "B": no such/.test(e)));
}

// mergeDelta: RENAMED, REMOVED, MODIFIED, ADDED, in that order
{
  const living = mkSpec('A', 'B', 'C', 'D');
  const merged = mergeDelta(living, mkDelta({
    purpose: 'P2',
    renamed: [{ from: 'A', to: 'A2' }],
    removed: [{ name: 'B', reason: 'r' }],
    modified: [req('C', 'It MUST change.'), req('A2', 'It SHALL be new text.')],
    added: [req('E'), req('A')],
  }));
  assert.deepStrictEqual(merged.requirements.map((r) => r.name), ['A2', 'C', 'D', 'E', 'A']);
  assert.strictEqual(merged.requirements[0].text, 'It SHALL be new text.');
  assert.strictEqual(merged.requirements[1].text, 'It MUST change.');
  assert.strictEqual(merged.purpose, 'P2');
  assert.strictEqual(merged.title, 'T');
  assert.deepStrictEqual(living, mkSpec('A', 'B', 'C', 'D'), 'the living spec is not changed');
  assert.deepStrictEqual(validateSpec(merged), []);

  // a delta without Purpose keeps the living one
  assert.strictEqual(mergeDelta(living, mkDelta({ added: [req('E')] })).purpose, 'P');

  // a new capability is Purpose + ADDED, in order
  const created = mergeDelta(null, mkDelta({ title: 'Cap', purpose: 'Why', added: [req('X'), req('Y')] }));
  assert.deepStrictEqual(created, {
    title: 'Cap', purpose: 'Why', requirements: [req('X'), req('Y')], problems: [],
  });

  // null only when nothing is left
  assert.strictEqual(mergeDelta(mkSpec('A'), mkDelta({ removed: [{ name: 'A', reason: 'r' }] })), null);
  assert.notStrictEqual(mergeDelta(mkSpec('A', 'B'), mkDelta({ removed: [{ name: 'A', reason: 'r' }] })), null);
  assert.notStrictEqual(mergeDelta(mkSpec('A'), mkDelta({ removed: [{ name: 'A', reason: 'r' }], added: [req('A')] })), null);

  // the whole path from text
  const delta = parseDelta(DELTA);
  const text = SPEC.replace('### Requirement: Lockout', '### Requirement: Old one\n\nIt SHALL go.\n\n#### Scenario: s\n\n- WHEN a\n- THEN b\n\n### Requirement: Lockout');
  const spec = parseSpec(text);
  assert.deepStrictEqual(validateDelta(delta, spec), []);
  assert.deepStrictEqual(mergeDelta(spec, delta).requirements.map((r) => r.name), ['Sign-in', 'Lockout', 'Fresh']);
}

// renderSpec: canonical, stable, round-trips the parse
assert.strictEqual(renderSpec(parseSpec(SPEC)), SPEC);
assert.strictEqual(renderSpec(parseSpec(SPEC.replace(/\n/g, '\r\n'))), SPEC);
assert.deepStrictEqual(parseSpec(renderSpec(mkSpec('A', 'B'))), mkSpec('A', 'B'));
assert.strictEqual(renderSpec({ title: 'T', purpose: null, requirements: [], problems: [] }), '# T\n');

// deltaCounts, describeCounts
assert.deepStrictEqual(deltaCounts(mkDelta({ added: [req('A'), req('B')], removed: [{ name: 'C', reason: 'r' }] })), { added: 2, modified: 0, removed: 1, renamed: 0 });
assert.strictEqual(describeCounts({ added: 2, modified: 0, removed: 1, renamed: 3 }), '+2 ~0 -1 →3');

// planMerge: what a finish would write, and the recognition of a merge that already happened
{
  const living = (capability, spec) => ({ capability, text: renderSpec(spec), spec });
  const merged = (livings, ...deltas) => planMerge(livings, deltas.map((delta, i) => ({ capability: livings[i].capability, delta })));
  const auth = living('auth', mkSpec('A', 'B'));
  const edit = req('A', 'It MUST differ.');
  const delta = mkDelta({ modified: [edit], added: [req('C')], removed: [{ name: 'B', reason: 'r' }] });

  // a delta that applies writes the merged spec; one whose result is the spec writes nothing
  assert.deepStrictEqual(merged([auth], delta), { errors: [], writes: [{ capability: 'auth', text: renderSpec(mergeDelta(auth.spec, delta)) }] });
  assert.deepStrictEqual(merged([auth], mkDelta({ modified: [req('A')] })), { errors: [], writes: [] });

  // the spec after the merge is recognized: added, modified, removed, renamed requirements and a new capability
  assert.deepStrictEqual(merged([living('auth', mergeDelta(auth.spec, delta))], delta), { errors: [], writes: [] });
  const rename = mkDelta({ renamed: [{ from: 'A', to: 'Z' }], purpose: 'New purpose' });
  assert.deepStrictEqual(merged([living('auth', mergeDelta(auth.spec, rename))], rename), { errors: [], writes: [] });
  // a rename whose old name is added again is recognized once merged, and applies once on the base
  const reuse = mkDelta({ renamed: [{ from: 'A', to: 'Z' }], added: [req('A', 'It MUST be new.')] });
  assert.deepStrictEqual(merged([auth], reuse).errors, []);
  assert.deepStrictEqual(merged([living('auth', mergeDelta(auth.spec, reuse))], reuse), { errors: [], writes: [] });
  const fresh = mkDelta({ purpose: 'Why', added: [req('X')] });
  const created = planMerge([], [{ capability: 'user-auth', delta: fresh }]);
  assert.match(created.writes[0].text, /^# User Auth\n\n## Purpose\n\nWhy\n/);
  assert.deepStrictEqual(merged([living('user-auth', parseSpec(created.writes[0].text))], fresh), { errors: [], writes: [] });

  // no requirement left: the file is deleted, and a missing file counts as that merge done
  const gone = mkDelta({ removed: [{ name: 'A', reason: 'r' }] });
  assert.deepStrictEqual(merged([living('one', mkSpec('A'))], gone).writes, [{ capability: 'one', text: null }]);
  assert.deepStrictEqual(planMerge([], [{ capability: 'one', delta: gone }]), { errors: [], writes: [] });

  // half merged: only the capability still to write
  const both = [{ capability: 'a', delta: mkDelta({ added: [req('N')] }) }, { capability: 'b', delta: mkDelta({ added: [req('M')] }) }];
  const half = planMerge([living('a', mkSpec('N')), living('b', mkSpec('K'))], both);
  assert.deepStrictEqual(half.errors, []);
  assert.deepStrictEqual(half.writes.map((w) => w.capability), ['b']);

  // a spec that moved on is an error, named by capability: a gone target, or another requirement under the same name
  assert.deepStrictEqual(merged([living('auth', mkSpec('B'))], mkDelta({ modified: [edit] })), { errors: ['auth: MODIFIED "A": no such requirement'], writes: [] });
  assert.deepStrictEqual(merged([living('auth', mkSpec('C'))], mkDelta({ added: [req('C', 'It MUST differ.')] })).errors,
    ['auth: ADDED "C": a requirement with that name already exists']);
  assert.deepStrictEqual(planMerge([], [{ capability: 'auth', delta: mkDelta({ modified: [edit] }) }]).errors.length > 0, true);
}

console.log('spec tests passed');
