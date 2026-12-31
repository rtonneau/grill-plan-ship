// tests/config.test.js — config.js (/gps config [--rescan [--apply]])
// Detection itself (origin, gh auth) is covered in tests/lib/project-config.test.js.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const h = require('./helpers');

const root = h.tempProject();
const file = path.join(root, '.work', 'gps-config.json');
const stored = () => JSON.parse(fs.readFileSync(file, 'utf-8'));

h.assertFails(h.run(root, 'config.js', ['--apply']), 2, /--apply only goes with --rescan/);
h.assertFails(h.run(root, 'config.js', ['extra']), 2);
assert.ok(!fs.existsSync(file), 'usage errors create nothing');
h.assertFails(h.run(root, 'config.js', ['--enable-jev'], { TYPESAFE_API_KEY: '' }), 1, /TYPESAFE_API_KEY/);
assert.ok(!fs.existsSync(file), 'missing credentials do not create configuration');

// First run creates the file (not a git repo -> GitHub off).
let res = h.ok(root, 'config.js');
assert.match(res.out, /✅ Created .*gps-config\.json: github\.enabled = false/);
assert.match(res.out, /GitHub detected now: off \(not a git repository\)/);
assert.strictEqual(stored().github.enabled, false);

// Bare config is read-only.
const before = fs.readFileSync(file, 'utf-8');
assert.match(h.ok(root, 'config.js').out, /✅ Stored value matches detection\./);
assert.strictEqual(fs.readFileSync(file, 'utf-8'), before);

// A hand-forced true (e.g. GitHub Enterprise) differs from detection.
fs.writeFileSync(file, JSON.stringify({ version: 1, github: { enabled: true, detected_at: '2026-01-01T00:00:00.000Z' } }));
res = h.ok(root, 'config.js', ['--rescan']);
assert.match(res.out, /⚠️ {2}Stored value differs: github\.enabled true → false\. Nothing was changed\./);
assert.match(res.out, /Applying turns GitHub off/);
assert.match(res.out, /Next: confirm with the user, then run config\.js --rescan --apply\./);
assert.strictEqual(stored().github.enabled, true, '--rescan alone never changes a differing value');
const data = h.json(root, 'config.js', ['--rescan']);
assert.strictEqual(data.github.status, 'differs');
assert.deepStrictEqual(data.github.detected, { enabled: false, reason: 'not a git repository' });

res = h.ok(root, 'config.js', ['--rescan', '--apply']);
assert.match(res.out, /✅ Updated: github\.enabled true → false\./);
assert.strictEqual(stored().github.enabled, false);
assert.match(h.ok(root, 'config.js', ['--rescan']).out, /✅ Unchanged; detected_at refreshed\./);

// Changelog and release settings are shown read-only, with their defaults.
res = h.ok(root, 'config.js');
assert.match(res.out, /changelog\.enabled = true/);
assert.match(res.out, /release\.versionFiles = not saved yet/);
assert.match(res.out, /release\.githubRelease = minor\+/);
assert.match(res.out, /release\.postBump = none/);
fs.writeFileSync(file, JSON.stringify({ version: 1, github: { enabled: false, detected_at: '2026-01-01T00:00:00.000Z' },
  changelog: { enabled: false }, release: { versionFiles: ['package.json', 'x.json'], githubRelease: 'none', postBump: ['make lock'] } }));
res = h.ok(root, 'config.js');
assert.match(res.out, /changelog\.enabled = false/);
assert.match(res.out, /release\.versionFiles = package\.json, x\.json/);
assert.match(res.out, /release\.githubRelease = none/);
assert.match(res.out, /release\.postBump = make lock \(not approved/);
assert.strictEqual(h.json(root, 'config.js').release.githubRelease, 'none');

// jev.enabled shows up next to github.enabled, detected from the env var.
delete process.env.TYPESAFE_API_KEY;
res = h.ok(root, 'config.js', [], {});
assert.match(res.out, /jev\.enabled = false/);
assert.match(res.out, /Jev detected now: off \(TYPESAFE_API_KEY is not set\)/);

res = h.ok(root, 'config.js', ['--enable-jev'], { TYPESAFE_API_KEY: 'k' });
assert.strictEqual(stored().jev.enabled, true);
assert.strictEqual(stored().jev.consent, true);

const data2 = h.json(root, 'config.js', [], { TYPESAFE_API_KEY: 'k' });
assert.deepStrictEqual(data2.jev.detected, { enabled: true, reason: 'TYPESAFE_API_KEY is set' });

// A corrupt file is an error, not silently replaced.
assert.strictEqual(h.json(root, 'config.js').delegation, null);
assert.match(h.ok(root, 'config.js').out, /delegation.codex.models = none \(the parent picks from its spawn tool\)/);
const delegation = { codex: {
  models: { medium: { model: 'test-model', efforts: ['low', 'high'] } },
  inheritEfforts: ['medium'],
} };
fs.writeFileSync(file, JSON.stringify({ ...stored(), delegation }));
const mappedBefore = fs.readFileSync(file, 'utf8');
assert.deepStrictEqual(h.json(root, 'config.js').delegation, delegation);
res = h.ok(root, 'config.js');
assert.match(res.out, /delegation.codex.models = medium: test-model/);
assert.match(res.out, /inheritEfforts is no longer read/);
assert.strictEqual(fs.readFileSync(file, 'utf8'), mappedBefore);
for (const args of [['--rescan'], ['--rescan', '--apply']]) {
  assert.deepStrictEqual(h.json(root, 'config.js', args).delegation, delegation);
  assert.deepStrictEqual(stored().delegation, delegation, 'rescan preserves delegation');
}

// scratch settings are shown read-only, with their defaults, and in --json.
fs.writeFileSync(file, JSON.stringify({ version: 1, github: { enabled: false, detected_at: '2026-01-01T00:00:00.000Z' } }));
res = h.ok(root, 'config.js');
assert.match(res.out, /scratch.cleanupOnFinish = build-artifacts/);
assert.match(res.out, /scratch.extraDirs = none/);
assert.deepStrictEqual(h.json(root, 'config.js').scratch, { cleanupOnFinish: 'build-artifacts', extraDirs: [] });
fs.writeFileSync(file, JSON.stringify({ version: 1, github: { enabled: false, detected_at: '2026-01-01T00:00:00.000Z' },
  scratch: { cleanupOnFinish: 'all', extraDirs: ['out', 'cache'] } }));
res = h.ok(root, 'config.js');
assert.match(res.out, /scratch.cleanupOnFinish = all/);
assert.match(res.out, /scratch.extraDirs = out, cache/);
assert.deepStrictEqual(h.json(root, 'config.js').scratch, { cleanupOnFinish: 'all', extraDirs: ['out', 'cache'] });
fs.writeFileSync(file, JSON.stringify({ version: 1, github: { enabled: false, detected_at: '2026-01-01T00:00:00.000Z' }, scratch: { cleanupOnFinish: 'bogus' } }));
h.assertFails(h.run(root, 'config.js'), 1, /scratch.cleanupOnFinish/);

// ship.autoFinish is shown read-only: default true, explicit false, invalid refused.
fs.writeFileSync(file, JSON.stringify({ version: 1, github: { enabled: false, detected_at: '2026-01-01T00:00:00.000Z' } }));
res = h.ok(root, 'config.js');
assert.match(res.out, /ship.autoFinish = true/);
assert.deepStrictEqual(h.json(root, 'config.js').ship, { autoFinish: true });
fs.writeFileSync(file, JSON.stringify({ version: 1, github: { enabled: false, detected_at: '2026-01-01T00:00:00.000Z' }, ship: { autoFinish: false } }));
res = h.ok(root, 'config.js');
assert.match(res.out, /ship.autoFinish = false/);
assert.deepStrictEqual(h.json(root, 'config.js').ship, { autoFinish: false });
fs.writeFileSync(file, JSON.stringify({ version: 1, github: { enabled: false, detected_at: '2026-01-01T00:00:00.000Z' }, ship: { autoFinish: 'no' } }));
h.assertFails(h.run(root, 'config.js'), 1, /"ship.autoFinish" must be true or false/);

// ship.maxBudgetUsd: no default, shown when set, invalid refused.
const github = { enabled: false, detected_at: '2026-01-01T00:00:00.000Z' };
fs.writeFileSync(file, JSON.stringify({ version: 1, github }));
assert.match(h.ok(root, 'config.js').out, /ship\.maxBudgetUsd = none/);
fs.writeFileSync(file, JSON.stringify({ version: 1, github, ship: { maxBudgetUsd: 2.5 } }));
assert.match(h.ok(root, 'config.js').out, /ship\.maxBudgetUsd = 2\.5/);
assert.deepStrictEqual(h.json(root, 'config.js').ship, { autoFinish: true, maxBudgetUsd: 2.5 });
for (const bad of [0, -1, '2', null]) {
  fs.writeFileSync(file, JSON.stringify({ version: 1, github, ship: { maxBudgetUsd: bad } }));
  h.assertFails(h.run(root, 'config.js'), 1, /"ship\.maxBudgetUsd" must be a positive number/);
}

// review.*: effective values shown with defaults, in --json, invalid refused.
fs.writeFileSync(file, JSON.stringify({ version: 1, github }));
res = h.ok(root, 'config.js');
assert.match(res.out, /review\.ticket = risk/);
assert.match(res.out, /review\.plan = auto/);
assert.match(res.out, /review\.branch = typed/);
assert.deepStrictEqual(h.json(root, 'config.js').review, { ticket: 'risk', plan: 'auto', branch: 'typed' });
fs.writeFileSync(file, JSON.stringify({ version: 1, github, review: { ticket: 'strict', plan: 'off', branch: 'always' } }));
res = h.ok(root, 'config.js');
assert.match(res.out, /review\.ticket = strict/);
assert.match(res.out, /review\.plan = off/);
assert.match(res.out, /review\.branch = always/);
assert.deepStrictEqual(h.json(root, 'config.js').review, { ticket: 'strict', plan: 'off', branch: 'always' });
fs.writeFileSync(file, JSON.stringify({ version: 1, github, review: { ticket: 'maybe' } }));
h.assertFails(h.run(root, 'config.js'), 1, /"review\.ticket" must be one of risk, strict, off/);
fs.writeFileSync(file, JSON.stringify({ version: 1, github, review: 'strict' }));
h.assertFails(h.run(root, 'config.js'), 1, /"review" must be an object/);

fs.writeFileSync(file, '{"github": {}}');
h.assertFails(h.run(root, 'config.js'), 1, /"github\.enabled" must be true or false/);

// aidb: enabling needs an answering aidb; the link off starts no aidb process.
const aidbRoot = h.tempProject();
const aidbFile = path.join(aidbRoot, '.work', 'gps-config.json');
const aidbLog = path.join(aidbRoot, 'aidb.log');
const stubEnv = { GPS_AIDB_BIN: path.join(__dirname, 'fixtures', 'aidb-stub.js'), AIDB_STUB_LOG: aidbLog };
const noAidb = { GPS_AIDB_BIN: path.join(aidbRoot, 'no-such-aidb') };

h.assertFails(h.run(aidbRoot, 'config.js', ['--enable-aidb', '--step', 'link'], noAidb), 1, /aidb not found[\s\S]*Install aidb/);
assert.ok(!fs.existsSync(aidbFile), 'a failed enable creates nothing');

res = h.ok(aidbRoot, 'config.js', [], stubEnv);
assert.match(res.out, /aidb\.enabled = false \(enable with \/gps config --enable-aidb\)/);
assert.deepStrictEqual(h.json(aidbRoot, 'config.js', [], stubEnv).aidb, { enabled: false });
assert.ok(!fs.existsSync(aidbLog), 'link off: no aidb process');

const offText = fs.readFileSync(aidbFile, 'utf-8');
h.assertFails(h.run(aidbRoot, 'config.js', ['--enable-aidb', '--step', 'link'], noAidb), 1, /aidb not found/);
assert.strictEqual(fs.readFileSync(aidbFile, 'utf-8'), offText, 'a failed enable changes nothing');

const offConfig = { ...JSON.parse(offText), aidb: { enabled: false, other: 1 }, ship: { autoFinish: false } };
fs.writeFileSync(aidbFile, JSON.stringify(offConfig));
res = h.ok(aidbRoot, 'config.js', ['--enable-aidb', '--step', 'link'], stubEnv);
assert.match(res.out, /aidb\.enabled = true \(aidb found: aidb 0\.5\.0-stub\)/);
assert.deepStrictEqual(JSON.parse(fs.readFileSync(aidbFile, 'utf-8')), { ...offConfig, aidb: { enabled: true, other: 1 } });
assert.deepStrictEqual(h.json(aidbRoot, 'config.js', [], stubEnv).aidb,
  { enabled: true, detected: { found: true, version: 'aidb 0.5.0-stub' } });

res = h.ok(aidbRoot, 'config.js', [], noAidb);
assert.match(res.out, /aidb\.enabled = true \(aidb not found: not on the PATH\)/);

// --enable-aidb sends the living specs in spec mode, also with the link already
// on; bare config.js sends nothing and a failed send still turns the link on.
assert.ok(!fs.readFileSync(aidbLog, 'utf-8').includes('record-specs'), 'no spec mode: nothing sent');
assert.strictEqual(h.json(aidbRoot, 'config.js', ['--enable-aidb', '--step', 'link'], stubEnv).aidb.specsSent, false);
fs.mkdirSync(path.join(aidbRoot, '.work', 'specs'));
const sends = () => fs.readFileSync(aidbLog, 'utf-8').split('\n').filter((l) => l.includes('record-specs')).length;
h.ok(aidbRoot, 'config.js', [], stubEnv);
assert.strictEqual(sends(), 0, 'no --enable-aidb: nothing sent');
res = h.ok(aidbRoot, 'config.js', ['--enable-aidb', '--step', 'link'], stubEnv);
assert.match(res.out, /Living specs sent to AIDB/);
assert.doesNotMatch(res.out, /event files/);
assert.strictEqual(sends(), 1);
assert.strictEqual(h.json(aidbRoot, 'config.js', ['--enable-aidb', '--step', 'link'], stubEnv).aidb.specsSent, true);

fs.writeFileSync(aidbFile, offText);
res = h.ok(aidbRoot, 'config.js', ['--enable-aidb', '--step', 'link'], { ...stubEnv, AIDB_STUB_NO_SPECS: '1' });
assert.match(res.err, /Specs not stored in AIDB: storing specs needs aidb 0\.5\.0 or newer/);
assert.doesNotMatch(res.out, /Living specs sent/);
assert.strictEqual(JSON.parse(fs.readFileSync(aidbFile, 'utf-8')).aidb.enabled, true);

// The event files the send wrote are named in the text.
const eventsRoot = h.gitProject('gps-config-aidb-events-');
fs.mkdirSync(path.join(eventsRoot, '.work', 'specs'), { recursive: true });
res = h.ok(eventsRoot, 'config.js', ['--enable-aidb', '--step', 'link'], { ...stubEnv, AIDB_STUB_EVENTS: '1' });
assert.match(res.out, /event files under \.work\/aidb\/events/);

// The setup steps: --enable-aidb alone shows them and writes nothing.
const setupRoot = h.gitProject('gps-config-aidb-setup-');
const setupFile = path.join(setupRoot, '.work', 'gps-config.json');
const setupLog = path.join(setupRoot, '..', `${path.basename(setupRoot)}-aidb.log`);
const setupEnv = { ...stubEnv, AIDB_STUB_LOG: setupLog };
const setupCalls = () => (fs.existsSync(setupLog) ? fs.readFileSync(setupLog, 'utf-8').trim().split('\n').map((l) => JSON.parse(l).args) : []);
const configBefore = fs.existsSync(setupFile) ? fs.readFileSync(setupFile, 'utf-8') : null;
res = h.ok(setupRoot, 'config.js', ['--enable-aidb'], setupEnv);
assert.match(res.out, /- link: pending\n- init: pending\n- sync: pending\n- commit: pending/);
assert.match(res.out, /Next: ask the user, then \/gps config --enable-aidb --step link/);
assert.strictEqual(fs.existsSync(setupFile) ? fs.readFileSync(setupFile, 'utf-8') : null, configBefore, 'the overview writes nothing');
assert.deepStrictEqual(setupCalls(), [], 'the overview runs no aidb');
assert.deepStrictEqual(h.json(setupRoot, 'config.js', ['--enable-aidb'], setupEnv).aidb.setup.next, 'link');

h.assertFails(h.run(setupRoot, 'config.js', ['--step', 'link'], setupEnv), 2, /--step only goes with --enable-aidb/);
h.assertFails(h.run(setupRoot, 'config.js', ['--enable-aidb', '--step', 'import'], setupEnv), 2, /--step must be one of link, init, sync, commit/);
h.assertFails(h.run(setupRoot, 'config.js', ['--enable-aidb', '--rescan'], setupEnv), 2, /--enable-aidb goes alone/);

// Too old an aidb: link and init refuse and change nothing.
const oldEnv = { ...setupEnv, AIDB_STUB_VERSION: '0.3.9' };
h.assertFails(h.run(setupRoot, 'config.js', ['--enable-aidb', '--step', 'link'], oldEnv), 1, /aidb 0\.3\.9 is too old; aidb 0\.4\.0 or newer is needed/);
h.assertFails(h.run(setupRoot, 'config.js', ['--enable-aidb', '--step', 'init'], oldEnv), 1, /too old/);
assert.ok(!setupCalls().some((args) => args[0] === 'init'), 'too old: no init');

res = h.ok(setupRoot, 'config.js', ['--enable-aidb', '--step', 'link'], setupEnv);
assert.match(res.out, /Next: ask the user, then \/gps config --enable-aidb --step init/);

// init: the files that already had changes are remembered, then `aidb init --repo` runs.
fs.writeFileSync(path.join(setupRoot, '.gitignore'), 'user-change\n');
res = h.ok(setupRoot, 'config.js', ['--enable-aidb', '--step', 'init'], setupEnv);
assert.match(res.out, /✅ aidb init --repo done\.\nConnected the project; imported 2 events/);
assert.match(res.out, /Next: ask the user, then \/gps config --enable-aidb --step sync/);
assert.deepStrictEqual(setupCalls().filter((args) => args[0] === 'init'), [['init', '--repo']]);
const snapshotFile = path.join(setupRoot, '.scratch', 'aidb-setup.json');
assert.deepStrictEqual(JSON.parse(fs.readFileSync(snapshotFile, 'utf-8')), { dirtyBefore: ['.gitignore'], synced: false });
// A second init keeps the first list: .mcp.json is aidb's, not the user's.
h.ok(setupRoot, 'config.js', ['--enable-aidb', '--step', 'init'], setupEnv);
assert.deepStrictEqual(JSON.parse(fs.readFileSync(snapshotFile, 'utf-8')).dirtyBefore, ['.gitignore']);

// sync runs `aidb sync`; a failure names the step to retry.
h.assertFails(h.run(setupRoot, 'config.js', ['--enable-aidb', '--step', 'sync'], { ...setupEnv, AIDB_STUB_FAIL: 'sync' }), 1,
  /aidb sync failed: aidb stub: forced failure[\s\S]*--step sync again/);
res = h.ok(setupRoot, 'config.js', ['--enable-aidb', '--step', 'sync'], setupEnv);
assert.match(res.out, /✅ aidb sync done\.\nAdded 3 commits/);
assert.match(res.out, /Next: ask the user, then \/gps config --enable-aidb --step commit/);
res = h.ok(setupRoot, 'config.js', ['--enable-aidb'], setupEnv);
assert.match(res.out, /- link: done\n- init: done\n- sync: done\n- commit: pending/);

// commit: the overview shows what it would take; the commit takes only that.
res = h.ok(setupRoot, 'config.js', ['--enable-aidb'], setupEnv);
assert.match(res.out, /The commit step would commit as "chore\(gps\): set up AIDB": \.mcp\.json, \.work\/aidb\/events\/stubinit\.jsonl, \.work\/aidb\/format, \.work\/gps-config\.json/);
assert.match(res.out, /2 new event\(s\)/);
assert.match(res.out, /Left for the user \(they had changes before init\): \.gitignore/);
fs.writeFileSync(path.join(setupRoot, 'app.js'), 'console.log(2);\n');
h.git(setupRoot, 'add', 'app.js');
res = h.ok(setupRoot, 'config.js', ['--enable-aidb', '--step', 'commit'], setupEnv);
assert.match(res.out, /✅ Committed the AIDB setup \([0-9a-f]{7}\): \.mcp\.json, \.work\/aidb\/events\/stubinit\.jsonl, \.work\/aidb\/format, \.work\/gps-config\.json/);
assert.match(res.out, /Left for you to commit \(they had changes before init\): \.gitignore/);
assert.match(res.out, /✅ AIDB is set up\./);
assert.strictEqual(h.git(setupRoot, 'log', '-1', '--format=%s').trim(), 'chore(gps): set up AIDB');
assert.deepStrictEqual(h.git(setupRoot, 'show', '--name-only', '--format=', 'HEAD').trim().split('\n').sort(),
  ['.mcp.json', '.work/aidb/events/stubinit.jsonl', '.work/aidb/format', '.work/gps-config.json']);
assert.match(h.git(setupRoot, 'diff', '--cached', '--name-only'), /app\.js/, 'the user\'s staged file stays staged, uncommitted');
assert.ok(!fs.existsSync(snapshotFile), 'the snapshot goes after the commit');
res = h.ok(setupRoot, 'config.js', ['--enable-aidb'], setupEnv);
assert.match(res.out, /- link: done\n- init: done\n- sync: done \(run again any time to add new commits\)\n- commit: done/);
h.assertFails(h.run(setupRoot, 'config.js', ['--enable-aidb', '--step', 'commit'], setupEnv), 1, /init step has not run here[\s\S]*--step init first/);

// Run again after the setup (an aidb upgrade): nothing new, nothing to commit.
h.ok(setupRoot, 'config.js', ['--enable-aidb', '--step', 'init'], setupEnv);
res = h.ok(setupRoot, 'config.js', ['--enable-aidb', '--step', 'commit'], setupEnv);
assert.match(res.out, /✅ Nothing of the AIDB setup left to commit\./);

// init refuses outside a git repository, before any aidb call or file.
const plainRoot = h.tempProject();
h.assertFails(h.run(plainRoot, 'config.js', ['--enable-aidb', '--step', 'init'], stubEnv), 1, /Not a git repository/);
assert.ok(!fs.existsSync(path.join(plainRoot, '.scratch', 'aidb-setup.json')));

h.done('config.test.js');
