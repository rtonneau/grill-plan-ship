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
assert.deepStrictEqual(detectAidb(), { found: true, version: 'aidb 0.0.0-stub' });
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

fs.rmSync(tmp, { recursive: true, force: true });
console.log('# aidb.test.js: all assertions passed');
