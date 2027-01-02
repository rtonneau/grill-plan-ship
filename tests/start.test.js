// tests/start.test.js — start.js (/gps start [--issue])
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const h = require('./helpers');
const { initSession } = require('../skills/gps/scripts/lib/session-init');

{
  // Creates the session, its scratch dir, the .scratch/ .gitignore entry and the pointer; .work/ is not ignored.
  const root = h.tempProject();
  const res = h.ok(root, 'start.js', ['feat']);
  assert.match(res.out, /✅ Session started: \d{4}-\d{2}-\d{2}__feat\n/);
  assert.match(res.out, /\nNext: run the grill[^\n]*write the draft \(write-prepare\.js\) and check it \(write-apply\.js --check\), which prints the approval question/);
  const id = h.currentSession(root);
  assert.match(id, /^\d{4}-\d{2}-\d{2}__feat$/);
  assert.ok(fs.existsSync(path.join(root, '.scratch', 'tests', id)));
  const gitignore = fs.readFileSync(path.join(root, '.gitignore'), 'utf-8');
  assert.doesNotMatch(gitignore, /^\.work\/$/m);
  assert.match(gitignore, /^\.scratch\/$/m);
  assert.doesNotMatch(gitignore, /\.current-session|\.pending-seeds|\.write-payload|\.changelog-payload/, 'the state files are committed, not ignored');
  assert.deepStrictEqual(fs.readdirSync(h.sessionDir(root)).sort(), ['.session-config.json', '01-grill']);
  assert.deepStrictEqual(h.history(root).map((e) => [e.event, e.phase]), [['session_started', 'grill']]);
  assert.strictEqual(h.readConfig(root).current_phase, 'grill');
  assert.ok(!h.readConfig(root).start_commit, 'no repo: no starting commit');
  assert.strictEqual(JSON.parse(fs.readFileSync(path.join(root, '.work', 'gps-config.json'), 'utf-8')).github.enabled, false);

  // Re-running the same day resumes the session and never touches it.
  const resume = path.join(h.sessionDir(root), '01-grill', 'resume.md');
  fs.writeFileSync(resume, 'FILLED');
  const before = fs.readFileSync(h.configPath(root), 'utf-8');
  const again = h.ok(root, 'start.js', ['feat']);
  assert.match(again.out, new RegExp(`^↩️ Session ${id} already exists and is not finished\\.\\nPhase: plan-not-started\\n`));
  assert.match(again.out, /\nLast activity: .+ \(idle 0 day\(s\)\)\nCurrent session: yes\n\nNext: \/gps plan — /);
  assert.doesNotMatch(again.out, /Tickets:|\/gps status/);
  assert.strictEqual(again.err, '');
  assert.strictEqual(fs.readFileSync(resume, 'utf-8'), 'FILLED');
  assert.strictEqual(fs.readFileSync(h.configPath(root), 'utf-8'), before);
}

// Every file under the project, with its content: what "writes nothing" compares.
function snapshot(root) {
  const files = {};
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.name === '.git') continue;
      if (entry.isDirectory()) walk(full);
      else files[path.relative(root, full)] = fs.readFileSync(full, 'utf-8');
    }
  };
  walk(root);
  return files;
}

const daysAgo = (n) => new Date(Date.now() - n * 86400000);

{
  // Resuming writes nothing: no dir, no history event, no pointer change, no seed consumed, no .gitignore edit.
  const root = h.tempProject();
  h.ok(root, 'start.js', ['feat']);
  const id = h.currentSession(root);
  h.ok(root, 'start.js', ['other']);
  fs.writeFileSync(path.join(root, '.gitignore'), 'node_modules/\n');
  fs.writeFileSync(path.join(h.sessionsDir(root), '.pending-seeds.json'),
    JSON.stringify({ feat: { strength: 'Strong', problem: 'p', solution: 's' } }));
  const before = snapshot(root);
  const data = h.json(root, 'start.js', ['Feat']);
  assert.deepStrictEqual(snapshot(root), before);
  assert.strictEqual(data.resumable, true);
  assert.strictEqual(data.sessionId, id);
  assert.strictEqual(data.phase, 'grill');
  assert.strictEqual(data.kind, 'feature');
  assert.strictEqual(data.isCurrent, false);
  assert.deepStrictEqual(data.suggestedNext.command, '/gps write');
  const text = h.ok(root, 'start.js', ['feat']).out;
  assert.match(text, /\nCurrent session: no\n/);
  assert.deepStrictEqual(snapshot(root), before);
}

{
  // Cross-day: the newest unfinished session of that slug is resumed, with its tickets and idleness.
  const root = h.gitProject('gps-start-resume-');
  initSession(root, 'Feat X', {}, daysAgo(40));
  initSession(root, 'feat-x', {}, daysAgo(10));
  const newest = h.currentSession(root);
  h.writeGrill(root);
  h.writePlan(root, ['a', 'b']);
  h.completeTicket(root, 1, 'a');
  initSession(root, 'feat-x', {}, daysAgo(20));
  initSession(root, 'feat-x-more', {}, daysAgo(1));
  const before = snapshot(root);
  const res = h.ok(root, 'start.js', ['feat x']);
  assert.match(res.out, new RegExp(`^↩️ Session ${newest} already exists`));
  assert.match(res.out, /\nPhase: ship\nTickets: 1\/2 done\nLast activity: .+ \(idle \d+ day\(s\)\)\nCurrent session: no\n\nNext: \/gps ship — Ticket 02 \(b\) is next/);
  const data = h.json(root, 'start.js', ['feat-x']);
  assert.strictEqual(data.sessionId, newest);
  assert.deepStrictEqual(data.tickets, { done: 1, total: 2 });
  assert.deepStrictEqual(snapshot(root), before);
}

{
  // A finished session with today's id still refuses, pointing at another name rather than /gps status.
  const root = h.tempProject();
  h.ok(root, 'start.js', ['done']);
  h.writeGrill(root);
  h.ok(root, 'finish.js');
  const res = h.run(root, 'start.js', ['done']);
  h.assertFails(res, 1, /Session \d{4}-\d{2}-\d{2}__done already exists; nothing was changed/);
  assert.match(res.err, /Pick a different feature name/);
  assert.doesNotMatch(res.err, /\/gps status/);
  assert.ok(!fs.existsSync(path.join(h.sessionsDir(root), '.current-session')));

  // Finished on another day: today's session is created next to it.
  const other = h.tempProject();
  initSession(other, 'old', {}, daysAgo(5));
  const oldId = h.currentSession(other);
  h.writeGrill(other);
  h.ok(other, 'finish.js');
  const data = h.json(other, 'start.js', ['old']);
  assert.strictEqual(data.resumable, false);
  assert.notStrictEqual(data.sessionId, oldId);
  assert.match(data.sessionId, /__old$/);
  assert.strictEqual(h.currentSession(other), data.sessionId);
}

{
  // A kind mismatch resumes the session as it is, with a warning.
  const root = h.tempProject();
  h.ok(root, 'start.js', ['feat']);
  h.ok(root, 'start.js', ['--issue', 'Crash']);
  const before = snapshot(root);
  const asIssue = h.ok(root, 'start.js', ['--issue', 'feat']);
  assert.match(asIssue.err, /⚠️ {2}--issue was given, but session \S+__feat is a feature session; its kind is kept\./);
  assert.match(asIssue.out, /^↩️ Session \S+__feat already exists/);
  const asFeature = h.run(root, 'start.js', ['crash', '--json']);
  assert.strictEqual(asFeature.code, 0);
  assert.match(asFeature.err, /⚠️ {2}Session \S+__crash is an issue session \(no --issue given\); its kind is kept\./);
  assert.strictEqual(JSON.parse(asFeature.out).kind, 'issue');
  assert.doesNotMatch(h.ok(root, 'start.js', ['--issue', 'crash']).err, /kind is kept/);
  assert.deepStrictEqual(snapshot(root), before);
}

{
  // Names are cleaned to slugs that stay inside .work/sessions.
  const root = h.tempProject();
  const target = `escaped-${process.pid}-${Date.now()}`;
  const res = h.ok(root, 'start.js', [`x/../../../../${target}`]);
  assert.match(res.out, new RegExp(`cleaned to "x-${target}"`));
  assert.ok(fs.existsSync(path.join(h.sessionDir(root), '.session-config.json')));
  assert.ok(!fs.existsSync(path.join(root, '..', target)));
  h.ok(root, 'start.js', ['a:b?c']);
  assert.match(h.currentSession(root), /__a-b-c$/);
  h.ok(root, 'start.js', ['!!!']);
  assert.match(h.currentSession(root), /__untitled-\d{6}$/);
  // Words are joined, so an unquoted name works.
  h.ok(root, 'start.js', ['Add', 'Dark', 'Mode']);
  assert.match(h.currentSession(root), /__add-dark-mode$/);
}

{
  // Usage errors: exit 2, nothing created.
  const root = h.tempProject();
  h.assertFails(h.run(root, 'start.js'), 2, /Usage: start\.js/);
  h.assertFails(h.run(root, 'start.js', ['   ']), 2, /Missing feature name/);
  h.assertFails(h.run(root, 'start.js', ['x', '--bogus']), 2, /Unknown option: --bogus/);
  assert.ok(!fs.existsSync(path.join(root, '.work')));
}

{
  // --issue: kind "issue"; local (with a warning) when GitHub is off.
  const root = h.tempProject();
  const res = h.ok(root, 'start.js', ['--issue', 'Crash', 'on', 'save']);
  assert.match(res.out, /\(issue\)/);
  assert.match(res.err, /⚠️ {2}GitHub is not enabled for this project/);
  const config = h.readConfig(root);
  assert.strictEqual(config.kind, 'issue');
  assert.strictEqual(config.feature_name, 'Crash on save');
  assert.deepStrictEqual(config.history.map((e) => [e.event, e.detail]), [['session_started', { kind: 'issue' }]]);
}

{
  // A matching scout seed is printed and consumed; --json carries the data.
  const root = h.tempProject();
  fs.mkdirSync(h.sessionsDir(root), { recursive: true });
  const seeds = path.join(h.sessionsDir(root), '.pending-seeds.json');
  fs.writeFileSync(seeds, JSON.stringify({
    'safe-linking': { strength: 'Strong', severity: 'Critical', problem: 'C1: p', solution: 's', sourceReport: 'scout-reports/r.md' },
    other: { strength: 'Speculative', problem: 'p', solution: 's' },
  }));
  const res = h.ok(root, 'start.js', ['safe-linking']);
  assert.match(res.out, /Scout seed for "safe-linking" \(from scout-reports\/r\.md\)/);
  assert.match(res.out, /"severity": "Critical"/);
  assert.deepStrictEqual(Object.keys(JSON.parse(fs.readFileSync(seeds, 'utf-8'))), ['other']);

  const data = h.json(root, 'start.js', ['brand new']);
  assert.strictEqual(data.seed, null);
  assert.strictEqual(data.kind, 'feature');
  assert.match(data.sessionId, /__brand-new$/);
}

{
  // A .work/ that an older gps git-ignored: start warns that nothing will be committed.
  const root = h.gitProject();
  fs.writeFileSync(path.join(root, '.gitignore'), '.work/\n');
  const res = h.ok(root, 'start.js', ['feat']);
  assert.match(res.err, /\.work\/ is git-ignored, so gps commits none of its session files/);
  const clean = h.gitProject();
  assert.doesNotMatch(h.ok(clean, 'start.js', ['feat']).err, /git-ignored/);
}

{
  // In a git repo whose gps setup is not committed, start suggests /gps init; once it is, it doesn't.
  const root = h.gitProject();
  assert.match(h.ok(root, 'start.js', ['one']).out, /Tip: \/gps init \(once per project\)/);
  h.ok(root, 'init.js', ['--apply']);
  assert.doesNotMatch(h.ok(root, 'start.js', ['two']).out, /Tip: \/gps init/);
  // Outside git there is nothing to commit, so no tip.
  assert.doesNotMatch(h.ok(h.tempProject(), 'start.js', ['three']).out, /Tip: \/gps init/);
}

{
  // --worktree: a linked worktree on the session branch holds the session; the main checkout is untouched.
  const root = h.gitProject('gps-wt-');
  h.ok(root, 'init.js', ['--apply']);
  const res = h.ok(root, 'start.js', ['para', '--worktree']);
  const id = res.out.match(/Session started: (\S+)/)[1];
  const wt = path.join(path.dirname(root), `${path.basename(root)}-worktrees`, id);
  assert.match(res.out, /🌳 Worktree: .+ on branch feat\/para \(from main\)/);
  assert.match(res.out, /Work in .+ from now on/);
  assert.match(res.out, /\nNext: run the grill/);
  assert.strictEqual(h.git(wt, 'branch', '--show-current'), 'feat/para');
  assert.strictEqual(h.git(root, 'branch', '--show-current'), 'main');
  assert.strictEqual(h.currentSession(wt), id);
  assert.ok(!fs.existsSync(path.join(root, '.work', 'sessions', '.current-session')), 'main checkout has no pointer');
  const config = h.readConfig(wt);
  assert.strictEqual(config.git.branch, 'feat/para');
  assert.strictEqual(config.git.base_branch, 'main');
  assert.deepStrictEqual(h.history(wt).map((e) => e.event), ['session_started', 'branch_created']);

  // A second session runs in parallel in its own worktree.
  const two = h.json(root, 'start.js', ['other', '--worktree', '--issue']);
  assert.strictEqual(two.worktree.branch, 'fix/other');
  assert.strictEqual(h.currentSession(two.worktree.path), two.sessionId);
  assert.strictEqual(h.currentSession(wt), id);

  // An existing path or branch is refused before anything is written.
  const taken = h.run(root, 'start.js', ['third', '--worktree', '--branch', 'feat/para']);
  h.assertFails(taken, 1, /feat\/para" already exists/);
  const busy = path.join(h.tempProject(), 'x');
  fs.mkdirSync(busy);
  h.assertFails(h.run(root, 'start.js', ['fourth', '--worktree', '--path', busy]), 1, /already exists\. Pick another location/);
  assert.ok(!h.git(root, 'branch', '--list', 'feat/fourth'), 'no branch was created');
  fs.rmSync(path.join(path.dirname(root), `${path.basename(root)}-worktrees`), { recursive: true, force: true });
}

{
  // --worktree needs the project config committed (/gps init); nothing is created without it.
  const bare = h.gitProject('gps-wt-noinit-');
  h.assertFails(h.run(bare, 'start.js', ['x', '--worktree']), 1, /gps-config\.json is not committed.*\/gps init/);
  assert.ok(!h.git(bare, 'branch', '--list', 'feat/x'));
  assert.ok(!fs.existsSync(path.join(bare, '.work')));
  // --worktree outside git is refused; --path without --worktree is a usage error.
  h.assertFails(h.run(h.tempProject(), 'start.js', ['x', '--worktree']), 1, /Not inside a git work tree/);
  h.assertFails(h.run(h.tempProject(), 'start.js', ['x', '--path', 'p']), 2, /need --worktree/);
}

{
  // Worktree base: an idle branch is the base; a busy one (an unfinished session runs on it) gives way to that session's base.
  const root = h.gitProject('gps-wt-base-');
  h.ok(root, 'init.js', ['--apply']);
  h.git(root, 'switch', '-q', '-c', 'topic');
  const idle = h.json(root, 'start.js', ['on-topic', '--worktree']);
  assert.strictEqual(idle.worktree.base_branch, 'topic');
  assert.strictEqual(idle.worktree.base_note, null);
  assert.strictEqual(h.git(idle.worktree.path, 'rev-parse', 'HEAD'), h.git(root, 'rev-parse', 'topic'));
  h.git(root, 'switch', '-q', 'main');

  const first = h.json(root, 'start.js', ['first-wt', '--worktree']);
  const wt = first.worktree.path;
  fs.writeFileSync(path.join(wt, 'app.js'), 'console.log(2);\n');
  h.git(wt, 'commit', '-q', '-am', 'work on first');
  const nested = h.ok(wt, 'start.js', ['nested', '--worktree']);
  assert.match(nested.out, /on branch feat\/nested \(from main: feat\/first-wt is the branch of unfinished session \S+__first-wt, so its base main\)/);
  assert.strictEqual(nested.err, '');
  const nestedWt = nested.out.match(/🌳 Worktree: (.+) on branch/)[1];
  assert.strictEqual(h.git(nestedWt, 'rev-parse', 'HEAD'), h.git(root, 'rev-parse', 'main'), 'branched from main, not feat/first-wt');
  assert.strictEqual(h.readConfig(nestedWt).git.base_branch, 'main');

  // A busy session whose base is missing (older config) or gone falls back to the default branch, with a warning.
  const cfgPath = h.configPath(wt);
  const cfg = h.readConfig(wt);
  delete cfg.git.base_branch;
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));
  const old = h.ok(wt, 'start.js', ['old-base', '--worktree']);
  assert.match(old.err, /whose base branch is not recorded: the worktree branches from main \(the default branch\)/);
  assert.match(old.out, /\(from main: .+; fallback main\)/);
  cfg.git.base_branch = 'gone';
  fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 2));
  assert.match(h.ok(wt, 'start.js', ['gone-base', '--worktree']).err, /gone no longer exists locally: the worktree branches from main/);

  // --base stacks on purpose, even from a busy branch; an unknown branch is refused with nothing created.
  const stacked = h.json(wt, 'start.js', ['stacked', '--worktree', '--base', 'feat/first-wt']);
  assert.strictEqual(stacked.worktree.base_branch, 'feat/first-wt');
  assert.strictEqual(h.git(stacked.worktree.path, 'rev-parse', 'HEAD'), h.git(wt, 'rev-parse', 'HEAD'));
  h.assertFails(h.run(wt, 'start.js', ['nobase', '--worktree', '--base', 'nope']), 1, /--base nope is not a local branch/);
  assert.ok(!h.git(root, 'branch', '--list', 'feat/nobase'), 'no branch was created');
  h.assertFails(h.run(root, 'start.js', ['x', '--base', 'main']), 2, /need --worktree/);
  fs.rmSync(path.join(path.dirname(root), `${path.basename(root)}-worktrees`), { recursive: true, force: true });
}

{
  // The config check reads the worktree base: committed on main does not cover an idle branch made before /gps init.
  const root = h.gitProject('gps-wt-cfg-');
  h.git(root, 'branch', 'early');
  h.ok(root, 'init.js', ['--apply']);
  h.git(root, 'switch', '-q', 'early');
  h.assertFails(h.run(root, 'start.js', ['x', '--worktree']), 1, /gps-config\.json is not committed on early\. Run \/gps init there first/);
  assert.ok(!h.git(root, 'branch', '--list', 'feat/x'));
}

{
  // Starting a second session in the same checkout warns that the first is still unfinished.
  const root = h.tempProject();
  assert.strictEqual(h.ok(root, 'start.js', ['first']).err, '');
  const second = h.ok(root, 'start.js', ['second']);
  assert.match(second.err, /__first is still unfinished in this checkout.*--worktree/);
}

{
  // The starting commit is HEAD's full sha; a repo without a commit records none.
  const root = h.gitProject('gps-start-commit-');
  const head = h.git(root, 'rev-parse', 'HEAD');
  h.ok(root, 'start.js', ['commit']);
  assert.strictEqual(h.readConfig(root).start_commit, head);
  assert.match(head, /^[0-9a-f]{40}$/);

  const empty = h.tempProject('gps-start-nocommit-');
  h.git(empty, 'init', '-q', '-b', 'main');
  h.ok(empty, 'start.js', ['commit']);
  assert.ok(!h.readConfig(empty).start_commit);
}

{
  // AIDB link: the grill is told to run `aidb recall`, on a new session and on one resumed in the grill; off, nothing changes.
  const env = { GPS_AIDB_BIN: path.join(__dirname, 'fixtures', 'aidb-stub.js') };
  const line = /\nAIDB: before asking, run `aidb recall <the request's main words>` \(and `aidb recall --path <file>` for a file the request names\) for past decisions\.\nNext: /;
  const off = h.tempProject('gps-start-aidb-off-');
  assert.doesNotMatch(h.ok(off, 'start.js', ['feat'], env).out, /AIDB:|aidb recall/);
  assert.doesNotMatch(h.ok(off, 'start.js', ['feat'], env).out, /AIDB:|aidb recall/);
  assert.strictEqual(h.json(off, 'start.js', ['feat'], env).aidb, false);
  assert.strictEqual(h.json(off, 'start.js', ['two'], env).aidb, false);

  const root = h.tempProject('gps-start-aidb-on-');
  fs.mkdirSync(path.join(root, '.work'));
  fs.writeFileSync(path.join(root, '.work', 'gps-config.json'), JSON.stringify({ github: { enabled: false }, aidb: { enabled: true } }));
  assert.match(h.ok(root, 'start.js', ['feat'], env).out, line);
  assert.match(h.ok(root, 'start.js', ['feat'], env).out, line);
  assert.strictEqual(h.json(root, 'start.js', ['feat'], env).aidb, true);
  assert.strictEqual(h.json(root, 'start.js', ['two'], env).aidb, true);
  h.writeGrill(root, {}, env);
  assert.doesNotMatch(h.ok(root, 'start.js', ['two'], env).out, /aidb recall/);
}

{
  // AIDB link and spec mode: a new session sends the living specs, a resumed one nothing.
  const project = (enabled, specs) => {
    const root = h.tempProject('gps-start-aidb-specs-');
    fs.mkdirSync(path.join(root, '.work'));
    fs.writeFileSync(path.join(root, '.work', 'gps-config.json'), JSON.stringify({ github: { enabled: false }, aidb: { enabled } }));
    if (specs) {
      fs.mkdirSync(path.join(root, '.work', 'specs', 'auth'), { recursive: true });
      fs.writeFileSync(path.join(root, '.work', 'specs', 'auth', 'spec.md'),
        '# Auth\n\n## Purpose\n\nSign in.\n\n## Requirements\n\n### Requirement: Sign in\nIt SHALL.\n');
    }
    const log = `${root}.aidb.log`;
    const env = { GPS_AIDB_BIN: path.join(__dirname, 'fixtures', 'aidb-stub.js'), AIDB_STUB_LOG: log };
    const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, 'utf-8').trim().split('\n').map((line) => JSON.parse(line)) : []);
    const sends = () => calls().filter((c) => c.args[1] === 'record-specs');
    return { root, env, log, calls, sends };
  };

  const on = project(true, true);
  const specLine = /\nAIDB: before asking, [^\n]* for past decisions\. For a capability the request touches, run `aidb recall --path \.work\/specs\/<capability>` for the sessions and decisions behind it\.\nNext: /;
  assert.match(h.ok(on.root, 'start.js', ['feat'], on.env).out, specLine);
  assert.deepStrictEqual(on.sends().map((c) => JSON.parse(c.stdin)), [{
    schemaVersion: 1,
    specs: [{ capability: 'auth', title: 'Auth', purpose: 'Sign in.', requirements: [{ name: 'Sign in', text: 'It SHALL.' }] }],
  }]);
  assert.match(h.ok(on.root, 'start.js', ['feat'], on.env).out, specLine);
  assert.strictEqual(on.sends().length, 1, 'a resumed session sends nothing');

  // A failed send warns once; the session starts and its step is stored.
  fs.rmSync(on.log);
  const old = h.ok(on.root, 'start.js', ['old'], { ...on.env, AIDB_STUB_NO_SPECS: '1' });
  assert.strictEqual(old.err.match(/Specs not stored in AIDB/g).length, 1, old.err);
  assert.match(old.err, /Specs not stored in AIDB: storing specs needs aidb 0\.5\.0 or newer\. Run \/gps config --enable-aidb --step link to send them again\./);
  assert.match(old.out, /Session started: .*__old/);
  assert.deepStrictEqual(on.calls().map((c) => c.args[1]), ['record', 'record-specs']);

  // Link off, or no .work/specs/: no process for specs.
  const off = project(false, true);
  h.ok(off.root, 'start.js', ['feat'], off.env);
  assert.deepStrictEqual(off.calls(), []);
  const plain = project(true, false);
  h.ok(plain.root, 'start.js', ['feat'], plain.env);
  assert.deepStrictEqual(plain.calls().map((c) => c.args[1]), ['record']);

  for (const p of [on, off, plain]) fs.rmSync(p.log, { force: true });
}

h.done('start.test.js');
