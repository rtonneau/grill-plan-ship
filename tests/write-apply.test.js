// tests/write-apply.test.js — write-apply.js (/gps write, step 2)
// GitHub branch and issue creation are covered in github-flow.test.js.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const h = require('./helpers');

const payloadPath = (root) => path.join(h.sessionDir(root), '.write-payload.md');
const sections = (headings) => `**Size:** Standard\n\n${headings.map((x) => `## ${x}\n\n${x} content.\n`).join('\n')}`;

{
  // Grill phase: fills resume.md (CRLF payloads too), deletes the payload.
  const root = h.tempProject();
  h.ok(root, 'start.js', ['applied']);
  h.assertFails(h.run(root, 'write-apply.js'), 1, /No payload at/);
  const prep = h.json(root, 'write-prepare.js');
  fs.writeFileSync(prep.payloadPath, sections(prep.sections).replace(/\n/g, '\r\n'));
  const res = h.ok(root, 'write-apply.js');
  assert.match(res.out, /✅ Grill written for .*applied/);
  assert.match(res.out, /Next: \/gps plan \(bounded work skips the plan/);
  const text = fs.readFileSync(path.join(h.sessionDir(root), '01-grill', 'resume.md'), 'utf-8');
  assert.match(text, /^# Session: applied/);
  assert.match(text, /## Problem Statement\n\nProblem Statement content\./);
  assert.doesNotMatch(text, /Token Usage/);
  assert.doesNotMatch(text, /gps:fill/);
  assert.ok(!fs.existsSync(prep.payloadPath));
  assert.deepStrictEqual(h.history(root).map((e) => [e.event, e.phase]).pop(), ['grill_written', 'plan-not-started']);

  // Nothing pending -> clear error.
  h.assertFails(h.run(root, 'write-apply.js'), 1, /Nothing to write[\s\S]*\/gps plan/);
}

{
  // A bad payload writes nothing and is kept; the fixed one then succeeds.
  const root = h.tempProject();
  h.ok(root, 'start.js', ['retry']);
  const resume = path.join(h.sessionDir(root), '01-grill', 'resume.md');
  const before = fs.readFileSync(resume, 'utf-8');
  fs.writeFileSync(payloadPath(root), '## Problem Statement\n\nOnly one.\n## Bogus\n\nx\n');
  const bad = h.run(root, 'write-apply.js');
  h.assertFails(bad, 1, /nothing was written/);
  assert.match(bad.err, /Missing field "\*\*Size:\*\*"/);
  assert.match(bad.err, /Missing section "## Notes"/);
  assert.match(bad.err, /Unknown section "## Bogus"/);
  assert.strictEqual(fs.readFileSync(resume, 'utf-8'), before);
  assert.ok(fs.existsSync(payloadPath(root)));

  // An unfilled skeleton is refused too.
  fs.writeFileSync(payloadPath(root), h.json(root, 'write-prepare.js').skeleton);
  h.assertFails(h.run(root, 'write-apply.js'), 1, /still has a placeholder/);

  h.writeGrill(root);
}

{
  // Plan phase: writes plan.md and the tickets; refuses leftover hand-written tickets.
  const root = h.tempProject();
  h.ok(root, 'start.js', ['planned-apply']);
  h.writeGrill(root);
  h.ok(root, 'plan.js');
  const planDir = path.join(h.sessionDir(root), '02-plan');
  const ticketsDir = path.join(planDir, 'tickets');
  const prep = h.json(root, 'write-prepare.js');

  fs.mkdirSync(ticketsDir, { recursive: true });
  const leftover = path.join(ticketsDir, '07-old.md');
  fs.writeFileSync(leftover, '# Ticket 07: old\n\nHand-written.\n');
  fs.writeFileSync(prep.payloadPath, h.planPayload(prep, [{ slug: 'a' }]));
  h.assertFails(h.run(root, 'write-apply.js'), 1, /07-old\.md already exists/);
  assert.strictEqual(fs.readFileSync(leftover, 'utf-8'), '# Ticket 07: old\n\nHand-written.\n');
  fs.unlinkSync(leftover);

  // Ticket models: unknown or empty values are refused.
  fs.writeFileSync(prep.payloadPath, h.planPayload(prep, [{ slug: 'a', model: 'gpt-9' }]));
  h.assertFails(h.run(root, 'write-apply.js'), 1, /unknown model "gpt-9"/);
  fs.writeFileSync(prep.payloadPath, h.planPayload(prep, [{ slug: 'a', body: '**Model:**\n\nDo a.' }]));
  h.assertFails(h.run(root, 'write-apply.js'), 1, /empty \*\*Model:\*\* line/);
  // Ticket efforts: unknown or empty values are refused, and max with its reason (decision 0001).
  fs.writeFileSync(prep.payloadPath, h.planPayload(prep, [{ slug: 'a', effort: 'turbo' }]));
  h.assertFails(h.run(root, 'write-apply.js'), 1, /unknown effort "turbo"\. Use one of: low, medium, high, xhigh, inherit/);
  fs.writeFileSync(prep.payloadPath, h.planPayload(prep, [{ slug: 'a', body: '**Effort:**\n\nDo a.' }]));
  h.assertFails(h.run(root, 'write-apply.js'), 1, /empty \*\*Effort:\*\* line/);
  fs.writeFileSync(prep.payloadPath, h.planPayload(prep, [{ slug: 'a', effort: 'max' }]));
  h.assertFails(h.run(root, 'write-apply.js'), 1, /asks for effort "max": gps effort hints stop at xhigh[\s\S]*split the ticket[\s\S]*\/effort max/);
  fs.writeFileSync(prep.payloadPath, h.planPayload(prep, [{ slug: '<slug>' }]));
  h.assertFails(h.run(root, 'write-apply.js'), 1, /Invalid ticket name/);

  fs.writeFileSync(prep.payloadPath, h.planPayload(prep, [{ slug: 'a', model: 'fast' }, { slug: 'b' }]));
  const data = JSON.parse(h.ok(root, 'write-apply.js', ['--json']).out);
  assert.deepStrictEqual(data.tickets, ['01-a', '02-b']);
  assert.strictEqual(data.git, null);
  assert.deepStrictEqual(fs.readdirSync(ticketsDir).sort(), ['01-a.md', '02-b.md']);
  assert.strictEqual(fs.readFileSync(path.join(ticketsDir, '02-b.md'), 'utf-8'), '# Ticket 02: b\n\nDo b.\n');
  const plan = fs.readFileSync(path.join(planDir, 'plan.md'), 'utf-8');
  assert.match(plan, /^# Implementation Plan/);
  assert.doesNotMatch(plan, /Estimated effort/);
  assert.doesNotMatch(plan, /gps:fill/);
  const written = h.history(root).pop();
  assert.strictEqual(written.event, 'plan_written');
  assert.deepStrictEqual(written.files, ['02-plan/plan.md', '02-plan/tickets/01-a.md', '02-plan/tickets/02-b.md']);
  assert.deepStrictEqual(written.detail, { tickets: 2 });
}

{
  // A placeholder the payload can't reach (hand-edited header) is caught before anything is written.
  const root = h.tempProject();
  h.ok(root, 'start.js', ['atomic']);
  h.writeGrill(root);
  h.ok(root, 'plan.js');
  const planPath = path.join(h.sessionDir(root), '02-plan', 'plan.md');
  fs.writeFileSync(planPath, fs.readFileSync(planPath, 'utf-8').replace('# Implementation Plan', '# Implementation Plan\n\nOwner: <!-- gps:fill someone -->'));
  const planBefore = fs.readFileSync(planPath, 'utf-8');
  const prep = h.json(root, 'write-prepare.js');
  fs.writeFileSync(prep.payloadPath, h.planPayload(prep, [{ slug: 'a' }]));
  h.assertFails(h.run(root, 'write-apply.js'), 1, /plan\.md would still have a placeholder outside the payload's reach/);
  assert.strictEqual(fs.readFileSync(planPath, 'utf-8'), planBefore);
  assert.ok(fs.existsSync(prep.payloadPath));
}

{
  // A deleted resume.md is recreated from the template.
  const root = h.tempProject();
  h.ok(root, 'start.js', ['recreated']);
  const resume = path.join(h.sessionDir(root), '01-grill', 'resume.md');
  fs.unlinkSync(resume);
  h.writeGrill(root);
  assert.match(fs.readFileSync(resume, 'utf-8'), /^# Session: recreated[\s\S]*## Notes\n\nNotes content\./);
}

{
  // An issue session with GitHub off files no issue and still succeeds.
  const root = h.tempProject();
  h.ok(root, 'start.js', ['--issue', 'Local report']);
  const res = h.writeGrill(root);
  assert.doesNotMatch(res.out, /Issue #/);
  assert.strictEqual(h.readConfig(root).issue, undefined);
}

{
  // Plan saved: the "nothing to write" hint names the real next command, never /gps status.
  const root = h.gitProject();
  h.shipReady(root, 'complete-apply', ['a']);
  const pending = h.run(root, 'write-apply.js');
  h.assertFails(pending, 1, /Nothing to write[\s\S]*Next: \/gps ship — /);
  assert.doesNotMatch(pending.err, /\/gps status/);
  h.completeTicket(root, 1, 'a');
  const finished = h.run(root, 'write-apply.js');
  h.assertFails(finished, 1, /Nothing to write[\s\S]*Next: \/gps finish — /);
  assert.doesNotMatch(finished.err, /\/gps status/);
}

// The old phase remains pending after an interrupted write or denied rename.
// Fault injection is confined to a disposable process, not session data.
for (const phase of ['grill', 'plan']) {
  for (const failure of ['partial-write', 'EPERM', 'EACCES']) {
    const root = h.tempProject();
    h.ok(root, 'start.js', [`interrupt-${phase}-${failure}`]);
    if (phase === 'plan') {
      h.writeGrill(root);
      h.ok(root, 'plan.js');
    }
    const prep = h.json(root, 'write-prepare.js');
    const target = path.join(h.sessionDir(root), phase === 'grill' ? '01-grill/resume.md' : '02-plan/plan.md');
    const before = fs.readFileSync(target, 'utf-8');
    const configBefore = fs.readFileSync(h.configPath(root), 'utf-8');
    const unrelated = path.join(root, 'user-notes.txt');
    fs.writeFileSync(unrelated, 'User work stays intact.');
    fs.writeFileSync(prep.payloadPath, phase === 'grill'
      ? sections(prep.sections) : h.planPayload(prep, [{ slug: 'a' }]));
    const payloadBefore = fs.readFileSync(prep.payloadPath, 'utf-8');
    const injector = path.join(root, 'interrupt.cjs');
    fs.writeFileSync(injector, `
      const fs = require('fs');
      const write = fs.writeFileSync, rename = fs.renameSync;
      const target = process.env.GPS_TEST_WRITE_TARGET;
      const failure = process.env.GPS_TEST_WRITE_FAILURE;
      fs.writeFileSync = function(file, content, ...args) {
        if (failure === 'partial-write' && (String(file) === target || String(file).startsWith(target + '.tmp-'))) {
          write.call(this, file, '# Partial phase', ...args);
          throw new Error('injected interrupted write');
        }
        return write.call(this, file, content, ...args);
      };
      fs.renameSync = function(from, to) {
        if (String(to) === target && failure !== 'partial-write') {
          const error = new Error('injected denied rename');
          error.code = failure;
          throw error;
        }
        return rename.call(this, from, to);
      };
    `);
    h.assertFails(h.run(root, 'write-apply.js', [], {
      NODE_OPTIONS: `--require ${JSON.stringify(injector)}`,
      GPS_TEST_WRITE_TARGET: target,
      GPS_TEST_WRITE_FAILURE: failure,
    }), 1, /injected/);
    assert.strictEqual(fs.readFileSync(target, 'utf-8'), before);
    assert.strictEqual(fs.readFileSync(h.configPath(root), 'utf-8'), configBefore);
    assert.strictEqual(fs.readFileSync(prep.payloadPath, 'utf-8'), payloadBefore);
    assert.strictEqual(fs.readFileSync(unrelated, 'utf-8'), 'User work stays intact.');
    assert.strictEqual(h.json(root, 'write-prepare.js').target, phase);
    assert.ok(!fs.readdirSync(path.dirname(target)).some((name) => name.includes('.tmp-')));
    h.ok(root, 'write-apply.js');
    assert.doesNotMatch(fs.readFileSync(target, 'utf-8'), /gps:fill/);
    assert.ok(!fs.existsSync(prep.payloadPath));
  }
}

{
  // A worktree session's plan renames the provisional branch start --worktree made; another checked-out branch is refused.
  const root = h.gitProject('gps-wt-plan-');
  h.ok(root, 'init.js', ['--apply']);
  const wt = h.json(root, 'start.js', ['wtplan', '--worktree']).worktree.path;
  h.writeGrill(wt);
  h.ok(wt, 'plan.js');
  const prep = h.json(wt, 'write-prepare.js');
  assert.ok(prep.fields.includes('Branch'), 'the plan payload asks for the branch name');
  fs.writeFileSync(prep.payloadPath, h.planPayload(prep, [{ slug: 'one' }], { branch: 'feat/clever-name' }));
  h.git(wt, 'switch', '-q', '-c', 'feat/elsewhere');
  h.assertFails(h.run(wt, 'write-apply.js'), 1, /works on branch feat\/wtplan, but feat\/elsewhere is checked out/);
  h.git(wt, 'switch', '-q', 'feat/wtplan');
  h.git(wt, 'branch', '-q', '-D', 'feat/elsewhere');
  const res = h.ok(wt, 'write-apply.js');
  assert.match(res.out, /🌿 Branch renamed feat\/wtplan → feat\/clever-name/);
  assert.strictEqual(h.git(wt, 'branch', '--show-current'), 'feat/clever-name');
  assert.ok(!h.git(root, 'branch', '--list', 'feat/wtplan'));
  assert.strictEqual(h.readConfig(wt).git.branch, 'feat/clever-name');
  assert.ok(h.history(wt).some((e) => e.event === 'branch_renamed' && e.detail.to === 'feat/clever-name'));

  // Keeping the name, or a pushed branch, leaves it alone.
  const keep = h.json(root, 'start.js', ['keep', '--worktree']).worktree.path;
  h.writeGrill(keep);
  h.ok(keep, 'plan.js');
  const keepPrep = h.json(keep, 'write-prepare.js');
  h.git(keep, 'update-ref', 'refs/remotes/origin/feat/keep', 'HEAD');
  fs.writeFileSync(keepPrep.payloadPath, h.planPayload(keepPrep, [{ slug: 'one' }], { branch: 'feat/other-name' }));
  const kept = h.ok(keep, 'write-apply.js');
  assert.match(kept.err, /feat\/keep is already pushed, so the worktree session keeps it/);
  assert.strictEqual(h.git(keep, 'branch', '--show-current'), 'feat/keep');
  fs.rmSync(path.dirname(wt), { recursive: true, force: true });
}

{
  // Spec mode: delta blocks are validated and saved; without .work/specs/ a "--- spec:" line is plain content.
  const LIVING = `# Auth\n\n## Purpose\n\nLet people sign in.\n\n## Requirements\n\n### Requirement: Sign in\nThe system SHALL accept valid credentials.\n\n#### Scenario: Valid login\n- WHEN the user gives valid credentials\n- THEN the user is signed in\n`;
  const DELTA = (name = 'Lockout') => `## MODIFIED Requirements\n\n### Requirement: Sign in\nThe system SHALL accept valid credentials.\n\n#### Scenario: ${name}\n- WHEN three bad passwords\n- THEN the account locks\n`;
  const specRoot = (name) => {
    const root = h.gitProject('gps-write-spec-');
    fs.mkdirSync(path.join(root, '.work', 'specs', 'auth'), { recursive: true });
    fs.writeFileSync(path.join(root, '.work', 'specs', 'auth', 'spec.md'), LIVING);
    h.ok(root, 'start.js', [name]);
    return root;
  };
  const body = (prep, size, head, tail = '') => `**Size:** ${size}\n${head}\n${prep.sections.map((x) => `## ${x}\n\n${x} content.\n`).join('\n')}${tail}`;
  const apply = (root, text) => {
    fs.writeFileSync(payloadPath(root), text);
    return h.run(root, 'write-apply.js');
  };
  const resumePath = (root) => path.join(h.sessionDir(root), '01-grill', 'resume.md');

  const root = specRoot('specced');
  const prep = h.json(root, 'write-prepare.js');
  const before = fs.readFileSync(resumePath(root), 'utf-8');

  // Standard work with neither a delta nor "No spec change" is refused.
  h.assertFails(apply(root, body(prep, 'Standard', '')), 1, /Spec mode: add a "--- spec: <capability> ---" delta block/);
  // A bare "No spec change" with no reason, and one next to a block, are refused.
  h.assertFails(apply(root, body(prep, 'Standard', '**Spec:** No spec change')), 1, /must read "No spec change: <reason>"/);
  h.assertFails(apply(root, body(prep, 'Standard', '**Spec:** No spec change: docs only', `--- spec: auth ---\n${DELTA()}`)), 1, /contradicts/);
  // Malformed and invalid deltas, a bad capability, a duplicate and an unfilled block, all listed, nothing written.
  const bad = apply(root, body(prep, 'High-risk', '',
    '--- spec: auth ---\n## MODIFIED Requirements\n\n### Requirement: Nope\nThe system SHALL x.\n\n#### Scenario: S\n- WHEN w\n- THEN t\n\n'
    + '--- spec: auth ---\n## Requirements\n\nloose\n\n--- spec: Bad_Name ---\n' + DELTA() + '\n--- spec: cart ---\n<!-- gps:fill delta -->\n'));
  h.assertFails(bad, 1, /nothing was written/);
  for (const re of [/Spec "auth": MODIFIED "Nope": no such requirement/, /Spec "auth": appears twice/, /Spec "Bad_Name": the capability must be a lowercase slug/,
    /Spec "cart" still has a placeholder/, /Spec "auth": unknown section "## Requirements"/]) assert.match(bad.err, re);
  assert.strictEqual(fs.readFileSync(resumePath(root), 'utf-8'), before);
  assert.ok(!fs.existsSync(path.join(h.sessionDir(root), '01-grill', 'spec')));
  assert.ok(fs.existsSync(payloadPath(root)));

  // The skeleton as is is refused; a valid delta is saved and listed in the event.
  h.assertFails(apply(root, prep.skeleton), 1, /still has a placeholder/);
  const good = apply(root, body(prep, 'Standard', '', `--- spec: auth ---\n${DELTA()}\n--- spec: cart ---\n## Purpose\n\nShop.\n\n## ADDED Requirements\n\n### Requirement: Add\nThe cart SHALL hold items.\n\n#### Scenario: Add item\n- WHEN w\n- THEN t\n`));
  assert.strictEqual(good.code, 0, good.err);
  assert.strictEqual(fs.readFileSync(path.join(h.sessionDir(root), '01-grill', 'spec', 'auth.md'), 'utf-8'), DELTA());
  assert.ok(fs.existsSync(path.join(h.sessionDir(root), '01-grill', 'spec', 'cart.md')));
  assert.doesNotMatch(fs.readFileSync(resumePath(root), 'utf-8'), /--- spec:|MODIFIED/);
  assert.deepStrictEqual(h.history(root).pop().files, ['01-grill/resume.md', '01-grill/spec/auth.md', '01-grill/spec/cart.md']);
  assert.ok(!fs.existsSync(payloadPath(root)));

  // No spec change with a reason is accepted; Small work may omit both.
  const none = specRoot('no-change');
  const nonePrep = h.json(none, 'write-prepare.js');
  assert.strictEqual(apply(none, body(nonePrep, 'Standard', '**Spec:** No spec change: refactor only')).code, 0);
  assert.ok(!fs.existsSync(path.join(h.sessionDir(none), '01-grill', 'spec')));
  const small = specRoot('small-one');
  assert.strictEqual(apply(small, body(h.json(small, 'write-prepare.js'), 'Small', '')).code, 0);

  // Spec mode off: a "--- spec:" line is ordinary content and nothing is checked.
  const off = h.gitProject('gps-write-nospec-');
  h.ok(off, 'start.js', ['plain']);
  const offPrep = h.json(off, 'write-prepare.js');
  assert.strictEqual(offPrep.specSeparator, undefined);
  assert.strictEqual(apply(off, body(offPrep, 'Standard', '', '\n--- spec: auth ---\nnot a delta\n')).code, 0);
  assert.ok(!fs.existsSync(path.join(h.sessionDir(off), '01-grill', 'spec')));
}

{
  // --check: the same verdict as a save, nothing written; --draft saves only the draft it names.
  const root = h.gitProject('gps-check-');
  h.ok(root, 'start.js', ['checked']);
  const id = h.currentSession(root);
  h.assertFails(h.run(root, 'write-apply.js', ['--check']), 1, /No payload at/);
  const prep = h.json(root, 'write-prepare.js');
  const write = (text) => fs.writeFileSync(prep.payloadPath, text);

  write('**Size:** Standard\n\n## Notes\n\nx\n');
  const before = h.snapshot(root);
  const refused = h.run(root, 'write-apply.js', ['--check']);
  h.assertFails(refused, 1, /run write-apply\.js --check again/);
  h.assertFails(refused, 1, /nothing was written[\s\S]*Missing section "## Problem Statement"/);
  assert.strictEqual(refused.err, h.run(root, 'write-apply.js').err, 'the same problems as a save');
  assert.deepStrictEqual(h.snapshot(root), before);

  write(sections(prep.sections));
  const ready = h.snapshot(root);
  const text = h.ok(root, 'write-apply.js', ['--check']).out;
  const data = h.json(root, 'write-apply.js', ['--check']);
  const question = `Approve the design of ${id}?`;
  assert.deepStrictEqual(data, {
    sessionId: id, target: 'design', fingerprint: data.fingerprint,
    approval: { target: 'design', question, approve: 'Approve' }, answers: ['Approve', 'Request changes'],
  });
  assert.match(data.fingerprint, /^[0-9a-f]{16}$/);
  for (const line of [`Draft: ${data.fingerprint}`, `Question: ${question}`, 'Answers: Approve | Request changes']) {
    assert.ok(text.split('\n').includes(line), line);
  }
  assert.match(text, /Draft file: \.work\/sessions\/[^\n]*\.write-payload\.md\nNext: ask exactly that question[^\n]*the whole design as its preview, copied word for word, and the draft file in its description/);
  assert.ok(text.includes(`write-apply.js --draft ${data.fingerprint}`));
  assert.deepStrictEqual(h.snapshot(root), ready, '--check changes nothing');

  h.assertFails(h.run(root, 'write-apply.js', ['--check', '--draft', data.fingerprint]), 2, /cannot be used together/);

  // A draft changed after it was shown is refused before any write, and kept.
  write(sections(prep.sections).replace('Notes content.', 'Notes content, changed.'));
  const changed = h.snapshot(root);
  h.assertFails(h.run(root, 'write-apply.js', ['--draft', data.fingerprint]), 1, /nothing was written[\s\S]*--check, show the draft and ask again/);
  assert.deepStrictEqual(h.snapshot(root), changed);
  const now = h.json(root, 'write-apply.js', ['--check']).fingerprint;
  assert.notStrictEqual(now, data.fingerprint);
  h.ok(root, 'write-apply.js', ['--draft', now]);
  assert.match(fs.readFileSync(path.join(h.sessionDir(root), '01-grill', 'resume.md'), 'utf-8'), /Notes content, changed\./);

  // A Standard plan needs no approval. A save that fails before plan.md is replaced can be repeated with the same draft.
  h.ok(root, 'plan.js');
  const planPrep = h.json(root, 'write-prepare.js');
  write(h.planPayload(planPrep, [{ slug: 'a' }]));
  const plan = h.json(root, 'write-apply.js', ['--check']);
  assert.deepStrictEqual([plan.target, plan.approval, plan.answers], ['plan', null, []]);
  assert.match(h.ok(root, 'write-apply.js', ['--check']).out, /No approval needed[\s\S]*Next: \/gps ship/);
  const injector = path.join(h.tempProject(), 'deny.cjs');
  fs.writeFileSync(injector, `
    const fs = require('fs');
    const rename = fs.renameSync;
    fs.renameSync = (from, to) => { if (String(to).endsWith('plan.md')) throw new Error('injected'); return rename(from, to); };
  `);
  h.assertFails(h.run(root, 'write-apply.js', ['--draft', plan.fingerprint], { NODE_OPTIONS: `--require ${JSON.stringify(injector)}` }), 1, /injected/);
  h.ok(root, 'write-apply.js', ['--draft', plan.fingerprint]);
  h.assertFails(h.run(root, 'write-apply.js', ['--check']), 1, /Nothing to write/);
}

{
  // --check with no pointer uses the session that owns the branch and does not restore the pointer.
  const root = h.gitProject('gps-check-pointer-');
  h.ok(root, 'init.js', ['--apply']);
  const wt = h.json(root, 'start.js', ['owner', '--worktree']).worktree.path;
  const prep = h.json(wt, 'write-prepare.js');
  fs.writeFileSync(prep.payloadPath, sections(prep.sections));
  const id = h.currentSession(wt);
  const pointer = path.join(h.sessionsDir(wt), '.current-session');
  fs.rmSync(pointer);
  const res = h.ok(wt, 'write-apply.js', ['--check']);
  assert.match(res.out, new RegExp(`Approve the design of ${id}\\?`));
  assert.ok(!fs.existsSync(pointer));
  fs.rmSync(path.dirname(wt), { recursive: true, force: true });
}

h.done('write-apply.test.js');
