// tests/write-prepare.test.js — write-prepare.js (/gps write, step 1)
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const h = require('./helpers');

const GRILL_SECTIONS = [
  'Problem Statement', 'Context & Constraints', 'Success Metrics', 'Architecture & Approach',
  'Assumptions & Trade-offs', 'Open Questions', 'Notes',
];

{
  const root = h.tempProject();
  h.assertFails(h.run(root, 'write-prepare.js'), 1, /No sessions found/);
  h.ok(root, 'start.js', ['contract']);

  // Grill pending: payload path, sections and a skeleton with every gap marked.
  const grill = h.json(root, 'write-prepare.js');
  assert.strictEqual(grill.target, 'grill');
  assert.strictEqual(grill.payloadPath, path.join(h.sessionDir(root), '.write-payload.md'));
  assert.deepStrictEqual(grill.sections, GRILL_SECTIONS);
  assert.deepStrictEqual(grill.fields, ['Size']);
  assert.match(grill.skeleton, /^\*\*Size:\*\* <!-- gps:fill Small, Standard or High-risk -->/);
  assert.strictEqual(grill.existingPayload, false);
  assert.strictEqual(grill.ticketSeparator, undefined);
  for (const heading of GRILL_SECTIONS) assert.ok(grill.skeleton.includes(`## ${heading}\n`), heading);
  assert.doesNotMatch(grill.skeleton, /Token Usage/);
  assert.match(grill.skeleton, /gps:fill/);
  assert.ok(!fs.existsSync(grill.payloadPath), 'write-prepare never writes the payload');

  // Text mode prints the skeleton in a fence, with the instructions.
  const text = h.ok(root, 'write-prepare.js').out;
  assert.match(text, /^Pending: the grill phase/);
  assert.match(text, /Write the payload to .*\.write-payload\.md in one Write call/);
  assert.match(text, /````markdown\n\*\*Size:\*\* <!-- gps:fill[^\n]*\n\n## Problem Statement/);

  // The filled skeleton is a valid payload as is.
  fs.writeFileSync(grill.payloadPath, h.fillSkeleton(grill.skeleton));
  h.ok(root, 'write-apply.js');

  // Nothing pending is not an error: it names the next command.
  const none = h.ok(root, 'write-prepare.js');
  assert.match(none.out, /Nothing to write.*Next: \/gps plan/);
  assert.strictEqual(h.json(root, 'write-prepare.js').reason, 'plan-not-started');

  // Plan pending: header fields, sections and one ticket block.
  h.ok(root, 'plan.js');
  const plan = h.json(root, 'write-prepare.js');
  assert.strictEqual(plan.target, 'plan');
  assert.deepStrictEqual(plan.fields, []);
  assert.strictEqual(plan.branchPattern, undefined, 'no Branch without GitHub');
  assert.strictEqual(plan.ticketSeparator, '--- ticket: NN-<slug> ---');
  assert.doesNotMatch(plan.skeleton, /Estimated effort/);
  assert.match(plan.skeleton, /\n--- ticket: 01-<slug> ---\n\n\*\*Model:\*\* <!-- gps:fill fast \| medium \| heavy \| inherit -->/);
  assert.match(h.ok(root, 'write-prepare.js').out, /Repeat the ticket block once per ticket[\s\S]*Then run write-apply\.js --check: it saves nothing/);

  // A payload left from an earlier run is flagged.
  fs.writeFileSync(plan.payloadPath, 'old');
  assert.strictEqual(h.json(root, 'write-prepare.js').existingPayload, true);
  assert.match(h.ok(root, 'write-prepare.js').out, /fix it in place/);

  // Read-only: no token-usage tracking in the config.
  assert.strictEqual(h.readConfig(root).usage, undefined);
}

{
  // resume.md deleted: the template's headings are still offered.
  const root = h.tempProject();
  h.ok(root, 'start.js', ['missing']);
  fs.unlinkSync(path.join(h.sessionDir(root), '01-grill', 'resume.md'));
  const prep = h.json(root, 'write-prepare.js');
  assert.strictEqual(prep.target, 'grill');
  assert.deepStrictEqual(prep.sections, GRILL_SECTIONS);
  h.assertFails(h.run(root, 'write-prepare.js', ['x']), 2);
}

{
  // Plan saved: the message names the real next command, never /gps status.
  const root = h.gitProject();
  h.shipReady(root, 'complete-prep', ['a']);
  const pending = h.ok(root, 'write-prepare.js');
  assert.match(pending.out, /Nothing to write.*Next: \/gps ship — /);
  assert.doesNotMatch(pending.out, /\/gps status/);
  h.completeTicket(root, 1, 'a');
  const finished = h.ok(root, 'write-prepare.js');
  assert.match(finished.out, /Nothing to write.*Next: \/gps finish — /);
  assert.doesNotMatch(finished.out, /\/gps status/);
}

{
  // Spec mode adds the delta block and its instructions to the grill skeleton only; the plan phase is unchanged.
  const root = h.gitProject('gps-prep-spec-');
  fs.mkdirSync(path.join(root, '.work', 'specs', 'auth'), { recursive: true });
  fs.writeFileSync(path.join(root, '.work', 'specs', 'auth', 'spec.md'), '# Auth\n');
  h.ok(root, 'start.js', ['specced']);
  const prep = h.json(root, 'write-prepare.js');
  assert.strictEqual(prep.specSeparator, '--- spec: <capability> ---');
  assert.match(prep.skeleton, /\n--- spec: <capability> ---\n\n<!-- gps:fill the delta/);
  const text = h.ok(root, 'write-prepare.js').out;
  assert.match(text, /Spec mode: after the sections, one `--- spec: <capability> ---` block[\s\S]*living specs: auth\)[\s\S]*\*\*Spec:\*\* No spec change: <reason>[\s\S]*Small work may omit both/);
  const plain = h.gitProject('gps-prep-nospec-');
  h.ok(plain, 'start.js', ['plain']);
  const plainPrep = h.json(plain, 'write-prepare.js');
  assert.doesNotMatch(plainPrep.skeleton, /spec:/);
  assert.strictEqual(plainPrep.specSeparator, undefined);
  assert.doesNotMatch(h.ok(plain, 'write-prepare.js').out, /Spec mode/);
}

h.done('write-prepare.test.js');
