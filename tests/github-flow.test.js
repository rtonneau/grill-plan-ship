// tests/github-flow.test.js
//
// A GitHub-hosted project (github.com origin, bare repo behind it, stub gh),
// through the real handlers:
//   A. bounded session: no branch, no PR, no gh call
//   B. planned session: branch at the plan write, PR at finish, PR reused on a re-run
//   C-H. issue sessions (/gps start --issue): issue at the grill write, comment / close / "Closes #N"
//   I. a write that fails after the branch / the issue exists is retried without redoing it

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync, execFileSync } = require('child_process');
const { snapshot } = require('./helpers');

const SCRIPTS = path.join(__dirname, '..', 'skills', 'gps', 'scripts');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gps-ghflow-'));
const root = path.join(tmp, 'repo');
const bare = path.join(tmp, 'origin.git');
const ghLog = path.join(tmp, 'gh-args.jsonl');
const ghStub = path.join(tmp, 'gh-stub.js');
fs.mkdirSync(root);

// Stub gh. Logs every call except auth, "pr list" (no PR is ever open) and
// "pr view" (answers the details of the Search Filters PR; fails when
// GH_STUB_VIEW_FAIL is set).
// Issue numbers count up from 34. GH_STUB_FAIL_ISSUE / GH_STUB_FAIL_COMMENT
// make the matching call fail (before it is logged).
fs.writeFileSync(ghStub, `
const fs = require('fs');
const args = process.argv.slice(2);
if (args[0] === 'auth') process.exit(0);
if (args[0] === 'issue' && args[1] === 'view') { console.log('{"comments":[]}'); process.exit(0); }
if (args[0] === 'pr' && args[1] === 'list') process.exit(0);
if (args[0] === 'pr' && args[1] === 'view') {
  if (process.env.GH_STUB_VIEW_FAIL) { console.error('gh: HTTP 502'); process.exit(1); }
  console.log(JSON.stringify({ number: 12, title: 'feat: Search Filters', headRefName: 'feat/search-filters', baseRefName: 'develop', url: args[2] }));
  process.exit(0);
}
if (process.env.GH_STUB_FAIL_ISSUE && args[0] === 'issue' && args[1] === 'create') { console.error('gh: HTTP 502'); process.exit(1); }
if (process.env.GH_STUB_FAIL_COMMENT && args[0] === 'issue' && args[1] === 'comment') { console.error('gh: HTTP 403'); process.exit(1); }
if (process.env.GH_STUB_FAIL_RELEASE && args[0] === 'release' && args[1] === 'create') { console.error('gh: HTTP 500'); process.exit(1); }
const bodyAt = Math.max(args.indexOf('--body-file'), args.indexOf('--notes-file'));
const body = bodyAt >= 0 ? fs.readFileSync(args[bodyAt + 1], 'utf-8') : null;
const logged = fs.existsSync(${JSON.stringify(ghLog)}) ? fs.readFileSync(${JSON.stringify(ghLog)}, 'utf-8') : '';
fs.appendFileSync(${JSON.stringify(ghLog)}, JSON.stringify({ args, body }) + '\\n');
if (args[0] === 'release' && args[1] === 'view') {
  process.exit(logged.includes('"release","create","' + args[2] + '"') ? 0 : 1);
}
if (args[0] === 'release' && args[1] === 'create') {
  console.log('https://github.com/acme/app/releases/tag/' + args[2]);
  process.exit(0);
}
if (args[0] === 'issue' && args[1] === 'create') {
  const created = fs.readFileSync(${JSON.stringify(ghLog)}, 'utf-8').split('\\n').filter((l) => l.includes('"issue","create"')).length;
  console.log('https://github.com/acme/app/issues/' + (33 + created));
  process.exit(0);
}
if (args[0] === 'issue') process.exit(0);
console.log('https://github.com/acme/app/pull/12');
`);

function runWithEnv(extraEnv, script, ...args) {
  const result = spawnSync(process.execPath, [path.join(SCRIPTS, script), ...args], {
    cwd: root,
    encoding: 'utf-8',
    env: { ...process.env, CLAUDE_CODE_SESSION_ID: '', GPS_GH_BIN: ghStub, ...extraEnv },
  });
  return { code: result.status, out: result.stdout, err: result.stderr };
}

const run = (script, ...args) => runWithEnv({}, script, ...args);

function ok(script, ...args) {
  const res = run(script, ...args);
  assert.strictEqual(res.code, 0, `${script} ${args.join(' ')} failed:\n${res.err}`);
  return res;
}

function git(...args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
}

const ghCalls = () => (fs.existsSync(ghLog) ? fs.readFileSync(ghLog, 'utf-8').trim().split('\n').map((l) => JSON.parse(l)) : []);
const prCreates = () => ghCalls().filter((c) => c.args[0] === 'pr' && c.args[1] === 'create');

function currentSession() {
  const sessionId = fs.readFileSync(path.join(root, '.work', 'sessions', '.current-session'), 'utf-8');
  const sessionDir = path.join(root, '.work', 'sessions', sessionId);
  return { sessionId, sessionDir, configPath: path.join(sessionDir, '.session-config.json') };
}
const readConfig = (configPath) => JSON.parse(fs.readFileSync(configPath, 'utf-8'));

// "## <heading>" blocks for a write-prepare's sections.
const sectionsText = (target, problem) => '**Size:** Standard\n\n' + target.sections
  .map((h) => `## ${h}\n\n${h === 'Problem Statement' ? problem : `${h}: approved.`}\n`).join('\n');

// --check on the pending draft: no gh call, no branch, no changed file.
function checkWritesNothing() {
  const before = [ghCalls().length, git('for-each-ref'), git('branch', '--show-current'), snapshot(root).files];
  const data = JSON.parse(ok('write-apply.js', '--check', '--json').out);
  assert.deepStrictEqual([ghCalls().length, git('for-each-ref'), git('branch', '--show-current'), snapshot(root).files], before);
  return data;
}

// A plan payload: the fields except Branch, the branch line, the sections, one ticket.
const planPayload = (target, branchLine, slug) =>
  target.fields.filter((f) => f !== 'Branch').map((label) => `**${label}:** 1 day\n`).join('') +
  `${branchLine}\n${sectionsText(target, 'unused')}\n--- ticket: 01-${slug} ---\nDo the work.\n`;

// Ticket 01 through ticket-start.js and ticket-complete.js (one commit).
function markTicketDone(sessionDir, slug) {
  ok('ticket-start.js', '1');
  const log = path.join(sessionDir, '03-implement', `01-${slug}`, 'commit-log.md');
  fs.writeFileSync(log, fs.readFileSync(log, 'utf-8').replace(/<!--\s*gps:fill[\s\S]*?-->/g, 'Checked.'));
  fs.writeFileSync(path.join(root, `${slug}-ticket.js`), `// ${slug}\n`);
  ok('ticket-complete.js', '1', '--message', `feat: ticket ${slug}`, '--file', `${slug}-ticket.js`);
}

function commit(file, message) {
  fs.writeFileSync(path.join(root, file), `// ${file}\n`);
  git('add', file);
  git('commit', '-q', '-m', message);
}

const issueCalls = (verb) => ghCalls().filter((c) => c.args[0] === 'issue' && c.args[1] === verb);

// /gps issue + write the grill (files the issue); returns the session paths.
function startIssueSession(title, problem) {
  ok('start.js', '--issue', title);
  const session = currentSession();
  const grill = JSON.parse(ok('write-prepare.js', '--json').out);
  fs.writeFileSync(grill.payloadPath, sectionsText(grill, problem));
  assert.strictEqual(checkWritesNothing().target, 'design');
  ok('write-apply.js');
  return session;
}

git('init', '-q', '-b', 'main');
git('config', 'user.email', 'e2e@example.com');
git('config', 'user.name', 'E2E');
git('remote', 'add', 'origin', 'https://github.com/acme/app.git');
execFileSync('git', ['init', '-q', '--bare', bare], { stdio: 'ignore' });
git('config', `url.${bare.replace(/\\/g, '/')}.insteadOf`, 'https://github.com/acme/app.git');
fs.writeFileSync(path.join(root, 'app.js'), 'console.log(1);\n');
git('add', 'app.js');
git('commit', '-q', '-m', 'initial');

// ------------------------------------------------ A. bounded: no branch, no PR
ok('start.js', 'Dark Mode');
let { sessionId, sessionDir, configPath } = currentSession();
const projectConfig = JSON.parse(fs.readFileSync(path.join(root, '.work', 'gps-config.json'), 'utf-8'));
assert.strictEqual(projectConfig.github.enabled, true, 'github.com origin + authenticated gh');

let target = JSON.parse(ok('write-prepare.js', '--json').out);
assert.strictEqual(target.target, 'grill');
assert.ok(!target.fields.includes('Branch'), 'the grill write asks for no branch');
assert.strictEqual(target.branchPattern, undefined);
fs.writeFileSync(target.payloadPath, sectionsText(target, 'Users want a dark theme.'));
let res = ok('write-apply.js');
assert.doesNotMatch(res.out, /Working on branch/);
assert.strictEqual(git('branch', '--show-current'), 'main');
assert.strictEqual(readConfig(configPath).git, undefined);
assert.ok(!readConfig(configPath).history.some((e) => e.event === 'branch_created'), 'bounded: no branch event');

commit('theme.js', 'feat: add dark theme');
// A tracked file changed outside any commit (e.g. a log a hook appends to).
fs.appendFileSync(path.join(root, 'app.js'), '// hook log line\n');
git('add', 'app.js');
git('commit', '-qm', 'chore: reviewed hook output');
res = ok('finish.js');
assert.doesNotMatch(res.out, /Committed .* remaining/);
assert.match(res.out, /🗂️ {2}Session record committed \([0-9a-f]+\): \d+ file\(s\) in \.work\//);
assert.strictEqual(git('log', '-2', '--format=%s'),
  `chore(gps): finish ${sessionId}\nchore: reviewed hook output`);
assert.strictEqual(git('status', '--porcelain', '--untracked-files=no'), '');
assert.strictEqual(git('status', '--porcelain', '--', '.work'), '', 'the whole session record is committed');
assert.strictEqual(git('ls-files', '--', '.work/sessions/.current-session'), '', 'the pointer stays local');
assert.doesNotMatch(res.out + res.err, /Back on|Still on/, 'no branch: no switch');
assert.doesNotMatch(fs.readFileSync(path.join(sessionDir, 'INDEX.md'), 'utf-8'), /## Remaining changes/);
assert.doesNotMatch(res.out, /Pull request/);
assert.strictEqual(ghCalls().length, 0, 'a bounded session makes no gh call');
assert.doesNotMatch(fs.readFileSync(path.join(sessionDir, 'INDEX.md'), 'utf-8'), /Branch & PR/);
assert.strictEqual(git('branch', '--show-current'), 'main');

// ------------------------------------- B. planned: branch at the plan write, PR
// Started from develop (not main): the PR targets it and finish returns to it.
git('switch', '-q', '-c', 'develop');
ok('start.js', 'Search Filters');
({ sessionId, sessionDir, configPath } = currentSession());
target = JSON.parse(ok('write-prepare.js', '--json').out);
fs.writeFileSync(target.payloadPath, sectionsText(target, 'Users want to filter results.'));
ok('write-apply.js');
assert.strictEqual(git('branch', '--show-current'), 'develop', 'no branch at the grill write');
ok('plan.js');

target = JSON.parse(ok('write-prepare.js', '--json').out);
assert.strictEqual(target.target, 'plan');
assert.ok(target.fields.includes('Branch'));
assert.match(target.branchPattern, /feat\|fix/);

// Missing / invalid branch -> payload error, nothing written, still on develop.
const ticketsDir = path.join(sessionDir, '02-plan', 'tickets');
fs.writeFileSync(target.payloadPath, planPayload(target, '', 'filters'));
res = run('write-apply.js');
assert.strictEqual(res.code, 1);
assert.match(res.err, /Missing field "\*\*Branch:\*\*"/);
fs.writeFileSync(target.payloadPath, planPayload(target, '**Branch:** Search Filters\n', 'filters'));
res = run('write-apply.js');
assert.strictEqual(res.code, 1);
assert.match(res.err, /must look like/);
assert.strictEqual(git('branch', '--show-current'), 'develop');
assert.ok(fs.existsSync(target.payloadPath), 'payload kept for a retry');
assert.ok(!fs.existsSync(ticketsDir), 'nothing written');

// Valid branch -> created from develop, recorded, tickets written.
const developHead = git('rev-parse', 'develop');
fs.writeFileSync(target.payloadPath, planPayload(target, '**Branch:** feat/search-filters\n', 'filters'));
assert.strictEqual(checkWritesNothing().target, 'plan');
res = ok('write-apply.js');
assert.match(res.out, /Working on branch feat\/search-filters \(from develop\)/);
assert.match(res.out, /🗂️ {2}Session record committed/);
assert.strictEqual(git('log', '-1', '--format=%s'), `chore(gps): plan ${sessionId}`);
assert.strictEqual(git('rev-parse', 'develop'), developHead, 'the record is committed on the session branch');
assert.strictEqual(git('branch', '--show-current'), 'feat/search-filters');
let config = readConfig(configPath);
assert.strictEqual(config.git.branch, 'feat/search-filters');
assert.strictEqual(config.git.base_branch, 'develop');
assert.strictEqual(config.git.pr_url, null);
assert.doesNotMatch(fs.readFileSync(path.join(sessionDir, '02-plan', 'plan.md'), 'utf-8'), /Branch/);
const branchEvent = config.history.find((e) => e.event === 'branch_created');
assert.deepStrictEqual(branchEvent.detail, { branch: 'feat/search-filters', base: 'develop' });
assert.strictEqual(branchEvent.at, config.git.branch_created_at);
assert.ok(config.history.findIndex((e) => e.event === 'branch_created') < config.history.findIndex((e) => e.event === 'plan_written'),
  'the branch was created before the plan files were written');

markTicketDone(sessionDir, 'filters');
commit('filters.js', 'feat: add filters');
fs.appendFileSync(path.join(root, 'filters.js'), 'const PAGE = 20; // shortcut: fixed page size\n');
git('add', 'filters.js');
git('commit', '-q', '-m', 'feat: page size');

// Finish refuses on the wrong branch, changing nothing. The session record
// and its pointer (.current-session) are committed on the branch, so main
// holds neither: with no pointer finish says so; with a pointer to the
// session (here a stale one) the error names the branch to switch to.
assert.strictEqual(git('status', '--porcelain', '--', '.work'), '', 'ticket-complete.js committed the record');
const configBefore = fs.readFileSync(configPath, 'utf-8');
git('switch', '-q', 'main');
assert.ok(!fs.existsSync(configPath), 'the session lives on its branch');
res = run('finish.js');
assert.strictEqual(res.code, 1);
assert.match(res.err, /No current session is selected/);
const pointerPath = path.join(path.dirname(sessionDir), '.current-session');
assert.ok(!fs.existsSync(pointerPath), 'the pointer lives on the session branch too');
fs.writeFileSync(pointerPath, path.basename(sessionDir));
res = run('finish.js');
assert.strictEqual(res.code, 1);
assert.match(res.err, /session .*search-filters is on branch feat\/search-filters, which is not checked out/);
assert.match(res.err, /git switch feat\/search-filters/);
fs.rmSync(pointerPath);
git('switch', '-q', 'feat/search-filters');
assert.ok(!fs.existsSync(path.join(sessionDir, 'INDEX.md')));
// Parsed, not byte-compared: the checkout may turn LF into CRLF (core.autocrlf on Windows).
assert.deepStrictEqual(readConfig(configPath), JSON.parse(configBefore));
// With the session on hand, a wrong branch is still refused by finish's own check.
git('switch', '-q', '-c', 'detour');
res = run('finish.js');
assert.strictEqual(res.code, 1);
assert.match(res.err, /on branch feat\/search-filters, but detour is checked out/);
git('switch', '-q', 'feat/search-filters');
git('branch', '-q', '-D', 'detour');

// Finish commits the leftovers (tracked only), pushes, opens the PR and
// returns to develop.
fs.appendFileSync(path.join(root, 'app.js'), '// hook log line\n');
git('add', 'app.js');
git('commit', '-qm', 'chore: reviewed hook output');
fs.writeFileSync(path.join(root, 'scratch.txt'), 'not for the PR\n');
res = ok('finish.js');
assert.doesNotMatch(res.out, /Committed .* remaining/);
// (.gitignore was created by /gps start in this fresh repo and never added.)
assert.match(res.err, /⚠️ {2}Untracked files left uncommitted: \.gitignore, scratch\.txt\n/);
assert.match(res.out, /↩️ {2}Back on develop: merge the pull request, then git pull/);
assert.match(res.out, /🪢 Shortcuts \(1\):\n {3}filters\.js:2 — fixed page size\n/);
assert.match(res.out, /\nNext: \/idea capture [^\n]*\n?$/, 'the shortcuts end with the capture Next: line');
assert.strictEqual(git('branch', '--show-current'), 'develop');
assert.strictEqual(git('status', '--porcelain', '--untracked-files=no'), '');
assert.ok(fs.existsSync(path.join(root, 'scratch.txt')), 'untracked file left alone');
fs.rmSync(path.join(root, 'scratch.txt'));
assert.strictEqual(git('log', '-2', '--format=%s', 'feat/search-filters'),
  `chore(gps): finish ${sessionId}\nchore: reviewed hook output`);
assert.ok(git('show', '--name-only', '--format=', 'feat/search-filters').includes('INDEX.md'), 'INDEX.md is in the pull request');
assert.strictEqual(
  execFileSync('git', ['--git-dir', bare, 'rev-parse', 'refs/heads/feat/search-filters'], { encoding: 'utf-8' }).trim(),
  git('rev-parse', 'feat/search-filters'), 'the final session record was pushed');
assert.match(res.out,
  /🔀 Pull request #12 \(new\): feat: Search Filters \(feat\/search-filters → develop\)\nhttps:\/\/github\.com\/acme\/app\/pull\/12\r?\n/);
assert.strictEqual(prCreates().length, 1);
const call = prCreates()[0];
assert.deepStrictEqual(call.args.slice(0, 8),
  ['pr', 'create', '--base', 'develop', '--head', 'feat/search-filters', '--title', 'feat: Search Filters']);
assert.match(call.body, /Users want to filter results\./);
assert.match(call.body, /feat: add filters/);
assert.match(call.body, /chore: reviewed hook output/);
assert.match(call.body, /- \[x\] 01 filters/);
assert.match(call.body, /## Shortcuts\n\n- filters\.js:2 — fixed page size\n/);
assert.match(call.body, /Generated with \[grill-plan-ship\]/);
assert.doesNotMatch(call.body, /Closes #/);
assert.ok(execFileSync('git', ['--git-dir', bare, 'rev-parse', 'refs/heads/feat/search-filters'], { encoding: 'utf-8' }).trim());

// Back on develop, the finished session lives on its branch until the PR is merged.
assert.ok(!fs.existsSync(sessionDir), 'the session record is on feat/search-filters');
git('switch', '-q', 'feat/search-filters');
const index = fs.readFileSync(path.join(sessionDir, 'INDEX.md'), 'utf-8');
assert.match(index, /## Branch & PR/);
assert.match(index, /## Shortcuts\r?\n\r?\n- filters\.js:2 — fixed page size\r?\n/);
assert.match(index, /\*\*Branch:\*\* `feat\/search-filters`/);
assert.match(index,
  /- \*\*Pull request:\*\* #12 \(new\): feat: Search Filters \(feat\/search-filters → develop\) — https:\/\/github\.com\/acme\/app\/pull\/12\r?\n/);
config = readConfig(configPath);
assert.strictEqual(config.git.pr_url, 'https://github.com/acme/app/pull/12');

const status = JSON.parse(ok('status.js', '--json').out);
const summary = status.sessions.find((s) => s.sessionId === sessionId);
assert.strictEqual(summary.branch, 'feat/search-filters');
assert.strictEqual(summary.prUrl, 'https://github.com/acme/app/pull/12');

// A second finish is refused outright (the finished session is no longer current)...
res = run('finish.js');
assert.strictEqual(res.code, 1);
assert.match(res.err, /No current session/);
assert.strictEqual(prCreates().length, 1);
// ...and a finish interrupted after the PR was opened (simulated: the
// config keeps pr_url but not finished_at) reuses that PR on its re-run.
// A failing hook stops before publishing; retry reuses the existing PR.
delete config.finished_at;
fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
fs.writeFileSync(path.join(root, '.work', 'sessions', '.current-session'), sessionId);
const preCommit = path.join(root, '.git', 'hooks', 'pre-commit');
fs.writeFileSync(preCommit, '#!/bin/sh\necho "lint failed" >&2\nexit 1\n', { mode: 0o755 });
fs.appendFileSync(path.join(root, 'app.js'), '// another hook log line\n');
const remoteBeforeFailure = execFileSync('git', ['--git-dir', bare, 'rev-parse', 'refs/heads/feat/search-filters'], { encoding: 'utf-8' }).trim();
res = run('finish.js');
assert.strictEqual(res.code, 1);
assert.match(res.err, /Remaining changes could not be committed.*session remains open/);
assert.strictEqual(git('branch', '--show-current'), 'feat/search-filters');
assert.strictEqual(currentSession().sessionId, sessionId);
assert.strictEqual(readConfig(configPath).finished_at, undefined);
assert.strictEqual(execFileSync('git', ['--git-dir', bare, 'rev-parse', 'refs/heads/feat/search-filters'], { encoding: 'utf-8' }).trim(), remoteBeforeFailure);
fs.rmSync(preCommit);
git('add', 'app.js');
git('commit', '-qm', 'chore: reviewed hook output');
res = ok('finish.js');
assert.match(res.out,
  /🔀 Pull request #12 \(already open, updated by the push\): feat: Search Filters \(feat\/search-filters → develop\)\nhttps:\/\/github\.com\/acme\/app\/pull\/12\r?\n/);
git('switch', '-q', 'feat/search-filters');
assert.strictEqual(prCreates().length, 1, 'no second PR');
assert.strictEqual(readConfig(configPath).history.filter((e) => e.event === 'pr_opened').length, 1);
assert.deepStrictEqual(readConfig(configPath).history.find((e) => e.event === 'pr_opened').detail,
  { url: 'https://github.com/acme/app/pull/12' });

// Same interruption again, but "gh pr view" fails: the finish still succeeds,
// with the number from the URL and no title, in the output, INDEX.md and --json.
config = readConfig(configPath);
delete config.finished_at;
fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
fs.writeFileSync(path.join(root, '.work', 'sessions', '.current-session'), sessionId);
res = runWithEnv({ GH_STUB_VIEW_FAIL: '1' }, 'finish.js', '--json');
assert.strictEqual(res.code, 0, res.err);
const viewFailed = JSON.parse(res.out);
assert.deepStrictEqual(viewFailed.pr, {
  ok: true, url: 'https://github.com/acme/app/pull/12', existing: true,
  number: 12, title: null, head: null, base: null,
});
assert.strictEqual(prCreates().length, 1, 'no second PR');
git('switch', '-q', 'feat/search-filters');
assert.match(fs.readFileSync(path.join(sessionDir, 'INDEX.md'), 'utf-8'),
  /- \*\*Pull request:\*\* #12 \(already open, updated by the push\) — https:\/\/github\.com\/acme\/app\/pull\/12\r?\n/);

// ------------------------------- C. issue session: the grill write files the issue
git('switch', '-q', 'main');
ok('start.js', '--issue', 'Crash on save');
({ sessionId, sessionDir, configPath } = currentSession());
assert.strictEqual(readConfig(configPath).kind, 'issue');
target = JSON.parse(ok('write-prepare.js', '--json').out);
assert.strictEqual(target.target, 'grill');
fs.writeFileSync(target.payloadPath, sectionsText(target, 'Saving a large file crashes the app.'));

// gh fails: nothing written, payload kept, the retry works.
process.env.GH_STUB_FAIL_ISSUE = '1';
res = run('write-apply.js');
assert.strictEqual(res.code, 1);
assert.match(res.err, /gh issue create failed: gh: HTTP 502 \(nothing was written\)/);
assert.ok(fs.existsSync(target.payloadPath), 'payload kept for a retry');
assert.match(fs.readFileSync(path.join(sessionDir, '01-grill', 'resume.md'), 'utf-8'), /gps:fill/, 'resume still unfilled');
assert.strictEqual(readConfig(configPath).issue, undefined);
delete process.env.GH_STUB_FAIL_ISSUE;

res = ok('write-apply.js');
assert.match(res.out, /Issue #34: https:\/\/github\.com\/acme\/app\/issues\/34/);
config = readConfig(configPath);
assert.strictEqual(config.issue.number, 34);
assert.strictEqual(config.issue.url, 'https://github.com/acme/app/issues/34');
const issueCreates = ghCalls().filter((c) => c.args[0] === 'issue' && c.args[1] === 'create');
assert.strictEqual(issueCreates.length, 1);
assert.deepStrictEqual(issueCreates[0].args.slice(0, 4), ['issue', 'create', '--title', 'Crash on save']);
assert.match(issueCreates[0].body, /## Problem Statement\n\nSaving a large file crashes the app\./);
assert.match(issueCreates[0].body, /## Context & Constraints/);
assert.match(issueCreates[0].body, /gps session: `.+__crash-on-save`/);
assert.strictEqual(git('branch', '--show-current'), 'main', 'an issue session creates no branch at the grill write');
assert.strictEqual(config.git, undefined);
assert.deepStrictEqual(config.history.map((e) => e.event), ['session_started', 'issue_created', 'grill_written']);
assert.deepStrictEqual(config.history[1].detail, { number: 34, url: 'https://github.com/acme/app/issues/34' });
assert.strictEqual(config.history[1].at, config.issue.created_at);
assert.strictEqual(
  JSON.parse(ok('status.js', '--json').out).sessions.find((s) => s.sessionId === sessionId).issueUrl,
  'https://github.com/acme/app/issues/34'
);

// --------- C (continued). bounded issue session: finish comments, does not close
commit('save-fix.js', 'fix: handle large saves (#34)');
res = run('finish.js');
assert.strictEqual(res.code, 1, 'a bounded issue session asks before finishing');
assert.match(res.err, /Close issue #34 as well\?/);
res = ok('finish.js', '--keep-issue');
assert.match(res.out, /Summary posted on issue #34/);
assert.strictEqual(issueCalls('comment').length, 1);
assert.deepStrictEqual(issueCalls('comment')[0].args.slice(0, 3), ['issue', 'comment', '34']);
assert.match(issueCalls('comment')[0].body, /Saving a large file crashes the app\./);
assert.match(issueCalls('comment')[0].body, /fix: handle large saves/);
assert.strictEqual(issueCalls('close').length, 0, 'closing needs --close-issue');
assert.strictEqual(prCreates().length, 1, 'a bounded issue session opens no PR (only B did)');
let issueIndex = fs.readFileSync(path.join(sessionDir, 'INDEX.md'), 'utf-8');
assert.match(issueIndex, /## Issue/);
assert.match(issueIndex, /https:\/\/github\.com\/acme\/app\/issues\/34/);
assert.match(issueIndex, /Summary comment:\*\* posted/);
assert.match(issueIndex, /Closed:\*\* no/);
assert.doesNotMatch(issueIndex, /Branch & PR/);
config = readConfig(configPath);
assert.strictEqual(config.issue.commented, true);
assert.strictEqual(config.issue.closed, undefined);
assert.deepStrictEqual(config.history.map((e) => e.event),
  ['session_started', 'issue_created', 'grill_written', 'issue_commented', 'session_finished']);
assert.match(issueIndex, /## Timeline/);
assert.match(issueIndex, /\| issue_commented \|/);

// ------------------------------- E. bounded issue session, closed with the flag
({ sessionId, sessionDir, configPath } = startIssueSession('Typo in footer', 'The footer says "Copyrigth".'));
const typoIssue = readConfig(configPath).issue.number;
commit('footer.js', 'fix: footer typo');
res = ok('finish.js', '--close-issue');
assert.match(res.out, new RegExp(`Issue #${typoIssue} closed`));
assert.deepStrictEqual(issueCalls('close').pop().args, ['issue', 'close', String(typoIssue)]);
assert.strictEqual(readConfig(configPath).issue.closed, true);
assert.match(fs.readFileSync(path.join(sessionDir, 'INDEX.md'), 'utf-8'), /Closed:\*\* yes/);
assert.deepStrictEqual(readConfig(configPath).history.map((e) => e.event),
  ['session_started', 'issue_created', 'grill_written', 'issue_commented', 'issue_closed', 'session_finished']);

// ------------------------- G. gh comment fails: finish remains open for retry
({ sessionId, sessionDir, configPath } = startIssueSession('Broken link', 'The docs link 404s.'));
const linkIssue = readConfig(configPath).issue.number;
commit('docs.js', 'fix: docs link');
process.env.GH_STUB_FAIL_COMMENT = '1';
res = run('finish.js', '--keep-issue');
delete process.env.GH_STUB_FAIL_COMMENT;
assert.strictEqual(res.code, 1);
assert.match(res.err, /Issue delivery failed: comment: gh: HTTP 403/);
assert.strictEqual(readConfig(configPath).issue.commented, undefined);
assert.strictEqual(readConfig(configPath).finished_at, undefined);
assert.strictEqual(currentSession().sessionId, sessionId);
res = ok('finish.js', '--keep-issue');
assert.strictEqual(readConfig(configPath).issue.commented, true);

// ------------------- H. planned issue session: branch + PR "Closes #N", no comment/close
git('switch', '-q', 'main');
({ sessionId, sessionDir, configPath } = startIssueSession('Slow search', 'Search takes ten seconds.'));
const searchIssue = readConfig(configPath).issue.number;
ok('plan.js');
target = JSON.parse(ok('write-prepare.js', '--json').out);
fs.writeFileSync(target.payloadPath, planPayload(target, '**Branch:** fix/slow-search\n', 'index'));
ok('write-apply.js');
assert.strictEqual(git('branch', '--show-current'), 'fix/slow-search');
markTicketDone(sessionDir, 'index');
commit('index.js', 'fix: index search terms');
const commentsBefore = issueCalls('comment').length;
const closesBefore = issueCalls('close').length;
res = ok('finish.js', '--close-issue');
assert.match(res.err, /--close-issue ignored: the pull request closes the issue when it is merged/);
const searchPr = prCreates().pop();
assert.strictEqual(searchPr.args[searchPr.args.indexOf('--title') + 1], 'fix: Slow search');
assert.match(searchPr.body, new RegExp(`Closes #${searchIssue}`));
assert.strictEqual(issueCalls('comment').length, commentsBefore, 'the PR closes the issue: no comment');
assert.strictEqual(issueCalls('close').length, closesBefore, 'the PR closes the issue: no close');
git('switch', '-q', 'fix/slow-search'); // the record lives on the session branch
issueIndex = fs.readFileSync(path.join(sessionDir, 'INDEX.md'), 'utf-8');
assert.match(issueIndex, /## Issue/);
assert.match(issueIndex, /Closed by:\*\* the pull request/);
assert.match(issueIndex, /## Branch & PR/);
const plannedEvents = readConfig(configPath).history.map((e) => e.event);
assert.ok(['issue_created', 'branch_created', 'plan_written', 'ticket_done', 'pr_opened', 'session_finished']
  .every((name) => plannedEvents.includes(name)), `planned issue session events: ${plannedEvents.join(', ')}`);
assert.ok(!plannedEvents.includes('issue_commented') && !plannedEvents.includes('issue_closed'));
assert.ok(plannedEvents.indexOf('pr_opened') < plannedEvents.indexOf('session_finished'));
assert.match(issueIndex, /\| pr_opened \|/);

// ---------------- I. a failed write after the branch / issue exists can be retried
// Failure injection: a preload makes fs.writeFileSync throw once for a path
// containing GPS_TEST_FAIL_WRITE (the marker file records that it fired).
const failOnce = path.join(tmp, 'fail-once.js');
fs.writeFileSync(failOnce, `
const fs = require('fs');
const realWrite = fs.writeFileSync;
fs.writeFileSync = function (file, ...rest) {
  const needle = process.env.GPS_TEST_FAIL_WRITE;
  const marker = process.env.GPS_TEST_FAIL_MARKER;
  if (needle && marker && String(file).includes(needle) && !fs.existsSync(marker)) {
    realWrite(marker, 'fired');
    throw new Error('injected write failure');
  }
  return realWrite.call(this, file, ...rest);
};
`);
const failWriteEnv = (needle, markerName) => ({
  NODE_OPTIONS: `--require "${failOnce.split(path.sep).join('/')}"`,
  GPS_TEST_FAIL_WRITE: needle,
  GPS_TEST_FAIL_MARKER: path.join(tmp, markerName),
});

// I1. plan write: branch created, then a ticket write fails.
git('switch', '-q', 'main');
ok('start.js', 'Retry Branch');
({ sessionId, sessionDir, configPath } = currentSession());
target = JSON.parse(ok('write-prepare.js', '--json').out);
fs.writeFileSync(target.payloadPath, sectionsText(target, 'Branch retry.'));
ok('write-apply.js');
ok('plan.js');
target = JSON.parse(ok('write-prepare.js', '--json').out);
fs.writeFileSync(target.payloadPath, planPayload(target, '**Branch:** feat/retry-branch\n', 'retryslug'));
res = runWithEnv(failWriteEnv('01-retryslug', 'branch-fail-marker'), 'write-apply.js');
assert.strictEqual(res.code, 1);
assert.match(res.err, /injected write failure/);
assert.ok(fs.existsSync(path.join(tmp, 'branch-fail-marker')), 'the failure was injected');
assert.strictEqual(git('branch', '--show-current'), 'feat/retry-branch', 'the branch exists and is checked out');
assert.strictEqual(readConfig(configPath).git.branch, 'feat/retry-branch', 'the branch is recorded before the files are written');
assert.ok(fs.existsSync(target.payloadPath), 'payload kept for a retry');

res = ok('write-apply.js');
assert.strictEqual(git('branch', '--show-current'), 'feat/retry-branch');
assert.ok(fs.existsSync(path.join(sessionDir, '02-plan', 'tickets', '01-retryslug.md')), 'ticket written on the retry');
config = readConfig(configPath);
assert.strictEqual(config.git.branch, 'feat/retry-branch');
assert.strictEqual(config.history.filter((e) => e.event === 'branch_created').length, 1);
assert.strictEqual(config.history.filter((e) => e.event === 'plan_written').length, 1);
assert.ok(!fs.existsSync(target.payloadPath), 'payload removed once written');

// I1b. finish --title overrides the raw feature name in the PR title
// (the branchType prefix stays mechanical).
markTicketDone(sessionDir, 'retryslug');
res = ok('finish.js', '--title', 'Recover from a mid-write crash cleanly');
assert.match(res.out, /🔀 Pull request #12 \(new\): feat: Recover from a mid-write crash cleanly \(feat\/retry-branch → main\)/);
const retryPr = prCreates()[prCreates().length - 1];
assert.deepStrictEqual(retryPr.args.slice(0, 8),
  ['pr', 'create', '--base', 'main', '--head', 'feat/retry-branch', '--title', 'feat: Recover from a mid-write crash cleanly']);

// I2. grill write of an issue session: issue filed, then resume.md fails.
git('switch', '-q', 'main');
ok('start.js', '--issue', 'Retry Issue');
({ sessionId, sessionDir, configPath } = currentSession());
target = JSON.parse(ok('write-prepare.js', '--json').out);
fs.writeFileSync(target.payloadPath, sectionsText(target, 'Issue retry.'));
const issueCreatesBefore = issueCalls('create').length;
res = runWithEnv(failWriteEnv('resume.md', 'issue-fail-marker'), 'write-apply.js');
assert.strictEqual(res.code, 1);
assert.match(res.err, /injected write failure/);
assert.ok(fs.existsSync(path.join(tmp, 'issue-fail-marker')), 'the failure was injected');
assert.strictEqual(issueCalls('create').length, issueCreatesBefore + 1, 'exactly one issue filed');
assert.ok(readConfig(configPath).issue.number, 'the issue is recorded before resume.md is written');
assert.match(fs.readFileSync(path.join(sessionDir, '01-grill', 'resume.md'), 'utf-8'), /gps:fill/, 'resume still unfilled');

ok('write-apply.js');
assert.strictEqual(issueCalls('create').length, issueCreatesBefore + 1, 'the retry files no second issue');
assert.doesNotMatch(fs.readFileSync(path.join(sessionDir, '01-grill', 'resume.md'), 'utf-8'), /gps:fill/, 'resume filled');
config = readConfig(configPath);
assert.strictEqual(config.history.filter((e) => e.event === 'issue_created').length, 1);
assert.strictEqual(config.history.filter((e) => e.event === 'grill_written').length, 1);

// ---------------------------- J. releases: push, then a GitHub Release by policy
{
  const rroot = path.join(tmp, 'relrepo');
  const rbare = path.join(tmp, 'relorigin.git');
  fs.mkdirSync(rroot);
  const rgit = (...args) => execFileSync('git', args, { cwd: rroot, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const rrun = (...args) => {
    const r = spawnSync(process.execPath, [path.join(SCRIPTS, 'release.js'), ...args], {
      cwd: rroot, encoding: 'utf-8', env: { ...process.env, CLAUDE_CODE_SESSION_ID: '', GPS_GH_BIN: ghStub },
    });
    return { code: r.status, out: r.stdout, err: r.stderr };
  };
  const rok = (...args) => {
    const r = rrun(...args);
    assert.strictEqual(r.code, 0, `release.js ${args.join(' ')} failed:\n${r.err}`);
    return r;
  };
  const writeProjectConfig = (githubRelease) => {
    fs.mkdirSync(path.join(rroot, '.work'), { recursive: true });
    fs.writeFileSync(path.join(rroot, '.work', 'gps-config.json'), JSON.stringify({
      version: 1, github: { enabled: true }, release: githubRelease ? { githubRelease } : {},
    }, null, 2));
  };
  // A finished session's changelog fragment, as changelog-apply.js writes it.
  let fragments = 0;
  const addUnreleased = (bullet, level) => {
    fragments += 1;
    const dir = path.join(rroot, '.work', 'changelog');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `s-${fragments}.md`), `---\nbump: ${level}\nfloor: ${level}\n---\n- ${bullet}\n`);
  };
  const releaseCalls = (verb) => ghCalls().filter((c) => c.args[0] === 'release' && c.args[1] === verb);
  const remoteTags = () => execFileSync('git', ['--git-dir', rbare, 'tag'], { encoding: 'utf-8' }).trim().split('\n');
  const cutAndPush = (version, bullet, level) => {
    addUnreleased(bullet, level);
    rgit('add', '-A');
    rgit('commit', '-q', '-m', `feat: ${bullet}`);
    rok('--version', version);
    return JSON.parse(rok('--push', '--json').out);
  };

  rgit('init', '-q', '-b', 'main');
  rgit('config', 'user.email', 'e2e@example.com');
  rgit('config', 'user.name', 'E2E');
  rgit('remote', 'add', 'origin', 'https://github.com/acme/app.git');
  execFileSync('git', ['init', '-q', '--bare', rbare], { stdio: 'ignore' });
  rgit('config', `url.${rbare.replace(/\\/g, '/')}.insteadOf`, 'https://github.com/acme/app.git');
  fs.writeFileSync(path.join(rroot, 'package.json'), JSON.stringify({ name: 'app', version: '1.4.2' }, null, 2) + '\n');
  writeProjectConfig(null);
  rgit('add', '-A');
  rgit('commit', '-q', '-m', 'initial');

  // Default policy minor+: a minor release gets a GitHub Release.
  let data = cutAndPush('1.5.0', 'Add export', 'minor');
  assert.strictEqual(data.version, '1.5.0');
  assert.strictEqual(data.pushed, true);
  assert.deepStrictEqual(data.release, { ok: true, url: 'https://github.com/acme/app/releases/tag/v1.5.0' });
  assert.ok(remoteTags().includes('v1.5.0'));
  assert.strictEqual(releaseCalls('create').length, 1);
  const created = releaseCalls('create')[0];
  assert.deepStrictEqual(created.args.slice(0, 5), ['release', 'create', 'v1.5.0', '--title', '1.5.0']);
  assert.match(created.body, /Add export/);
  assert.doesNotMatch(created.body, /gps:/);
  assert.strictEqual(rgit('status', '--porcelain'), '');
  assert.match(rgit('show', '--name-only', '--format=', 'v1.5.0'), /^\.work\/changelog\/s-1\.md$/m, 'the release commit deletes the fragment');

  // Second --push: no second push, no second release.
  data = JSON.parse(rok('--push', '--json').out);
  assert.strictEqual(data.pushed, false);
  assert.strictEqual(data.release.ok, true);
  assert.strictEqual(releaseCalls('create').length, 1, 'no second release create');

  // A patch release under minor+: pushed, no GitHub Release.
  data = cutAndPush('1.5.1', 'Fix export', 'patch');
  assert.strictEqual(data.pushed, true);
  assert.deepStrictEqual(data.release, { skipped: 'policy' });
  assert.strictEqual(releaseCalls('create').length, 1);

  // Patch fragments, but the user chose a minor version: the release is minor,
  // so minor+ publishes it.
  addUnreleased('Polish export', 'patch');
  rgit('add', '-A');
  rgit('commit', '-q', '-m', 'fix: polish export');
  assert.strictEqual(JSON.parse(rok('--json').out).suggested, '1.5.2');
  rok('--version', '1.6.0');
  assert.match(rgit('log', '-1', '--format=%B'), /Bump: minor/);
  data = JSON.parse(rok('--push', '--json').out);
  assert.strictEqual(data.release.ok, true);
  assert.strictEqual(releaseCalls('create').length, 2);
  assert.strictEqual(releaseCalls('create')[1].args[2], 'v1.6.0');

  // githubRelease "all": the patch release is published too.
  writeProjectConfig('all');
  rgit('add', '-A');
  rgit('commit', '-q', '-m', 'chore: release policy all');
  data = cutAndPush('1.6.1', 'Fix import', 'patch');
  assert.strictEqual(data.release.ok, true);
  assert.strictEqual(releaseCalls('create').length, 3);

  // "none": never.
  writeProjectConfig('none');
  rgit('add', '-A');
  rgit('commit', '-q', '-m', 'chore: release policy none');
  data = cutAndPush('1.7.0', 'Add sharing', 'minor');
  assert.deepStrictEqual(data.release, { skipped: 'policy' });
  assert.strictEqual(releaseCalls('create').length, 3);

  // gh fails after a good push: exit 0, a warning with the manual command.
  writeProjectConfig('all');
  rgit('add', '-A');
  rgit('commit', '-q', '-m', 'chore: release policy all again');
  addUnreleased('Fix sharing', 'patch');
  rgit('add', '-A');
  rgit('commit', '-q', '-m', 'fix: sharing');
  rok('--version', '1.7.1');
  const failed = spawnSync(process.execPath, [path.join(SCRIPTS, 'release.js'), '--push', '--json'], {
    cwd: rroot, encoding: 'utf-8',
    env: { ...process.env, CLAUDE_CODE_SESSION_ID: '', GPS_GH_BIN: ghStub, GH_STUB_FAIL_RELEASE: '1' },
  });
  assert.strictEqual(failed.status, 0);
  assert.match(failed.stderr, /gh release create v1\.7\.1/);
  const keptNotes = /--notes-file "([^"]+)"/.exec(failed.stderr);
  assert.ok(keptNotes, 'the by-hand command names a notes file');
  assert.match(fs.readFileSync(keptNotes[1], 'utf-8'), /Fix sharing/);
  fs.rmSync(path.dirname(keptNotes[1]), { recursive: true, force: true });
  const failedData = JSON.parse(failed.stdout);
  assert.strictEqual(failedData.pushed, true);
  assert.strictEqual(failedData.release.ok, false);
  assert.ok(remoteTags().includes('v1.7.1'));
  // Re-run: the push is skipped, the release is retried and now created.
  data = JSON.parse(rok('--push', '--json').out);
  assert.strictEqual(data.pushed, false);
  assert.strictEqual(data.release.ok, true);
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log('# github-flow.test.js: all assertions passed');
