// tests/lib/aidb.test.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { aidbCommand, detectAidb, aidbEnabled } = require('../../skills/gps/scripts/lib/aidb');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gps-aidb-'));
const stub = path.join(__dirname, '..', 'fixtures', 'aidb-stub.js');

delete process.env.GPS_AIDB_BIN;
assert.deepStrictEqual(aidbCommand(), { file: 'aidb', prefix: [] });
process.env.GPS_AIDB_BIN = stub;
assert.deepStrictEqual(aidbCommand(), { file: process.execPath, prefix: [stub] });

const log = path.join(tmp, 'log');
process.env.AIDB_STUB_LOG = log;
assert.deepStrictEqual(detectAidb(), { found: true, version: 'aidb 0.5.0-stub' });
assert.deepStrictEqual(JSON.parse(fs.readFileSync(log, 'utf-8')).args, ['--version']);
delete process.env.AIDB_STUB_LOG;

process.env.AIDB_STUB_FAIL = '1';
assert.deepStrictEqual(detectAidb(), { found: false, reason: 'aidb stub: forced failure' });
delete process.env.AIDB_STUB_FAIL;

process.env.AIDB_STUB_HANG = '1';
process.env.GPS_AIDB_TIMEOUT_MS = '500';
assert.deepStrictEqual(detectAidb(), { found: false, reason: 'no answer within 500 ms' });
delete process.env.AIDB_STUB_HANG;
delete process.env.GPS_AIDB_TIMEOUT_MS;

process.env.GPS_AIDB_BIN = path.join(tmp, 'no-such-aidb');
assert.deepStrictEqual(detectAidb(), { found: false, reason: 'not on the PATH' });
delete process.env.GPS_AIDB_BIN;

// Enabled only for a literal true; reading creates and changes nothing.
assert.strictEqual(aidbEnabled(tmp), false);
assert.ok(!fs.existsSync(path.join(tmp, '.work')));
fs.mkdirSync(path.join(tmp, '.work'));
const file = path.join(tmp, '.work', 'gps-config.json');
for (const [config, expected] of [[{}, false], [{ aidb: {} }, false], [{ aidb: { enabled: false } }, false],
  [{ aidb: { enabled: 'true' } }, false], [{ aidb: { enabled: true } }, true]]) {
  const text = JSON.stringify(config);
  fs.writeFileSync(file, text);
  assert.strictEqual(aidbEnabled(tmp), expected, text);
  assert.strictEqual(fs.readFileSync(file, 'utf-8'), text);
}

// recordStep: with the link on (left above), the step is piped in the project root.
const fresh = () => {
  delete require.cache[require.resolve('../../skills/gps/scripts/lib/aidb')];
  return require('../../skills/gps/scripts/lib/aidb');
};
const calls = () => fs.readFileSync(log, 'utf-8').trim().split('\n').map((line) => JSON.parse(line));
process.env.GPS_AIDB_BIN = stub;
process.env.AIDB_STUB_LOG = log;
fs.rmSync(log);
assert.strictEqual(fresh().recordStep(tmp, () => ({ event: 'x' })), null);
assert.deepStrictEqual(calls().map((c) => [c.args, fs.realpathSync(c.cwd), c.stdin]),
  [[['gps', 'record'], fs.realpathSync(tmp), '{"event":"x"}']]);

// Each failure gives its reason once; after it nothing more is sent.
for (const [env, reason] of [
  [{ AIDB_STUB_FAIL: '1' }, 'aidb stub: forced failure'],
  [{ AIDB_STUB_HANG: '1', GPS_AIDB_TIMEOUT_MS: '500' }, 'no answer within 500 ms'],
  [{ GPS_AIDB_BIN: path.join(tmp, 'no-such-aidb') }, 'not on the PATH'],
]) {
  const aidb = fresh();
  Object.assign(process.env, { GPS_AIDB_BIN: stub }, env);
  assert.strictEqual(aidb.recordStep(tmp, () => ({})), reason);
  for (const name of Object.keys(env)) delete process.env[name];
  process.env.GPS_AIDB_BIN = stub;
  fs.rmSync(log, { force: true });
  assert.strictEqual(aidb.recordStep(tmp, () => ({})), null, reason);
  assert.ok(!fs.existsSync(log), `${reason}: nothing more is sent`);
}

// Link off: no process, and the step is not even built.
fs.writeFileSync(file, '{}');
assert.strictEqual(fresh().recordStep(tmp, () => assert.fail('built with the link off')), null);
assert.ok(!fs.existsSync(log));

// The grill's line names the specs in spec mode only; the other lines never do.
{
  const { recallLine } = fresh();
  fs.writeFileSync(file, JSON.stringify({ aidb: { enabled: true } }));
  const plain = recallLine(tmp, 'grill');
  assert.doesNotMatch(plain, /specs/);
  fs.mkdirSync(path.join(tmp, '.work', 'specs'));
  assert.strictEqual(recallLine(tmp, 'grill'), `${plain} For a capability the request touches, run `
    + '`aidb recall --path .work/specs/<capability>` for the sessions and decisions behind it.');
  for (const phase of ['plan', 'ticket', 'brief']) assert.doesNotMatch(recallLine(tmp, phase), /specs/, phase);
  fs.rmdirSync(path.join(tmp, '.work', 'specs'));
  fs.writeFileSync(file, '{}');
}

// recordSpecs: nothing with the link off or without .work/specs/.
const unbuilt = () => assert.fail('built with nothing to send');
assert.strictEqual(fresh().recordSpecs(tmp, unbuilt), null);
fs.writeFileSync(file, JSON.stringify({ aidb: { enabled: true } }));
assert.strictEqual(fresh().recordSpecs(tmp, unbuilt), null);
fs.mkdirSync(path.join(tmp, '.work', 'specs'));
fs.writeFileSync(file, '{}');
assert.strictEqual(fresh().recordSpecs(tmp, unbuilt), null);
assert.ok(!fs.existsSync(log));

// Both on: the input is piped in the project root.
fs.writeFileSync(file, JSON.stringify({ aidb: { enabled: true } }));
assert.strictEqual(fresh().recordSpecs(tmp, () => ({ specs: [] })), null);
assert.deepStrictEqual(calls().map((c) => [c.args, fs.realpathSync(c.cwd), c.stdin]),
  [[['gps', 'record-specs'], fs.realpathSync(tmp), '{"specs":[]}']]);

// After a failed send no more specs go, steps still do.
for (const [env, reason] of [
  [{ AIDB_STUB_FAIL: '1' }, 'aidb stub: forced failure'],
  [{ AIDB_STUB_NO_SPECS: '1' }, 'storing specs needs aidb 0.5.0 or newer'],
  [{ GPS_AIDB_BIN: path.join(tmp, 'no-such-aidb') }, 'not on the PATH'],
]) {
  const aidb = fresh();
  Object.assign(process.env, env);
  assert.strictEqual(aidb.recordSpecs(tmp, () => ({})), reason);
  for (const name of Object.keys(env)) delete process.env[name];
  process.env.GPS_AIDB_BIN = stub;
  fs.rmSync(log, { force: true });
  assert.strictEqual(aidb.recordSpecs(tmp, unbuilt), null, reason);
  assert.ok(!fs.existsSync(log), `${reason}: no more specs are sent`);
  assert.strictEqual(aidb.recordStep(tmp, () => ({})), null, reason);
  assert.deepStrictEqual(calls().map((c) => c.args), [['gps', 'record']], reason);
}
assert.strictEqual(fresh().recordSpecs(tmp, () => { throw new Error('unreadable spec'); }), 'unreadable spec');
delete process.env.GPS_AIDB_BIN;
delete process.env.AIDB_STUB_LOG;

// The setup: version check, and init/sync never throw.
{
  const { parseVersion, setupVersionProblem, initRepo, syncCommits } = require('../../skills/gps/scripts/lib/aidb');
  assert.deepStrictEqual(parseVersion('aidb 0.5.0'), [0, 5, 0]);
  assert.deepStrictEqual(parseVersion('aidb 1.12.3-dev'), [1, 12, 3]);
  assert.strictEqual(parseVersion('aidb'), null);
  assert.strictEqual(setupVersionProblem('aidb 0.4.0'), null);
  assert.strictEqual(setupVersionProblem('aidb 1.0.0'), null);
  assert.strictEqual(setupVersionProblem('aidb 0.10.0'), null);
  assert.strictEqual(setupVersionProblem('aidb 0.3.9'), 'aidb 0.3.9 is too old; aidb 0.4.0 or newer is needed');
  assert.match(setupVersionProblem('aidb'), /cannot read the aidb version/);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gps-aidb-setup-'));
  process.env.GPS_AIDB_BIN = stub;
  process.env.AIDB_STUB_LOG = path.join(dir, '..', `${path.basename(dir)}.log`);
  assert.deepStrictEqual(syncCommits(dir), { ok: true, output: 'Added 3 commits' });
  const init = initRepo(dir);
  assert.ok(init.ok && /imported 2 events/.test(init.output));
  assert.ok(fs.existsSync(path.join(dir, '.work', 'aidb', 'format')));
  assert.deepStrictEqual(fs.readFileSync(process.env.AIDB_STUB_LOG, 'utf-8').trim().split('\n').map((l) => JSON.parse(l).args),
    [['sync'], ['init', '--repo']]);
  process.env.AIDB_STUB_FAIL = 'sync';
  assert.deepStrictEqual(syncCommits(dir), { ok: false, reason: 'aidb stub: forced failure', output: 'aidb stub: forced failure' });
  delete process.env.AIDB_STUB_FAIL;
  process.env.AIDB_STUB_HANG = '1';
  process.env.GPS_AIDB_TIMEOUT_MS = '500';
  assert.strictEqual(syncCommits(dir).reason, 'no answer within 500 ms');
  delete process.env.AIDB_STUB_HANG;
  delete process.env.GPS_AIDB_TIMEOUT_MS;
  process.env.GPS_AIDB_BIN = path.join(dir, 'no-such-aidb');
  assert.strictEqual(initRepo(dir).reason, 'not on the PATH');
  fs.rmSync(process.env.AIDB_STUB_LOG, { force: true });
  delete process.env.GPS_AIDB_BIN;
  delete process.env.AIDB_STUB_LOG;
  fs.rmSync(dir, { recursive: true, force: true });
}

fs.rmSync(tmp, { recursive: true, force: true });
console.log('# aidb.test.js: all assertions passed');
