// tests/finish.test.js — finish.js (/gps finish), without GitHub.
// Branch, PR and issue wrap-up are covered in github-flow.test.js.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const h = require('./helpers');

{
  // A failed commit must not push, close the session, or prevent a retry.
  const root = h.gitProject('gps-fin-failed-');
  h.ok(root, 'start.js', ['failure']);
  h.writeGrill(root);
  const id = h.currentSession(root);
  const sessionDir = h.sessionDir(root);
  const before = fs.readFileSync(h.configPath(root), 'utf-8');
  const head = h.git(root, 'rev-parse', 'HEAD');
  fs.appendFileSync(path.join(root, 'app.js'), '// remaining\n');
  const hook = path.join(root, '.git', 'hooks', 'pre-commit');
  fs.writeFileSync(hook, '#!/bin/sh\necho "blocked commit" >&2\nexit 1\n', { mode: 0o755 });
  const failed = h.run(root, 'finish.js', ['--json']);
  h.assertFails(failed, 1, /Remaining changes could not be committed.*session remains open/);
  assert.match(failed.err, /Review and commit only the intended files/);
  assert.strictEqual(h.currentSession(root), id);
  assert.strictEqual(fs.readFileSync(h.configPath(root), 'utf-8'), before);
  assert.strictEqual(h.git(root, 'rev-parse', 'HEAD'), head);
  assert.ok(!fs.existsSync(path.join(sessionDir, 'INDEX.md')));
  fs.unlinkSync(hook);
  h.git(root, 'add', 'app.js');
  h.git(root, 'commit', '-qm', 'fix: explicitly reviewed changes');
  h.ok(root, 'finish.js');
  assert.ok(fs.existsSync(path.join(sessionDir, 'INDEX.md')));
  assert.match(h.git(root, 'log', '-2', '--format=%s'), /explicitly reviewed changes/);
}

{
  // On a GitHub-style session a failed commit must not push the branch.
  const root = h.gitProject('gps-fin-no-push-');
  const remote = h.tempProject('gps-fin-origin-');
  h.git(remote, 'init', '--bare', '-q');
  h.git(root, 'remote', 'add', 'origin', remote);
  h.ok(root, 'start.js', ['no-push']);
  h.writeGrill(root);
  h.git(root, 'switch', '-q', '-c', 'feat/no-push');
  const config = h.readConfig(root);
  config.git = { branch: 'feat/no-push', base_branch: 'main', pr_url: null };
  fs.writeFileSync(h.configPath(root), JSON.stringify(config));
  const before = fs.readFileSync(h.configPath(root), 'utf-8');
  const id = h.currentSession(root);
  fs.appendFileSync(path.join(root, 'app.js'), '// remaining\n');
  fs.writeFileSync(path.join(root, '.git', 'hooks', 'pre-commit'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  h.assertFails(h.run(root, 'finish.js'), 1, /session remains open/);
  assert.strictEqual(h.git(root, '--git-dir', remote, 'for-each-ref', '--format=%(refname)', 'refs/heads'), '');
  assert.strictEqual(h.git(root, 'branch', '--show-current'), 'feat/no-push');
  assert.strictEqual(h.currentSession(root), id);
  assert.strictEqual(fs.readFileSync(h.configPath(root), 'utf-8'), before);
  assert.ok(!fs.existsSync(path.join(h.sessionDir(root), 'INDEX.md')));
}

{
  const root = h.gitProject();
  h.ok(root, 'start.js', ['older']);
  const olderId = h.currentSession(root);
  h.ok(root, 'start.js', ['fin']);
  const id = h.currentSession(root);
  const sessionDir = h.sessionDir(root);
  const indexPath = path.join(sessionDir, 'INDEX.md');

  h.assertFails(h.run(root, 'finish.js', ['extra']), 2);
  h.assertFails(h.run(root, 'finish.js'), 1, /grill phase is not written/);
  h.writeGrill(root);
  h.ok(root, 'plan.js');
  h.assertFails(h.run(root, 'finish.js'), 1, /plan and tickets are not written/);
  const prep = h.json(root, 'write-prepare.js');
  fs.writeFileSync(prep.payloadPath, h.planPayload(prep, [{ slug: 'a' }, { slug: 'b' }]));
  h.ok(root, 'write-apply.js');
  h.completeTicket(root, 1, 'a');

  // Pending tickets -> refused, nothing changed.
  const configBefore = fs.readFileSync(h.configPath(root), 'utf-8');
  h.assertFails(h.run(root, 'finish.js'), 1, /1 of 2 ticket\(s\) not Done: 02-b/);
  assert.ok(!fs.existsSync(indexPath));
  assert.strictEqual(fs.readFileSync(h.configPath(root), 'utf-8'), configBefore);
  assert.strictEqual(h.currentSession(root), id);

  // --keep-issue on a session without an issue: ignored with a warning.
  h.completeTicket(root, 2, 'b');
  fs.appendFileSync(path.join(root, 'app.js'), '// hook log line\n');
  h.assertFails(h.run(root, 'finish.js'), 1, /Remaining changes/);
  h.git(root, 'add', 'app.js');
  h.git(root, 'commit', '-qm', 'chore: reviewed hook output');
  const res = h.ok(root, 'finish.js', ['--keep-issue']);
  assert.match(res.err, /--keep-issue ignored: this session has no GitHub issue/);
  assert.match(res.out, /✅ Session complete: .*fin/);
  assert.doesNotMatch(res.out, /Committed .* remaining/);
  assert.match(res.out, new RegExp(`Unfinished sessions: ${olderId}\\. Next: ask the user whether to switch to one \\(set-current\\.js <session-id> --confirmed\\)`));
  assert.strictEqual(h.git(root, 'log', '-2', '--format=%s'), `chore(gps): finish ${id}\nchore: reviewed hook output`);
  assert.strictEqual(h.git(root, 'status', '--porcelain', '--', '.work'), '', 'INDEX.md and the finished state are committed');
  const index = fs.readFileSync(indexPath, 'utf-8');
  assert.match(index, /✅ 01 a — \[ticket\]\(02-plan\/tickets\/01-a\.md\) · \[log\]\(03-implement\/01-a\/commit-log\.md\)/);
  assert.match(index, /✅ 02 b/);
  assert.doesNotMatch(index, /## Remaining changes/);
  assert.match(index, /## Timeline[\s\S]*\| session_finished \|/);
  for (const [, link] of index.matchAll(/\]\(([^)]+)\)/g)) assert.ok(fs.existsSync(path.join(sessionDir, link)), link);
  const config = JSON.parse(fs.readFileSync(path.join(sessionDir, '.session-config.json'), 'utf-8'));
  assert.ok(config.finished_at);
  assert.strictEqual(config.current_phase, 'finished');
  assert.ok(!fs.existsSync(path.join(h.sessionsDir(root), '.current-session')));

  // A finished session is never picked again.
  fs.writeFileSync(path.join(h.sessionsDir(root), '.current-session'), id);
  h.assertFails(h.run(root, 'finish.js'), 1, /already finished/);
  h.ok(root, 'set-current.js', [olderId, '--confirmed']);
}

{
  // Bounded session (resume saved, no plan) may finish; no unfinished sessions left.
  const root = h.tempProject();
  h.ok(root, 'start.js', ['bounded']);
  h.writeGrill(root);
  const dir = h.sessionDir(root);
  const data = h.json(root, 'finish.js');
  assert.deepStrictEqual(data.unfinished, []);
  assert.strictEqual(data.leftover.sha, null, 'not a git repo: nothing to commit');
  assert.match(fs.readFileSync(path.join(dir, 'INDEX.md'), 'utf-8'), /Complete \(bounded: no plan or tickets\)/);
}

{
  // Bounded issue session: finish asks first, changing nothing until it has the answer.
  const root = h.tempProject();
  h.ok(root, 'start.js', ['--issue', 'Crash']);
  h.writeGrill(root);
  const config = h.readConfig(root);
  config.issue = { number: 7, url: 'https://github.com/acme/app/issues/7' };
  fs.writeFileSync(h.configPath(root), JSON.stringify(config));
  const res = h.run(root, 'finish.js');
  h.assertFails(res, 1, /reports issue #7; nothing was changed/);
  assert.match(res.err, /Ask the user "Close issue #7 as well\?", then run finish\.js --close-issue \(yes\) or --keep-issue \(no\)/);
  h.assertFails(h.run(root, 'finish.js', ['--close-issue', '--keep-issue']), 2, /not both/);
  assert.ok(!fs.existsSync(path.join(h.sessionDir(root), 'INDEX.md')));
}

{
  // A session that wrote its changelog fragment: finish commits it with the
  // session record; INDEX.md and the output name the bump.
  const root = h.gitProject('gps-fin-cl-');
  h.shipReady(root, 'Add thing', ['a']);
  h.completeTicket(root, 1, 'a');
  const id = h.currentSession(root);
  const prep = h.json(root, 'changelog-prepare.js');
  fs.writeFileSync(prep.payloadPath, '- Thing added\n- Other thing\n');
  h.ok(root, 'changelog-apply.js', ['--bump', 'major', '--reason', 'removes x']);
  const res = h.ok(root, 'finish.js');
  assert.match(res.out, /📝 Changelog: major \(2 bullet\(s\)\)/);
  assert.doesNotMatch(res.out, /CHANGELOG\.md/);
  assert.strictEqual(h.git(root, 'log', '-1', '--format=%s'), `chore(gps): finish ${id}`);
  assert.match(h.git(root, 'show', '--name-only', '--format=', 'HEAD'), new RegExp(`^\\.work/changelog/${id}\\.md$`, 'm'));
  assert.ok(!fs.existsSync(path.join(root, 'CHANGELOG.md')));
  const sessionDir = path.join(h.sessionsDir(root), id);
  const index = fs.readFileSync(path.join(sessionDir, 'INDEX.md'), 'utf-8');
  assert.match(index, new RegExp(`## Changelog\\n\\n- \\*\\*Bump:\\*\\* major\\n- \\*\\*Reason:\\*\\* removes x\\n- \\*\\*Fragment:\\*\\* \\[${id}\\.md\\]\\(\\.\\./\\.\\./changelog/${id}\\.md\\) \\(merged into the CHANGELOG at release\\)\\n`));
  for (const [, link] of index.matchAll(/\]\(([^)]+)\)/g)) assert.ok(fs.existsSync(path.join(sessionDir, link)), link);

  // Without a changelog entry: no section, no line.
  const plain = h.gitProject('gps-fin-nocl-');
  h.shipReady(plain, 'Plain', ['a']);
  h.completeTicket(plain, 1, 'a');
  const out = h.ok(plain, 'finish.js').out;
  assert.doesNotMatch(out, /CHANGELOG/);
}

{
  // Scratch cleanup on finish, per scratch.cleanupOnFinish in .work/gps-config.json.
  // A finished session with a build tree and an evidence file in its scratch dir.
  const sessionConfig = (root, id) => JSON.parse(fs.readFileSync(path.join(h.sessionsDir(root), id, '.session-config.json'), 'utf-8'));
  const finished = (name, scratch, args = []) => {
    const root = h.gitProject(`gps-fin-sc-${name}-`);
    h.shipReady(root, 'Scratchy', ['a']);
    h.completeTicket(root, 1, 'a');
    const id = h.currentSession(root);
    const scratchDir = path.join(root, '.scratch', 'tests', id);
    fs.mkdirSync(path.join(scratchDir, 'build'), { recursive: true });
    fs.mkdirSync(path.join(scratchDir, 'evidence'), { recursive: true });
    fs.writeFileSync(path.join(scratchDir, 'build', 'obj.bin'), 'x'.repeat(2048));
    fs.writeFileSync(path.join(scratchDir, 'evidence', 'run.log'), 'ok\n');
    if (scratch) {
      fs.writeFileSync(path.join(root, '.work', 'gps-config.json'),
        JSON.stringify({ github: { enabled: false }, scratch: { cleanupOnFinish: scratch } }));
    }
    const data = h.json(root, 'finish.js', args);
    return { root, id, scratchDir, data, events: sessionConfig(root, id).history.map((e) => e.event) };
  };

  // Default policy (build-artifacts): the build tree goes, the evidence stays.
  const def = finished('default');
  assert.ok(!fs.existsSync(path.join(def.scratchDir, 'build')));
  assert.strictEqual(fs.readFileSync(path.join(def.scratchDir, 'evidence', 'run.log'), 'utf-8'), 'ok\n');
  assert.strictEqual(def.data.scratch.policy, 'build-artifacts');
  assert.deepStrictEqual(def.data.scratch.removed, [`.scratch/tests/${def.id}/build`]);
  assert.strictEqual(def.data.scratch.freedBytes, 2048);
  assert.deepStrictEqual(def.data.scratch.failures, []);
  assert.ok(def.events.indexOf('session_finished') < def.events.indexOf('scratch_cleaned'));
  const cleaned = sessionConfig(def.root, def.id).history.find((e) => e.event === 'scratch_cleaned');
  assert.deepStrictEqual(cleaned.detail, { policy: 'build-artifacts', removed: [`.scratch/tests/${def.id}/build`], freedBytes: 2048 });
  assert.strictEqual(h.git(def.root, 'status', '--porcelain', '--', '.work'), '', 'the scratch_cleaned event is committed');
  assert.match(h.git(def.root, 'show', 'HEAD:.work/sessions/' + def.id + '/.session-config.json'), /scratch_cleaned/);

  // Human output: one line.
  const text = finished('text');
  assert.ok(text.data.scratch.removed.length === 1);
  const again = h.gitProject('gps-fin-sc-out-');
  h.shipReady(again, 'Out', ['a']);
  h.completeTicket(again, 1, 'a');
  const sid = h.currentSession(again);
  fs.mkdirSync(path.join(again, '.scratch', 'tests', sid, 'build'), { recursive: true });
  fs.writeFileSync(path.join(again, '.scratch', 'tests', sid, 'build', 'o'), 'x');
  assert.match(h.ok(again, 'finish.js').out, /🧹 Scratch: removed 1 build tree\(s\), freed 1 B \(policy build-artifacts\)/);

  // none: everything kept, no event, no line.
  const none = finished('none', 'none');
  assert.ok(fs.existsSync(path.join(none.scratchDir, 'build', 'obj.bin')));
  assert.ok(!none.events.includes('scratch_cleaned'));
  assert.deepStrictEqual(none.data.scratch.removed, []);

  // all: the whole session scratch dir goes.
  const all = finished('all', 'all');
  assert.ok(!fs.existsSync(all.scratchDir));
  assert.deepStrictEqual(all.data.scratch.removed, [`.scratch/tests/${all.id}`]);
  assert.ok(all.events.includes('scratch_cleaned'));

  // Nothing to remove (no scratch dir at all): no event.
  const bare = h.gitProject('gps-fin-sc-bare-');
  h.shipReady(bare, 'Bare', ['a']);
  h.completeTicket(bare, 1, 'a');
  fs.rmSync(path.join(bare, '.scratch'), { recursive: true, force: true });
  const bareId = h.currentSession(bare);
  const bareRes = h.json(bare, 'finish.js');
  assert.deepStrictEqual(bareRes.scratch.removed, []);
  assert.ok(!sessionConfig(bare, bareId).history.some((e) => e.event === 'scratch_cleaned'));

  // A refused finish (ticket not Done) touches no scratch file.
  const refused = h.gitProject('gps-fin-sc-refused-');
  h.shipReady(refused, 'Refused', ['a', 'b']);
  h.completeTicket(refused, 1, 'a');
  const rid = h.currentSession(refused);
  const rBuild = path.join(refused, '.scratch', 'tests', rid, 'build');
  fs.mkdirSync(rBuild, { recursive: true });
  fs.writeFileSync(path.join(rBuild, 'obj.bin'), 'x');
  h.assertFails(h.run(refused, 'finish.js'), 1, /not Done/);
  assert.ok(fs.existsSync(path.join(rBuild, 'obj.bin')));
}

{
  // Two worktree sessions run small work in parallel: each finish prints merge
  // and worktree-removal steps, never switches branch, and both branches merge
  // into main with no conflict (the pointer is cleared in each finish commit).
  const root = h.gitProject('gps-fin-wt-');
  h.ok(root, 'init.js', ['--apply']);
  const trees = ['alpha', 'beta'].map((name) => {
    const wt = h.json(root, 'start.js', [name, '--worktree']).worktree.path;
    h.writeGrill(wt);
    fs.writeFileSync(path.join(wt, `${name}.js`), `// ${name}\n`);
    h.git(wt, 'add', `${name}.js`);
    h.git(wt, 'commit', '-qm', `feat: ${name}`);
    return { name, wt };
  });
  for (const { name, wt } of trees) {
    const res = h.ok(wt, 'finish.js');
    assert.match(res.out, new RegExp(`🔀 Merge feat/${name} into main from the checkout that has main`));
    assert.match(res.out, /🌳 Worktree .+ is no longer needed after the merge: git worktree remove .+ \(gps never removes it\)/);
    assert.doesNotMatch(res.out + res.err, /Pull request|Still on/);
    assert.strictEqual(h.git(wt, 'branch', '--show-current'), `feat/${name}`);
    assert.ok(fs.existsSync(wt), 'the worktree is left in place');
    assert.ok(!fs.existsSync(path.join(wt, '.work', 'sessions', '.current-session')));
  }
  h.git(root, 'merge', '-q', '--no-ff', '-m', 'merge alpha', 'feat/alpha');
  h.git(root, 'merge', '-q', '--no-ff', '-m', 'merge beta', 'feat/beta');
  assert.ok(fs.existsSync(path.join(root, 'alpha.js')) && fs.existsSync(path.join(root, 'beta.js')));
  assert.ok(!fs.existsSync(path.join(root, '.work', 'sessions', '.current-session')));
  assert.strictEqual(fs.readdirSync(h.sessionsDir(root)).filter((d) => !d.startsWith('.')).length, 2);
  for (const { wt } of trees) h.git(root, 'worktree', 'remove', '--force', wt);
}

{
  // A session stacked on an open session's branch: its finish deletes the
  // pointer, and merging it into that branch deletes the open session's
  // pointer too. The next command restores it from the busy branch (ADR 0002).
  const root = h.gitProject('gps-fin-stack-');
  h.ok(root, 'init.js', ['--apply']);
  const started = h.json(root, 'start.js', ['first', '--worktree']);
  const a = started.worktree.path;
  h.writeGrill(a);
  h.writePlan(a, ['one']);
  const aBranch = h.git(a, 'branch', '--show-current');
  const b = h.json(a, 'start.js', ['second', '--worktree', '--base', aBranch]).worktree.path;
  h.writeGrill(b);
  fs.writeFileSync(path.join(b, 'second.js'), '// second\n');
  h.git(b, 'add', 'second.js');
  h.git(b, 'commit', '-qm', 'feat: second');
  h.ok(b, 'finish.js');
  h.git(a, 'merge', '-q', '--no-ff', '-m', 'merge second', h.git(b, 'branch', '--show-current'));
  const pointer = path.join(a, '.work', 'sessions', '.current-session');
  assert.ok(!fs.existsSync(pointer), 'the merge deleted the pointer');
  const res = h.ok(a, 'status.js', ['--json']);
  assert.match(res.err, new RegExp(`restored ${started.sessionId}, the unfinished session on the checked-out branch ${aBranch}`));
  assert.strictEqual(JSON.parse(res.out).current.sessionId, started.sessionId);
  assert.strictEqual(fs.readFileSync(pointer, 'utf-8'), started.sessionId);
  for (const wt of [b, a]) h.git(root, 'worktree', 'remove', '--force', wt);
}

// A session on a project with a commit; `files` are committed after start.
function shortcutSession(name, files) {
  const root = h.gitProject('gps-fin-shortcuts-');
  h.ok(root, 'start.js', [name]);
  h.writeGrill(root);
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  }
  if (Object.keys(files).length > 0) {
    h.git(root, 'add', '-f', ...Object.keys(files));
    h.git(root, 'commit', '-qm', 'feat: work');
  }
  return root;
}

const indexOf = (root) => fs.readFileSync(path.join(h.sessionsDir(root), fs.readdirSync(h.sessionsDir(root)).find((n) => /__/.test(n)), 'INDEX.md'), 'utf-8');

{
  // Branchless session: shortcuts since start_commit are listed in the output and INDEX.md.
  const root = shortcutSession('short', {
    'src/a.js': 'const x = 1;\nconst y = 2; // shortcut: hardcoded limit\n',
    'src/b.py': '# shortcut: no retry yet\n',
    'notes.md': 'Write `shortcut:` comments; see .work/ for details. <!-- shortcut: html note -->\n',
    '.work/extra.md': '// shortcut: not ours\n',
  });
  const res = h.ok(root, 'finish.js');
  assert.match(res.out, /🪢 Shortcuts \(3\):\n {3}notes\.md:1 — html note\n {3}src\/a\.js:2 — hardcoded limit\n {3}src\/b\.py:1 — no retry yet\n/);
  assert.match(res.out, /\nNext: \/idea capture [^\n]*\n?$/);
  assert.doesNotMatch(res.out, /not ours/);
  const index = indexOf(root);
  assert.match(index, /## Shortcuts\n\n- notes\.md:1 — html note\n- src\/a\.js:2 — hardcoded limit\n- src\/b\.py:1 — no retry yet\n/);
  assert.doesNotMatch(index, /not ours/);
}

{
  // --json carries the list; a backtick-quoted mention in markdown is not a shortcut.
  const root = shortcutSession('shortjson', { 'README.md': 'Use `shortcut:` for gaps. Also "shortcut: x".\n', 'a.js': '/* shortcut: block */\n' });
  const data = h.json(root, 'finish.js');
  assert.deepStrictEqual(data.shortcuts, [{ file: 'a.js', line: 1, text: 'block' }]);
}

{
  // No shortcuts: no block, no section, no capture hint; the list is empty in --json.
  const root = shortcutSession('noshort', { 'plain.js': 'const z = 3;\n' });
  const res = h.ok(root, 'finish.js', ['--json']);
  assert.deepStrictEqual(JSON.parse(res.out).shortcuts, []);
  assert.doesNotMatch(indexOf(root), /## Shortcuts/);
  const text = h.ok(shortcutSession('noshorttext', {}), 'finish.js').out;
  assert.doesNotMatch(text, /Shortcuts|\/idea capture/);
  assert.match(text, /No unfinished sessions\. Next: \/gps start/);
}

{
  // A session started before start_commit existed finishes with no collection and no error.
  const root = shortcutSession('older', { 'a.js': '// shortcut: unseen\n' });
  const config = h.readConfig(root);
  delete config.start_commit;
  fs.writeFileSync(h.configPath(root), JSON.stringify(config));
  const res = h.ok(root, 'finish.js');
  assert.doesNotMatch(res.out, /Shortcuts|\/idea capture/);
  assert.match(res.out, /Session complete/);
  assert.doesNotMatch(indexOf(root), /## Shortcuts/);
}

// Spec mode (.work/specs/ exists): coverage and re-validation before anything is committed,
// then the delta is merged into the living specs and committed with the session record.
const write = (root, rel, text) => {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), text);
};
const SPEC_AUTH = '# Auth\n\n## Purpose\n\nLet people sign in.\n\n## Requirements\n\n'
  + '### Requirement: Sign in\nThe system SHALL accept valid credentials.\n\n#### Scenario: Valid login\n- WHEN the user gives valid credentials\n- THEN the user is signed in\n\n'
  + '### Requirement: Old name\nThe system SHALL expire idle sessions.\n\n#### Scenario: Idle\n- WHEN a session is idle\n- THEN it expires\n';
const SPEC_LEGACY = '# Legacy\n\n## Purpose\n\nOld behavior.\n\n## Requirements\n\n### Requirement: Legacy login\nThe system SHALL keep the old login.\n\n#### Scenario: Old\n- WHEN w\n- THEN t\n';
const DELTA_AUTH = '## RENAMED Requirements\n\n- FROM: Old name\n- TO: Session expiry\n\n'
  + '## MODIFIED Requirements\n\n### Requirement: Sign in\nThe system SHALL accept valid credentials and lock after three bad passwords.\n\n'
  + '#### Scenario: Valid login\n- WHEN the user gives valid credentials\n- THEN the user is signed in\n\n#### Scenario: Lockout\n- WHEN three bad passwords arrive\n- THEN the account locks\n\n'
  + '## ADDED Requirements\n\n### Requirement: Audit\nThe system SHALL log every sign-in.\n\n#### Scenario: Logged\n- WHEN a user signs in\n- THEN an entry is written\n';
const DELTA_CART = '## Purpose\n\nShop.\n\n## ADDED Requirements\n\n### Requirement: Add item\nThe cart SHALL hold items.\n\n#### Scenario: Add item\n- WHEN an item is added\n- THEN the cart holds it\n';
const DELTA_LEGACY = '## REMOVED Requirements\n\n### Requirement: Legacy login\nSuperseded by Sign in.\n';
const CRITERIA = '**Acceptance Criteria:**\n- [ ] `auth/Valid login` and `auth/Lockout` hold\n- [ ] `auth/Logged` is written; `cart/Add item` works\n\n**Notes:**\n\nNone.';

// Saves the grill with spec blocks; `head` goes before the first heading.
function specGrill(root, size, blocks = '', head = '') {
  const prep = h.json(root, 'write-prepare.js');
  const fields = prep.fields.map((f) => `**${f}:** ${f === 'Size' ? size : 'Filled.'}\n`).join('');
  fs.writeFileSync(prep.payloadPath, `${fields}${head}\n${prep.sections.map((x) => `## ${x}\n\n${x} content.\n`).join('\n')}\n${blocks}`);
  return h.ok(root, 'write-apply.js');
}
const specProject = (prefix) => {
  const root = h.gitProject(prefix);
  write(root, '.work/specs/auth/spec.md', SPEC_AUTH);
  write(root, '.work/specs/legacy/spec.md', SPEC_LEGACY);
  return root;
};
const specEvents = (root, id) => JSON.parse(fs.readFileSync(path.join(h.sessionsDir(root), id, '.session-config.json'), 'utf-8')).history.map((e) => e.event);
const livingText = (root, capability) => fs.readFileSync(path.join(root, '.work', 'specs', capability, 'spec.md'), 'utf-8');

{
  // A planned session with a delta over three capabilities, every ticket Done.
  const built = () => {
    const root = specProject('gps-fin-spec-src-');
    h.ok(root, 'start.js', ['specced']);
    specGrill(root, 'Standard', `--- spec: auth ---\n${DELTA_AUTH}\n--- spec: cart ---\n${DELTA_CART}\n--- spec: legacy ---\n${DELTA_LEGACY}`);
    h.writePlan(root, [{ slug: 'a', body: CRITERIA }]);
    h.completeTicket(root, 1, 'a');
    return { root };
  };
  const ready = () => h.copyFixture('finish-spec', 'gps-fin-spec-', built).root;
  const ticketOf = (root) => path.join(h.sessionDir(root), '02-plan', 'tickets', '01-a.md');

  // A scenario no ticket names (exactly, case matters; a longer name is another scenario) refuses, listing each, before anything changes.
  const root = ready();
  const id = h.currentSession(root);
  const ticket = fs.readFileSync(ticketOf(root), 'utf-8');
  fs.writeFileSync(ticketOf(root), ticket.replace('`auth/Valid login` and `auth/Lockout` hold', '`auth/Valid login` and `auth/Lockout again` hold').replace('`auth/Logged` is', '`auth/logged` is'));
  const head = h.git(root, 'rev-parse', 'HEAD');
  const before = fs.readFileSync(h.configPath(root), 'utf-8');
  const refused = h.run(root, 'finish.js');
  h.assertFails(refused, 1, /2 spec delta scenario\(s\) named by no Done ticket's Acceptance Criteria: auth\/Logged, auth\/Lockout\. Nothing was changed/);
  assert.match(refused.err, /spec\.js amend <capability> --from <file>/);
  assert.strictEqual(h.git(root, 'rev-parse', 'HEAD'), head);
  assert.strictEqual(fs.readFileSync(h.configPath(root), 'utf-8'), before);
  assert.strictEqual(livingText(root, 'auth'), SPEC_AUTH);
  assert.ok(!fs.existsSync(path.join(root, '.work', 'specs', 'cart')));
  assert.ok(!fs.existsSync(path.join(h.sessionDir(root), 'INDEX.md')));
  assert.strictEqual(h.currentSession(root), id);

  // Covered: finish merges the delta, creating, changing and deleting spec files.
  fs.writeFileSync(ticketOf(root), ticket);
  const res = h.ok(root, 'finish.js');
  assert.match(res.out, /📐 Spec merged into \.work\/specs\/: auth \+1 ~1 -0 →1, cart \+1 ~0 -0 →0, legacy \+0 ~0 -1 →0/);
  const auth = livingText(root, 'auth');
  assert.match(auth, /### Requirement: Session expiry\n\nThe system SHALL expire idle sessions\./);
  assert.doesNotMatch(auth, /Old name/);
  assert.match(auth, /accept valid credentials and lock after three bad passwords/);
  assert.match(auth, /### Requirement: Audit/);
  assert.match(livingText(root, 'cart'), /^# Cart\n\n## Purpose\n\nShop\.\n\n## Requirements\n\n### Requirement: Add item/);
  assert.ok(!fs.existsSync(path.join(root, '.work', 'specs', 'legacy')), 'a merge that leaves no requirement deletes the file');
  assert.match(h.ok(root, 'spec.js', ['validate']).out, /2 living specs valid/);
  assert.strictEqual(specEvents(root, id).filter((e) => e === 'spec_merged').length, 1);
  assert.ok(specEvents(root, id).indexOf('spec_merged') < specEvents(root, id).indexOf('session_finished'));

  // The session's finish commit holds the merged specs; INDEX.md lists the counts.
  assert.strictEqual(h.git(root, 'log', '-1', '--format=%s'), `chore(gps): finish ${id}`);
  const files = h.git(root, 'show', '--name-only', '--format=', 'HEAD').split('\n');
  for (const file of ['.work/specs/auth/spec.md', '.work/specs/cart/spec.md', '.work/specs/legacy/spec.md']) assert.ok(files.includes(file), file);
  assert.strictEqual(h.git(root, 'status', '--porcelain', '--', '.work'), '');
  const index = indexOf(root);
  assert.match(index, /## Spec changes\n\n- auth \+1 ~1 -0 →1\n- cart \+1 ~0 -0 →0\n- legacy \+0 ~0 -1 →0\n/);
  assert.match(index, /\| spec_merged \|/);

  // A living spec changed on the branch after the grill (a newer base merged in): refuses with the errors.
  const moved = ready();
  write(moved, '.work/specs/auth/spec.md', SPEC_AUTH.replace('### Requirement: Sign in', '### Requirement: Log in').replace('### Requirement: Old name', '### Requirement: Idle expiry'));
  const movedHead = h.git(moved, 'rev-parse', 'HEAD');
  const stale = h.run(moved, 'finish.js');
  h.assertFails(stale, 1, /The spec delta no longer applies to the living specs on this branch; nothing was changed/);
  assert.match(stale.err, /auth: RENAMED FROM "Old name": no such requirement/);
  assert.match(stale.err, /auth: MODIFIED "Sign in": no such requirement/);
  assert.doesNotMatch(stale.err, /cart:|legacy:/);
  assert.match(stale.err, /spec\.js amend <capability> --from <file>/);
  assert.strictEqual(h.git(moved, 'rev-parse', 'HEAD'), movedHead);
  assert.ok(!fs.existsSync(path.join(moved, '.work', 'specs', 'cart')));
  assert.ok(!fs.existsSync(path.join(h.sessionDir(moved), 'INDEX.md')));

  // The hint works: amend the delta to the new base, then finish merges it.
  const amended = '## MODIFIED Requirements\n\n### Requirement: Log in\nThe system SHALL lock after three bad passwords.\n\n#### Scenario: Lockout\n- WHEN three bad passwords arrive\n- THEN the account locks\n';
  write(moved, '.scratch/amended.md', amended);
  h.ok(moved, 'spec.js', ['amend', 'auth', '--from', path.join(moved, '.scratch', 'amended.md')]);
  const dropped = ticket.replace(/- \[ \] `auth\/Logged`.*\n/, '- [ ] `cart/Add item` works\n');
  assert.notStrictEqual(dropped, ticket, 'the ticket drops auth/Logged');
  fs.writeFileSync(ticketOf(moved), dropped);
  h.json(moved, 'finish.js');
  assert.match(livingText(moved, 'auth'), /Requirement: Log in\n\nThe system SHALL lock after three bad passwords\./);

  // AIDB link: after the merge the living specs are sent with the session and its renames.
  const link = (enabled) => {
    const project = ready();
    const file = path.join(project, '.work', 'gps-config.json');
    fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(fs.readFileSync(file, 'utf-8')), aidb: { enabled } }));
    const log = `${project}.aidb.log`;
    const env = { GPS_AIDB_BIN: path.join(__dirname, 'fixtures', 'aidb-stub.js'), AIDB_STUB_LOG: log };
    const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf-8').trim().split('\n').map((line) => JSON.parse(line)) : []);
    const inputs = () => calls().map((c) => ({ command: c.args[1], input: JSON.parse(c.stdin) }));
    const sends = () => inputs().filter((c) => c.command === 'record-specs').map((c) => c.input);
    return { root: project, env, log, inputs, sends };
  };

  // A finish that stops after `spec_merged` sends again when it is run again.
  const linked = link(true);
  const hook = path.join(linked.root, '.git', 'hooks', 'pre-commit');
  fs.writeFileSync(hook, '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  h.assertFails(h.run(linked.root, 'finish.js', [], linked.env), 1, /Session record commit failed/);
  const [sent] = linked.sends();
  assert.strictEqual(sent.session, id);
  assert.deepStrictEqual(sent.specs.map((s) => [s.capability, s.renamed]), [['auth', [{ from: 'Old name', to: 'Session expiry' }]], ['cart', undefined]]);
  assert.deepStrictEqual(sent.specs[0].requirements.map((r) => r.name), ['Sign in', 'Session expiry', 'Audit']);
  const sequence = linked.inputs().map((c) => c.input.event || c.command);
  assert.ok(sequence.indexOf('spec_merged') < sequence.indexOf('record-specs'), 'sent after the merge');
  assert.deepStrictEqual(linked.inputs().find((c) => c.input.event === 'spec_merged').input.spec.map((s) => s.capability), ['auth', 'cart', 'legacy']);
  fs.unlinkSync(hook);
  h.ok(linked.root, 'finish.js', [], linked.env);
  assert.deepStrictEqual(linked.sends(), [sent, sent]);
  assert.strictEqual(specEvents(linked.root, id).filter((e) => e === 'spec_merged').length, 1);

  // A failed send warns once; the finish goes on and its step is still stored.
  const old = link(true);
  const warned = h.ok(old.root, 'finish.js', [], { ...old.env, AIDB_STUB_NO_SPECS: '1' });
  assert.strictEqual(warned.err.match(/Specs not stored in AIDB/g).length, 1, warned.err);
  assert.match(warned.err, /storing specs needs aidb 0\.5\.0 or newer\. Run \/gps config --enable-aidb --step link to send them again\./);
  assert.match(warned.out, /Session complete/);
  const after = old.inputs().map((c) => c.input.event || c.command);
  assert.ok(after.indexOf('record-specs') < after.indexOf('session_finished'), after.join());

  const off = link(false);
  h.ok(off.root, 'finish.js', [], off.env);
  assert.deepStrictEqual(off.inputs(), []);

  for (const project of [linked, old, off]) fs.rmSync(project.log, { force: true });
}

{
  // A bounded (Small) session: the delta merges, and no ticket has to name its scenarios.
  const root = specProject('gps-fin-spec-small-');
  h.ok(root, 'start.js', ['small']);
  specGrill(root, 'Small', `--- spec: auth ---\n${DELTA_AUTH}`);
  const data = h.json(root, 'finish.js');
  assert.deepStrictEqual(data.spec, [{ capability: 'auth', added: 1, modified: 1, removed: 0, renamed: 1 }]);
  assert.match(livingText(root, 'auth'), /### Requirement: Audit/);
  assert.match(indexOf(root), /Complete \(bounded: no plan or tickets\)[\s\S]*## Spec changes\n\n- auth \+1 ~1 -0 →1\n/);
  assert.match(h.git(root, 'show', '--name-only', '--format=', 'HEAD'), /^\.work\/specs\/auth\/spec\.md$/m);

  // The last requirement of the only capability removed: the file goes, spec mode stays on.
  const only = h.gitProject('gps-fin-spec-last-');
  write(only, '.work/specs/legacy/spec.md', SPEC_LEGACY);
  h.ok(only, 'start.js', ['last']);
  specGrill(only, 'Small', `--- spec: legacy ---\n${DELTA_LEGACY}`);
  h.ok(only, 'finish.js');
  assert.ok(!fs.existsSync(path.join(only, '.work', 'specs', 'legacy')));
  assert.ok(fs.existsSync(path.join(only, '.work', 'specs', '.gitkeep')));
  assert.match(h.git(only, 'ls-files', '.work/specs'), /\.gitkeep/);
}

{
  // Spec mode without a delta (Small work may omit it): nothing about specs in the output, INDEX.md or --json.
  const root = specProject('gps-fin-spec-none-');
  h.ok(root, 'start.js', ['nodelta']);
  specGrill(root, 'Small');
  const data = h.json(root, 'finish.js');
  assert.ok(!('spec' in data));
  assert.doesNotMatch(indexOf(root), /Spec changes|spec_merged/);
  assert.strictEqual(livingText(root, 'auth'), SPEC_AUTH);

  // With the AIDB link on it sends no specs at finish either.
  const linked = specProject('gps-fin-spec-none-aidb-');
  h.ok(linked, 'start.js', ['nodelta']);
  specGrill(linked, 'Small');
  const config = path.join(linked, '.work', 'gps-config.json');
  fs.writeFileSync(config, JSON.stringify({ ...JSON.parse(fs.readFileSync(config, 'utf-8')), aidb: { enabled: true } }));
  const log = `${linked}.aidb.log`;
  h.ok(linked, 'finish.js', [], { GPS_AIDB_BIN: path.join(__dirname, 'fixtures', 'aidb-stub.js'), AIDB_STUB_LOG: log });
  assert.doesNotMatch(fs.readFileSync(log, 'utf-8'), /record-specs/);
  fs.rmSync(log);
}

h.done('finish.test.js');
