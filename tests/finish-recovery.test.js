// Real scripts and local Git; only GitHub's network boundary is stubbed.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const h = require('./helpers');

// Spec mode: one living spec, and a delta that modifies a requirement and adds one.
const LIVING = '# Auth\n\n## Purpose\n\nLet people sign in.\n\n## Requirements\n\n### Requirement: Sign in\nThe system SHALL accept valid credentials.\n\n#### Scenario: Valid login\n- WHEN the user gives valid credentials\n- THEN the user is signed in\n';
const DELTA = '## MODIFIED Requirements\n\n### Requirement: Sign in\nThe system SHALL accept valid credentials and lock after three bad passwords.\n\n#### Scenario: Valid login\n- WHEN the user gives valid credentials\n- THEN the user is signed in\n\n#### Scenario: Lockout\n- WHEN three bad passwords arrive\n- THEN the account locks\n\n'
  + '## ADDED Requirements\n\n### Requirement: Audit\nThe system SHALL log every sign-in.\n\n#### Scenario: Logged\n- WHEN a user signs in\n- THEN an entry is written\n';
const CRITERIA = '**Acceptance Criteria:**\n- [ ] `auth/Valid login`, `auth/Lockout` and `auth/Logged` hold\n';

// Saves the spec-mode grill (Standard size, one delta block for auth).
function specGrill(root, env) {
  const prep = h.json(root, 'write-prepare.js', [], env);
  const fields = prep.fields.map((f) => `**${f}:** ${f === 'Size' ? 'Standard' : 'Filled.'}\n`).join('');
  fs.writeFileSync(prep.payloadPath, `${fields}\n${prep.sections.map((x) => `## ${x}\n\n${x} content.\n`).join('\n')}\n--- spec: auth ---\n${DELTA}`);
  h.ok(root, 'write-apply.js', [], env);
}

function fixture(name, issue = false, spec = false) {
  const root = h.gitProject(`gps-finish-${name}-`);
  const remote = h.tempProject('gps-finish-remote-');
  h.git(remote, 'init', '--bare', '-q');
  h.git(root, 'remote', 'add', 'origin', 'https://github.com/fixture/finish.git');
  h.git(root, 'config', `url.${remote.replace(/\\/g, '/')}.insteadOf`, 'https://github.com/fixture/finish.git');
  const stub = path.join(remote, 'gh.js');
  const calls = path.join(remote, 'calls.json');
  fs.writeFileSync(stub, `
const fs = require('fs');
const args = process.argv.slice(2);
const file = ${JSON.stringify(calls)};
const calls = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : [];
calls.push(args); fs.writeFileSync(file, JSON.stringify(calls));
if (args[0] === 'auth') process.exit(0);
if (args[1] === 'list') {
  if (process.env.FAIL_LOOKUP) { console.error('lookup denied'); process.exit(1); }
  if (calls.some(a => a[1] === 'create')) console.log('https://github.com/fixture/finish/pull/1');
  process.exit(0);
}
if (args[1] === 'view') {
  if (args[0] === 'issue') {
    const comments = calls.filter(a => a[0] === 'issue' && a[1] === 'comment').map(a => ({ body: 'gps session: ' + String.fromCharCode(96) + process.env.FIXTURE_SESSION + String.fromCharCode(96) }));
    console.log(JSON.stringify({ comments }));
  } else console.log('{}');
  process.exit(0);
}
if (args[1] === 'create') {
  const bodyAt = args.indexOf('--body-file');
  if (bodyAt >= 0) fs.writeFileSync(file + '.body', fs.readFileSync(args[bodyAt + 1]));
  if (process.env.FAIL_CREATE) { console.error('create denied'); process.exit(1); }
  console.log('https://github.com/fixture/finish/' + (args[0] === 'issue' ? 'issues' : 'pull') + '/1');
}
`);
  const env = { GPS_GH_BIN: stub };
  if (spec) {
    fs.mkdirSync(path.join(root, '.work', 'specs', 'auth'), { recursive: true });
    fs.writeFileSync(path.join(root, '.work', 'specs', 'auth', 'spec.md'), LIVING);
  }
  h.ok(root, 'start.js', [...(issue ? ['--issue'] : []), name], env);
  if (spec) specGrill(root, env);
  else h.writeGrill(root, {}, env);
  if (!issue) {
    h.writePlan(root, [spec ? { slug: 'a', body: CRITERIA } : 'a'], { branch: `feat/${name}` }, env);
    h.completeTicket(root, 1, 'a', env);
  }
  const id = h.currentSession(root);
  env.FIXTURE_SESSION = id;
  const configPath = h.configPath(root);
  return { root, remote, env, id, configPath, calls: () => JSON.parse(fs.readFileSync(calls)), prBody: () => fs.readFileSync(calls + '.body', 'utf-8') };
}

{
  const f = fixture('push-failure');
  h.git(f.root, 'remote', 'set-url', '--push', 'origin', path.join(f.remote, 'missing'));
  const result = h.run(f.root, 'finish.js', [], f.env);
  h.assertFails(result, 1, /push.*failed|delivery.*failed/i);
  assert.strictEqual(h.currentSession(f.root), f.id);
  assert.strictEqual(h.git(f.root, 'branch', '--show-current'), 'feat/push-failure');
  assert.strictEqual(JSON.parse(fs.readFileSync(f.configPath)).finished_at, undefined);
  h.git(f.root, 'remote', 'set-url', '--push', 'origin', f.remote);
  h.ok(f.root, 'finish.js', [], f.env);
  assert.strictEqual(f.calls().filter(a => a[1] === 'create').length, 1);
  assert.doesNotMatch(f.prBody(), /Spec changes/, 'no spec mode: no spec section');
}

{
  const f = fixture('lookup-failure');
  h.assertFails(h.run(f.root, 'finish.js', [], { ...f.env, FAIL_LOOKUP: '1' }), 1, /lookup denied/);
  assert.strictEqual(f.calls().filter(a => a[1] === 'create').length, 0, 'lookup errors cannot authorize creating a PR');
  assert.strictEqual(h.currentSession(f.root), f.id);
  h.ok(f.root, 'finish.js', [], f.env);
}

{
  const f = fixture('record-failure');
  const hook = path.join(f.root, '.git', 'hooks', 'pre-commit');
  fs.writeFileSync(hook, '#!/bin/sh\necho record-denied >&2\nexit 1\n', { mode: 0o755 });
  h.assertFails(h.run(f.root, 'finish.js', [], f.env), 1, /record.*failed|record-denied/i);
  assert.strictEqual(h.git(f.root, 'branch', '--show-current'), 'feat/record-failure');
  const status = h.json(f.root, 'status.js', [], f.env);
  assert.ok(status.finishRecovery, 'status exposes pending finish recovery');
  assert.strictEqual(status.finishRecovery.sessionId, f.id);
  assert.match(h.ok(f.root, 'status.js', [], f.env).out, /delivery.*pending.*finish/i);
  fs.unlinkSync(hook);
  h.ok(f.root, 'finish.js', [], f.env);
  assert.strictEqual(f.calls().filter(a => a[1] === 'create').length, 1, 'record retry reuses PR');
  h.git(f.root, 'switch', '-q', 'feat/record-failure');
  const config = JSON.parse(fs.readFileSync(f.configPath));
  assert.strictEqual(config.history.filter(e => e.event === 'session_finished').length, 1);
}

{
  const f = fixture('interrupted-record');
  const shim = path.join(f.remote, 'interrupt.js');
  fs.writeFileSync(shim, `
const fs = require('fs');
const real = fs.rmSync;
fs.rmSync = function(file, ...args) {
  const result = real.call(this, file, ...args);
  if (String(file).endsWith('.current-session')) process.exit(77);
  return result;
};
`);
  const interrupted = h.run(f.root, 'finish.js', [], { ...f.env, NODE_OPTIONS: `--require "${shim.replace(/\\/g, '/')}"` });
  assert.strictEqual(interrupted.code, 77, interrupted.err);
  h.ok(f.root, 'finish.js', [], f.env);
  assert.strictEqual(f.calls().filter(a => a[1] === 'create').length, 1);
  assert.strictEqual(h.git(f.root, 'branch', '--show-current'), 'main');
}

{
  const f = fixture('comment-interruption', true);
  const shim = path.join(f.remote, 'comment-interrupt.js');
  fs.writeFileSync(shim, `
const fs = require('fs');
const real = fs.writeFileSync;
fs.writeFileSync = function(file, content, ...args) {
  if (String(file).includes('.session-config.json') && String(content).includes('"commented": true')) {
    throw new Error('interrupted after remote comment');
  }
  return real.call(this, file, content, ...args);
};
`);
  h.assertFails(h.run(f.root, 'finish.js', ['--keep-issue'], {
    ...f.env, NODE_OPTIONS: `--require "${shim.replace(/\\/g, '/')}"`,
  }), 1, /interrupted after remote comment/);
  h.ok(f.root, 'finish.js', [], f.env);
  assert.strictEqual(f.calls().filter(a => a[0] === 'issue' && a[1] === 'comment').length, 1, 'ambiguous comment success is reconciled, never repeated');
}

{
  const f = fixture('record-push-failure');
  const hook = path.join(f.remote, 'hooks', 'pre-receive');
  fs.writeFileSync(hook, '#!/bin/sh\ncount=$(cat push-count 2>/dev/null || echo 0)\ncount=$((count + 1))\necho "$count" > push-count\nif [ "$count" = 2 ]; then echo final-push-denied >&2; exit 1; fi\n', { mode: 0o755 });
  h.assertFails(h.run(f.root, 'finish.js', [], f.env), 1, /record push failed/);
  assert.strictEqual(h.git(f.root, 'branch', '--show-current'), 'feat/record-push-failure');
  h.ok(f.root, 'finish.js', [], f.env);
  assert.strictEqual(f.calls().filter(a => a[1] === 'create').length, 1);
}

{
  const f = fixture('different-session');
  h.assertFails(h.run(f.root, 'finish.js', [], { ...f.env, FAIL_CREATE: '1' }), 1);
  h.ok(f.root, 'start.js', ['new-session'], f.env);
  const selected = h.currentSession(f.root);
  h.assertFails(h.run(f.root, 'finish.js', [], f.env), 1, /different session|another session/i);
  assert.strictEqual(h.currentSession(f.root), selected, 'recovery must not clear another session pointer');
}

{
  const root = h.gitProject('gps-invalid-session-');
  h.shipReady(root, 'invalid', ['a']);
  h.ok(root, 'ticket-start.js', ['1']);
  h.fillLog(root, '01-a');
  const configPath = h.configPath(root);
  fs.writeFileSync(configPath, '[]');
  fs.writeFileSync(path.join(root, 'a.js'), '// work\n');
  const head = h.git(root, 'rev-parse', 'HEAD');
  h.assertFails(h.run(root, 'ticket-complete.js', ['1', '--message', 'fix: a', '--file', 'a.js']), 1, /config.*object|invalid.*config/i);
  assert.strictEqual(h.git(root, 'rev-parse', 'HEAD'), head);
  assert.strictEqual(fs.readFileSync(configPath, 'utf8'), '[]');
}

{
  // The delta merges once: a retry after the merge was recorded skips the check and the merge.
  const f = fixture('spec-recorded', false, true);
  const specFile = path.join(f.root, '.work', 'specs', 'auth', 'spec.md');
  const hook = path.join(f.root, '.git', 'hooks', 'pre-commit');
  fs.writeFileSync(hook, '#!/bin/sh\necho record-denied >&2\nexit 1\n', { mode: 0o755 });
  h.assertFails(h.run(f.root, 'finish.js', [], f.env), 1, /record.*failed|record-denied/i);
  assert.match(fs.readFileSync(specFile, 'utf-8'), /### Requirement: Audit/, 'merged before the record commit');
  assert.match(f.prBody(), /## Spec changes\n\n- auth \+1 ~1 -0 →0\n/);
  assert.ok(JSON.parse(fs.readFileSync(f.configPath)).history.some(e => e.event === 'spec_merged'));

  // The living spec changes so that the delta no longer applies: the retry neither re-validates nor merges again.
  const other = LIVING.replace('Sign in', 'Log in');
  fs.writeFileSync(specFile, other);
  fs.unlinkSync(hook);
  h.ok(f.root, 'finish.js', [], f.env);
  h.git(f.root, 'switch', '-q', 'feat/spec-recorded');
  assert.strictEqual(h.git(f.root, 'show', 'HEAD:.work/specs/auth/spec.md').replace(/\r/g, ''), other.trim(), 'the retry left the spec alone, and committed it');
  assert.strictEqual(JSON.parse(fs.readFileSync(f.configPath)).history.filter(e => e.event === 'spec_merged').length, 1);
  assert.strictEqual(f.calls().filter(a => a[1] === 'create').length, 1);
}

{
  // A crash after the specs were written and before spec_merged was recorded: the retry
  // sees the specs already merged, records the event and merges nothing twice.
  const f = fixture('spec-crash', false, true);
  const shim = path.join(f.remote, 'spec-interrupt.js');
  fs.writeFileSync(shim, `
const fs = require('fs');
const real = fs.writeFileSync;
fs.writeFileSync = function(file, content, ...args) {
  if (String(file).includes('.session-config.json') && String(content).includes('"event": "spec_merged"')) process.exit(77);
  return real.call(this, file, content, ...args);
};
`);
  const interrupted = h.run(f.root, 'finish.js', [], { ...f.env, NODE_OPTIONS: `--require "${shim.replace(/\\/g, '/')}"` });
  assert.strictEqual(interrupted.code, 77, interrupted.err);
  const specFile = path.join(f.root, '.work', 'specs', 'auth', 'spec.md');
  const merged = fs.readFileSync(specFile, 'utf-8');
  assert.match(merged, /### Requirement: Audit/);
  assert.ok(!JSON.parse(fs.readFileSync(f.configPath)).history.some(e => e.event === 'spec_merged'));

  const res = h.ok(f.root, 'finish.js', [], f.env);
  assert.match(res.out, /📐 Spec merged into \.work\/specs\/: auth \+1 ~1 -0 →0/);
  assert.strictEqual(h.git(f.root, 'branch', '--show-current'), 'main');
  h.git(f.root, 'switch', '-q', 'feat/spec-crash');
  assert.strictEqual(h.git(f.root, 'show', 'HEAD:.work/specs/auth/spec.md').replace(/\r/g, ''), merged.trim(), 'merged once, not twice');
  assert.strictEqual((merged.match(/### Requirement: Audit/g) || []).length, 1);
  assert.strictEqual(JSON.parse(fs.readFileSync(f.configPath)).history.filter(e => e.event === 'spec_merged').length, 1);
  assert.match(h.git(f.root, 'show', '--name-only', '--format=', 'HEAD'), /^\.work\/specs\/auth\/spec\.md$/m);
  assert.strictEqual(f.calls().filter(a => a[1] === 'create').length, 1);
}

h.done('finish-recovery.test.js');
