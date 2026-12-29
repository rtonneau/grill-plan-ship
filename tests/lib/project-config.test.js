// tests/lib/project-config.test.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { GpsError } = require('../../skills/gps/scripts/lib/guard');
const {
  CONFIG_FILENAME, ensureProjectConfig, githubEnabled, rescanProjectConfig, changelogSettings, releaseSettings, saveVersionFiles,
  postBumpApproved, approvePostBump, jevEnabled, rescanJevConfig, enableJev, scratchSettings, shipSettings, reviewSettings, REVIEW_VALUES, REVIEW_DEFAULTS, SCRATCH_POLICIES,
} = require('../../skills/gps/scripts/lib/project-config');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gps-projcfg-'));
const marker = path.join(tmp, 'gh-called');
const ghStub = path.join(tmp, 'gh-stub.js');
// The stub records that it ran; GH_STUB_AUTH_FAIL makes `gh auth status` fail.
fs.writeFileSync(ghStub, `
require('fs').appendFileSync(${JSON.stringify(marker)}, 'x');
process.exit(process.env.GH_STUB_AUTH_FAIL ? 1 : 0);
`);
process.env.GPS_GH_BIN = ghStub;

function makeProject(name, origin) {
  const dir = path.join(tmp, name);
  fs.mkdirSync(dir);
  if (origin !== undefined) {
    execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: dir, stdio: 'ignore' });
    if (origin) execFileSync('git', ['remote', 'add', 'origin', origin], { cwd: dir, stdio: 'ignore' });
  }
  return dir;
}
const configFile = (dir) => path.join(dir, '.work', CONFIG_FILENAME);
const readFile = (dir) => JSON.parse(fs.readFileSync(configFile(dir), 'utf-8'));

// Not a git repo: off, file created, gh never asked.
const plain = makeProject('plain');
assert.strictEqual(githubEnabled(plain), false);
let config = readFile(plain);
assert.strictEqual(config.version, 1);
assert.strictEqual(config.github.enabled, false);
assert.ok(!Number.isNaN(Date.parse(config.github.detected_at)));
assert.ok(!fs.existsSync(marker), 'gh must not run outside a GitHub repo');

// Repo with a non-GitHub origin: off.
assert.strictEqual(githubEnabled(makeProject('gitlab', 'https://gitlab.com/acme/app.git')), false);
assert.ok(!fs.existsSync(marker));

// GitHub origin + gh authenticated: on.
const hosted = makeProject('hosted', 'https://github.com/acme/app.git');
assert.strictEqual(githubEnabled(hosted), true);
assert.ok(fs.existsSync(marker), 'gh auth status was checked');

// GitHub origin but gh not authenticated: off.
process.env.GH_STUB_AUTH_FAIL = '1';
assert.strictEqual(githubEnabled(makeProject('noauth', 'https://github.com/acme/app.git')), false);
delete process.env.GH_STUB_AUTH_FAIL;

// Detected once: a hand-edited flag is respected and never re-detected.
config = readFile(hosted);
config.github.enabled = false;
fs.writeFileSync(configFile(hosted), JSON.stringify(config));
assert.strictEqual(githubEnabled(hosted), false);
assert.strictEqual(readFile(hosted).github.detected_at, config.github.detected_at);
fs.writeFileSync(configFile(plain), JSON.stringify({ version: 1, github: { enabled: true } }));
assert.strictEqual(githubEnabled(plain), true);

// Invalid files are refused with a hint, never overwritten.
fs.writeFileSync(configFile(plain), '{ not json');
assert.throws(() => ensureProjectConfig(plain), (err) => err instanceof GpsError && /not valid JSON/.test(err.message));
fs.writeFileSync(configFile(plain), JSON.stringify({ version: 1, github: { enabled: 'yes' } }));
assert.throws(() => ensureProjectConfig(plain), (err) => err instanceof GpsError && /github\.enabled/.test(err.message) && Boolean(err.hint));
assert.strictEqual(fs.readFileSync(configFile(plain), 'utf-8'), JSON.stringify({ version: 1, github: { enabled: 'yes' } }));

// Rescan: a project detected off, then pushed to GitHub.
const later = makeProject('later');
assert.strictEqual(githubEnabled(later), false);
const before = readFile(later);
execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: later, stdio: 'ignore' });
let result = rescanProjectConfig(later, { check: true });
assert.deepStrictEqual([result.status, result.detected.reason], ['unchanged', 'no "origin" remote']);
execFileSync('git', ['remote', 'add', 'origin', 'git@github.com:acme/app.git'], { cwd: later, stdio: 'ignore' });

// check and plain rescan report the change but write nothing.
result = rescanProjectConfig(later, { check: true });
assert.deepStrictEqual([result.status, result.stored, result.detected.enabled], ['differs', false, true]);
result = rescanProjectConfig(later);
assert.strictEqual(result.status, 'differs');
assert.deepStrictEqual(readFile(later), before);

// apply writes the new value, keeping unknown fields.
fs.writeFileSync(configFile(later), JSON.stringify({ ...before, extra: 1 }));
result = rescanProjectConfig(later, { apply: true });
assert.strictEqual(result.status, 'updated');
assert.strictEqual(readFile(later).github.enabled, true);
assert.strictEqual(readFile(later).extra, 1);
assert.strictEqual(githubEnabled(later), true);

// Same value: rescan refreshes detected_at, check leaves the file alone.
const stamped = { ...readFile(later), github: { enabled: true, detected_at: '2020-01-01T00:00:00.000Z' } };
fs.writeFileSync(configFile(later), JSON.stringify(stamped));
assert.strictEqual(rescanProjectConfig(later, { check: true }).status, 'unchanged');
assert.strictEqual(readFile(later).github.detected_at, '2020-01-01T00:00:00.000Z');
result = rescanProjectConfig(later);
assert.deepStrictEqual([result.status, result.storedAt], ['unchanged', '2020-01-01T00:00:00.000Z']);
assert.notStrictEqual(readFile(later).github.detected_at, '2020-01-01T00:00:00.000Z');

// A hand-forced flag is not overwritten without apply.
process.env.GH_STUB_AUTH_FAIL = '1';
result = rescanProjectConfig(later);
assert.strictEqual(result.status, 'differs');
assert.match(result.detected.reason, /gh is not authenticated/);
assert.strictEqual(readFile(later).github.enabled, true);
delete process.env.GH_STUB_AUTH_FAIL;

// Other reasons; a missing file is created.
assert.match(rescanProjectConfig(makeProject('gitlab2', 'https://gitlab.com/a/b.git')).detected.reason, /not on github\.com/);
const fresh = makeProject('fresh');
result = rescanProjectConfig(fresh, { check: true });
assert.deepStrictEqual([result.status, result.stored, result.detected.reason], ['created', null, 'not a git repository']);
assert.strictEqual(readFile(fresh).github.enabled, false);

// An invalid file is refused, never overwritten by a rescan.
fs.writeFileSync(configFile(fresh), '{ not json');
assert.throws(() => rescanProjectConfig(fresh, { apply: true }), GpsError);
assert.strictEqual(fs.readFileSync(configFile(fresh), 'utf-8'), '{ not json');

// changelog / release settings: defaults on read, never written by a read.
const cfgDir = makeProject('settings');
assert.deepStrictEqual(changelogSettings(cfgDir), { enabled: true, path: 'CHANGELOG.md' });
assert.deepStrictEqual(releaseSettings(cfgDir), { versionFiles: null, versionFilesSource: 'detected', githubRelease: 'minor+', postBump: [], postBumpApproved: [] });
assert.ok(!fs.existsSync(configFile(cfgDir)));
ensureProjectConfig(cfgDir);
const cfgBefore = fs.readFileSync(configFile(cfgDir), 'utf-8');
assert.deepStrictEqual(releaseSettings(cfgDir), { versionFiles: null, versionFilesSource: 'detected', githubRelease: 'minor+', postBump: [], postBumpApproved: [] });
assert.strictEqual(fs.readFileSync(configFile(cfgDir), 'utf-8'), cfgBefore);
saveVersionFiles(cfgDir, ['package.json']);
assert.deepStrictEqual(releaseSettings(cfgDir).versionFiles, ['package.json']);
assert.strictEqual(readFile(cfgDir).release.versionFilesSource, 'detected', 'a save records the source');
saveVersionFiles(cfgDir, ['package.json'], 'manual');
assert.strictEqual(releaseSettings(cfgDir).versionFilesSource, 'manual');
assert.strictEqual(readFile(cfgDir).github.enabled, false);
fs.writeFileSync(configFile(cfgDir), JSON.stringify({ github: { enabled: false }, changelog: { enabled: false, path: 'docs/CL.md' }, release: { githubRelease: 'all' } }));
assert.deepStrictEqual(changelogSettings(cfgDir), { enabled: false, path: 'docs/CL.md' });
assert.deepStrictEqual(releaseSettings(cfgDir), { versionFiles: null, versionFilesSource: 'detected', githubRelease: 'all', postBump: [], postBumpApproved: [] });
// release.postBump: the exact-list approval compares commands and their order.
fs.writeFileSync(configFile(cfgDir), JSON.stringify({ github: { enabled: false }, release: { postBump: ['a', 'b'] } }));
assert.deepStrictEqual(releaseSettings(cfgDir).postBump, ['a', 'b']);
assert.strictEqual(postBumpApproved(releaseSettings(cfgDir)), false);
approvePostBump(cfgDir, ['a', 'b']);
assert.deepStrictEqual(readFile(cfgDir).release, { postBump: ['a', 'b'], postBumpApproved: ['a', 'b'] });
assert.strictEqual(postBumpApproved(releaseSettings(cfgDir)), true);
for (const list of [['b', 'a'], ['a'], ['a', 'b', 'c']]) {
  fs.writeFileSync(configFile(cfgDir), JSON.stringify({ github: { enabled: false }, release: { postBump: list, postBumpApproved: ['a', 'b'] } }));
  assert.strictEqual(postBumpApproved(releaseSettings(cfgDir)), false, list.join());
}
fs.writeFileSync(configFile(cfgDir), JSON.stringify({ github: { enabled: false } }));
assert.strictEqual(postBumpApproved(releaseSettings(cfgDir)), true, 'no commands: nothing to approve');
const invalidCases = [
  [{ release: { versionFilesSource: 'auto' } }, /versionFilesSource/], [{ release: { versionFilesSource: true } }, /versionFilesSource/],
  [{ changelog: { enabled: 'yes' } }, /changelog.enabled/], [{ changelog: { path: 3 } }, /changelog.path/],
  [{ release: { githubRelease: 'sometimes' } }, /githubRelease/],
  [{ release: { postBump: 'make' } }, /release.postBump.*list of command strings/], [{ release: { postBump: [3] } }, /release.postBump/],
  [{ release: { postBump: [' '] } }, /release.postBump/], [{ release: { postBumpApproved: 'make' } }, /release.postBumpApproved/],
  [{ release: { postBumpApproved: [null] } }, /release.postBumpApproved/],
  // Not an object: a GpsError, never a TypeError.
  [{ changelog: null }, /"changelog" must be an object/], [{ changelog: 'yes' }, /"changelog" must be an object/],
  [{ release: null }, /"release" must be an object/], [{ release: [] }, /"release" must be an object/],
  [{ release: { versionFiles: 'package.json' } }, /release.versionFiles/], [{ release: { versionFiles: [3] } }, /release.versionFiles/],
  // Paths stay inside the project.
  [{ changelog: { path: '../CHANGELOG.md' } }, /changelog.path.*inside the project/],
  [{ changelog: { path: 'docs/../../x.md' } }, /changelog.path.*inside the project/],
  [{ changelog: { path: '..\\CHANGELOG.md' } }, /changelog.path.*inside the project/],
  [{ release: { versionFiles: ['sub\\..\\..\\package.json'] } }, /release.versionFiles.*inside the project/],
  [{ changelog: { path: path.resolve(tmp, 'abs.md') } }, /changelog.path.*inside the project/],
  [{ changelog: { path: '/etc/x.md' } }, /changelog.path.*inside the project/],
  [{ release: { versionFiles: ['package.json', '../other/package.json'] } }, /release.versionFiles.*inside the project/],
  [{ release: { versionFiles: [path.resolve(tmp, 'package.json')] } }, /release.versionFiles.*inside the project/],
];
for (const [bad, re] of invalidCases) {
  fs.writeFileSync(configFile(cfgDir), JSON.stringify({ github: { enabled: false }, ...bad }));
  assert.throws(() => changelogSettings(cfgDir), (e) => e instanceof GpsError && re.test(e.message), JSON.stringify(bad));
}
fs.writeFileSync(configFile(cfgDir), JSON.stringify({ github: { enabled: false }, changelog: { path: 'docs/./CL.md' }, release: { versionFiles: ['sub/package.json'] } }));
// Paths come back normalized, with "/" separators (git pathspecs and the
// release commit's file list compare them as text).
assert.strictEqual(changelogSettings(cfgDir).path, 'docs/CL.md');
assert.deepStrictEqual(releaseSettings(cfgDir).versionFiles, ['sub/package.json']);
fs.writeFileSync(configFile(cfgDir), JSON.stringify({ github: { enabled: false }, changelog: { path: './CHANGELOG.md' }, release: { versionFiles: ['.\\sub\\package.json', 'a//b/../c.json'] } }));
assert.strictEqual(changelogSettings(cfgDir).path, 'CHANGELOG.md');
assert.deepStrictEqual(releaseSettings(cfgDir).versionFiles, ['sub/package.json', 'a/c.json']);
fs.writeFileSync(configFile(cfgDir), JSON.stringify({ github: { enabled: false }, changelog: { path: 'docs\\CHANGELOG.md' } }));
assert.strictEqual(changelogSettings(cfgDir).path, 'docs/CHANGELOG.md');

// scratch: defaults on read, never written; SCRATCH_POLICIES is exported.
const scratchDir = makeProject('scratch');
assert.deepStrictEqual(SCRATCH_POLICIES, ['none', 'build-artifacts', 'all']);
assert.deepStrictEqual(scratchSettings(scratchDir), { cleanupOnFinish: 'build-artifacts', extraDirs: [] });
assert.ok(!fs.existsSync(configFile(scratchDir)), 'a read never creates the file');
ensureProjectConfig(scratchDir);
const scratchBefore = fs.readFileSync(configFile(scratchDir), 'utf-8');
assert.deepStrictEqual(scratchSettings(scratchDir), { cleanupOnFinish: 'build-artifacts', extraDirs: [] });
assert.strictEqual(fs.readFileSync(configFile(scratchDir), 'utf-8'), scratchBefore);
fs.writeFileSync(configFile(scratchDir), JSON.stringify({ github: { enabled: false }, scratch: { cleanupOnFinish: 'all', extraDirs: ['out', 'my.build'] } }));
assert.deepStrictEqual(scratchSettings(scratchDir), { cleanupOnFinish: 'all', extraDirs: ['out', 'my.build'] });
fs.writeFileSync(configFile(scratchDir), JSON.stringify({ github: { enabled: false }, scratch: { cleanupOnFinish: 'none' } }));
assert.deepStrictEqual(scratchSettings(scratchDir), { cleanupOnFinish: 'none', extraDirs: [] });
const scratchInvalid = [
  [{ scratch: null }, /"scratch" must be an object/], [{ scratch: [] }, /"scratch" must be an object/],
  [{ scratch: { cleanupOnFinish: 'some' } }, /scratch.cleanupOnFinish.*none, build-artifacts, all/],
  [{ scratch: { cleanupOnFinish: null } }, /scratch.cleanupOnFinish/],
  [{ scratch: { extraDirs: 'out' } }, /scratch.extraDirs/], [{ scratch: { extraDirs: null } }, /scratch.extraDirs/],
  [{ scratch: { extraDirs: [3] } }, /scratch.extraDirs/], [{ scratch: { extraDirs: [''] } }, /scratch.extraDirs/],
  [{ scratch: { extraDirs: ['.'] } }, /scratch.extraDirs/], [{ scratch: { extraDirs: ['..'] } }, /scratch.extraDirs/],
  [{ scratch: { extraDirs: ['a/b'] } }, /scratch.extraDirs/], [{ scratch: { extraDirs: ['a\\b'] } }, /scratch.extraDirs/],
  [{ scratch: { extraDirs: ['../x'] } }, /scratch.extraDirs/],
];
for (const [bad, re] of scratchInvalid) {
  fs.writeFileSync(configFile(scratchDir), JSON.stringify({ github: { enabled: false }, ...bad }));
  assert.throws(() => scratchSettings(scratchDir), (e) => e instanceof GpsError && re.test(e.message), JSON.stringify(bad));
}

// ship: autoFinish defaults to true on read (never written), validated.
const shipDir = makeProject('ship');
assert.deepStrictEqual(shipSettings(shipDir), { autoFinish: true });
assert.ok(!fs.existsSync(configFile(shipDir)), 'a read never creates the file');
ensureProjectConfig(shipDir);
const shipBefore = fs.readFileSync(configFile(shipDir), 'utf-8');
assert.deepStrictEqual(shipSettings(shipDir), { autoFinish: true });
assert.strictEqual(fs.readFileSync(configFile(shipDir), 'utf-8'), shipBefore);
fs.writeFileSync(configFile(shipDir), JSON.stringify({ github: { enabled: false }, ship: {} }));
assert.deepStrictEqual(shipSettings(shipDir), { autoFinish: true });
fs.writeFileSync(configFile(shipDir), JSON.stringify({ github: { enabled: false }, ship: { autoFinish: false } }));
assert.deepStrictEqual(shipSettings(shipDir), { autoFinish: false });
fs.writeFileSync(configFile(shipDir), JSON.stringify({ github: { enabled: false }, ship: { autoFinish: true } }));
assert.deepStrictEqual(shipSettings(shipDir), { autoFinish: true });
for (const [bad, re] of [
  [{ ship: { autoFinish: 'yes' } }, /"ship.autoFinish" must be true or false/], [{ ship: { autoFinish: null } }, /"ship.autoFinish"/],
  [{ ship: { autoFinish: 1 } }, /"ship.autoFinish"/], [{ ship: { maxBudgetUsd: 'free' } }, /"ship\.maxBudgetUsd"/], [{ ship: null }, /"ship" must be an object/],
  [{ ship: [] }, /"ship" must be an object/], [{ ship: true }, /"ship" must be an object/],
]) {
  fs.writeFileSync(configFile(shipDir), JSON.stringify({ github: { enabled: false }, ...bad }));
  assert.throws(() => shipSettings(shipDir), (e) => e instanceof GpsError && re.test(e.message), JSON.stringify(bad));
}

// review: defaults on read (never written), each valid value, invalid refused.
const reviewDir = makeProject('review');
const reviewDefaults = { ticket: 'risk', plan: 'auto', branch: 'typed' };
assert.deepStrictEqual(reviewSettings(reviewDir), reviewDefaults);
assert.deepStrictEqual(REVIEW_DEFAULTS, reviewDefaults);
assert.ok(!fs.existsSync(configFile(reviewDir)), 'a read never creates the file');
ensureProjectConfig(reviewDir);
const reviewBefore = fs.readFileSync(configFile(reviewDir), 'utf-8');
assert.deepStrictEqual(reviewSettings(reviewDir), reviewDefaults);
assert.strictEqual(fs.readFileSync(configFile(reviewDir), 'utf-8'), reviewBefore);
fs.writeFileSync(configFile(reviewDir), JSON.stringify({ github: { enabled: false }, review: {} }));
assert.deepStrictEqual(reviewSettings(reviewDir), reviewDefaults);
for (const [key, values] of Object.entries(REVIEW_VALUES)) {
  for (const value of values) {
    fs.writeFileSync(configFile(reviewDir), JSON.stringify({ github: { enabled: false }, review: { [key]: value } }));
    assert.deepStrictEqual(reviewSettings(reviewDir), { ...reviewDefaults, [key]: value });
  }
  fs.writeFileSync(configFile(reviewDir), JSON.stringify({ github: { enabled: false }, review: { [key]: 'bogus' } }));
  assert.throws(() => reviewSettings(reviewDir), (e) => e instanceof GpsError && e.message.includes(`"review.${key}" must be one of ${values.join(', ')}`));
  fs.writeFileSync(configFile(reviewDir), JSON.stringify({ github: { enabled: false }, review: { [key]: null } }));
  assert.throws(() => reviewSettings(reviewDir), (e) => e instanceof GpsError && e.message.includes(`"review.${key}"`));
}
fs.writeFileSync(configFile(reviewDir), JSON.stringify({ github: { enabled: false }, review: { ticket: 'strict', plan: 'off', branch: 'always' } }));
assert.deepStrictEqual(reviewSettings(reviewDir), { ticket: 'strict', plan: 'off', branch: 'always' });
for (const bad of [null, [], 'risk', true, 3]) {
  fs.writeFileSync(configFile(reviewDir), JSON.stringify({ github: { enabled: false }, review: bad }));
  assert.throws(() => reviewSettings(reviewDir), (e) => e instanceof GpsError && /"review" must be an object/.test(e.message), JSON.stringify(bad));
}

// jev: optional section, absent -> false, validated, independently rescanned.
delete process.env.TYPESAFE_API_KEY;
const jevProject = makeProject('jev-plain');
assert.strictEqual(ensureProjectConfig(jevProject).jev.enabled, false);
assert.strictEqual(jevEnabled(jevProject), false);

// A config file written before this feature existed (no "jev" key at all).
fs.writeFileSync(configFile(jevProject), JSON.stringify({ version: 1, github: { enabled: false, detected_at: '2026-01-01T00:00:00.000Z' } }));
assert.strictEqual(jevEnabled(jevProject), false, 'missing jev key defaults to false, never throws');

process.env.TYPESAFE_API_KEY = 'k';
let jevResult = rescanJevConfig(jevProject, { check: true });
assert.deepStrictEqual(
  [jevResult.status, jevResult.stored, jevResult.storedAt, jevResult.detected],
  ['unchanged', false, null, { enabled: false, reason: 'TYPESAFE_API_KEY is set; ticket transmission is not authorized (config.js --enable-jev)' }],
);

jevResult = rescanJevConfig(jevProject, { apply: true });
assert.strictEqual(jevResult.status, 'unchanged');
assert.strictEqual(readFile(jevProject).jev.enabled, false);
enableJev(jevProject);
assert.strictEqual(readFile(jevProject).jev.enabled, true);
assert.strictEqual(readFile(jevProject).jev.consent, true);
assert.strictEqual(jevEnabled(jevProject), true);
assert.strictEqual(readFile(jevProject).github.enabled, false, 'github section is untouched by a jev rescan');

// Hand-forced false sticks even though the env var is set.
fs.writeFileSync(configFile(jevProject), JSON.stringify({ ...readFile(jevProject), jev: { enabled: false } }));
assert.strictEqual(jevEnabled(jevProject), false);

// Invalid jev section is a readable error, like changelog/release.
fs.writeFileSync(configFile(jevProject), JSON.stringify({ version: 1, github: { enabled: false, detected_at: 'x' }, jev: { enabled: 'yes' } }));
assert.throws(() => ensureProjectConfig(jevProject), (err) => err instanceof GpsError && /"jev\.enabled" must be true or false/.test(err.message));
fs.writeFileSync(configFile(jevProject), JSON.stringify({ github: { enabled: false }, jev: { enabled: true, consent: 'yes' } }));
assert.throws(() => jevEnabled(jevProject), (err) => err instanceof GpsError && /"jev\.consent" must be true or false/.test(err.message));
delete process.env.TYPESAFE_API_KEY;

// aidb is optional; a bad shape or value is refused like the other keys.
const aidbProject = makeProject('aidb');
fs.mkdirSync(path.join(aidbProject, '.work'));
for (const [aidb, pattern] of [['on', /"aidb" must be an object/], [[], /"aidb" must be an object/],
  [null, /"aidb" must be an object/], [{ enabled: 'yes' }, /"aidb\.enabled" must be true or false/]]) {
  fs.writeFileSync(configFile(aidbProject), JSON.stringify({ version: 1, github: { enabled: false }, aidb }));
  assert.throws(() => ensureProjectConfig(aidbProject), (err) => err instanceof GpsError && pattern.test(err.message) && Boolean(err.hint));
}
for (const aidb of [{}, { enabled: true }, { enabled: false }]) {
  fs.writeFileSync(configFile(aidbProject), JSON.stringify({ version: 1, github: { enabled: false }, aidb }));
  assert.deepStrictEqual(ensureProjectConfig(aidbProject).aidb, aidb);
}

delete process.env.GPS_GH_BIN;
fs.rmSync(tmp, { recursive: true, force: true });
console.log('# project-config.test.js: all assertions passed');
