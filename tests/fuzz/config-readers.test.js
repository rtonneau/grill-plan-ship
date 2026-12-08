// tests/fuzz/config-readers.test.js
//
// The two config files a command reads before anything else: the project's
// .work/gps-config.json and a session's .session-config.json. Any bad file or
// shape must come back as a GpsError (a clean "❌" message), never a TypeError.
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  readConfig, changelogSettings, releaseSettings, scratchSettings, shipSettings, reviewSettings, REVIEW_VALUES, SCRATCH_POLICIES,
} = require('../../skills/gps/scripts/lib/project-config');
const {
  resolveSession, resolveCurrentPointer, listUnfinishedSessions, isSafeSessionName, CURRENT_SESSION_FILENAME, CONFIG_FILENAME,
} = require('../../skills/gps/scripts/lib/session-store');
const {
  fuzzTest, randomString, randomLine, corrupt, gpsOutcome, fileRuns,
} = require('./fuzz-helpers');

const KEYS = ['github', 'jev', 'changelog', 'release', 'scratch', 'ship', 'review', 'enabled', 'consent', 'path', 'githubRelease',
  'versionFiles', 'versionFilesSource', 'postBump', 'postBumpApproved', 'cleanupOnFinish', 'extraDirs', 'autoFinish', 'maxBudgetUsd',
  'ticket', 'plan', 'branch', 'version', 'feature_name', 'finished_at', 'status', 'history', 'git'];
const WORDS = ['none', 'minor+', 'all', 'detected', 'manual', 'build-artifacts', 'risk', 'strict', 'off', 'auto', 'always', 'typed',
  'CHANGELOG.md', './docs/CHANGELOG.md', '../outside.md', '/etc/passwd', 'C:\\Windows\\x', 'a/b', '..', '.', 'dist', 'npm test', ''];

function scalar(rng) {
  return rng.pick([
    () => null, () => true, () => false, () => 0, () => 1, () => -1, () => 1.5, () => 1e308, () => rng.int(1000),
    () => rng.pick(WORDS), () => randomLine(rng),
  ])();
}

// Any JSON value, favoring the keys and words the readers look at.
function jsonValue(rng, depth = 0) {
  if (depth > 3 || rng.chance(0.45)) return scalar(rng);
  if (rng.chance(0.4)) return Array.from({ length: rng.int(4) }, () => jsonValue(rng, depth + 1));
  const object = {};
  for (let i = rng.int(5); i > 0; i--) object[rng.chance(0.8) ? rng.pick(KEYS) : randomLine(rng, { maxTokens: 2 })] = jsonValue(rng, depth + 1);
  return object;
}

// A config that passes validation, so the mutations below start from valid.
const VALID_PROJECT_CONFIG = {
  version: 1,
  github: { enabled: true, detected_at: 't' },
  jev: { enabled: false, consent: false },
  changelog: { enabled: true, path: 'CHANGELOG.md' },
  release: { githubRelease: 'minor+', versionFilesSource: 'manual', versionFiles: ['package.json'], postBump: ['npm test'], postBumpApproved: [] },
  scratch: { cleanupOnFinish: 'all', extraDirs: ['dist'] },
  ship: { autoFinish: false, maxBudgetUsd: 5 },
  review: { ticket: 'risk', plan: 'auto', branch: 'typed' },
};

// A valid config with 1-3 values replaced by random JSON, or random JSON, or damaged text.
function projectConfigText(rng) {
  const kind = rng.int(4);
  if (kind === 0) return JSON.stringify(jsonValue(rng));
  if (kind === 1) return corrupt(rng, JSON.stringify(VALID_PROJECT_CONFIG, null, 2));
  if (kind === 2) return randomString(rng, { maxTokens: 20 });
  const config = JSON.parse(JSON.stringify(VALID_PROJECT_CONFIG));
  for (let i = rng.range(1, 3); i > 0; i--) {
    const section = rng.pick(Object.keys(config));
    if (rng.chance(0.3) || typeof config[section] !== 'object' || config[section] === null) config[section] = jsonValue(rng);
    else config[section][rng.pick(Object.keys(config[section]).concat(KEYS))] = jsonValue(rng);
  }
  return JSON.stringify(config);
}

function withTempDir(prefix, body) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  try {
    return body(root);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

const isPlainName = (name) => typeof name === 'string' && name !== '' && name !== '.' && name !== '..' && !/[\\/]/.test(name);

fuzzTest('project config: readConfig and the settings readers', ({ forAll, runs }) => {
  withTempDir('gps-fuzz-config-', (root) => {
    const file = path.join(root, '.work', 'gps-config.json');
    fs.mkdirSync(path.dirname(file), { recursive: true });

    forAll('a missing file reads as no config', () => null, () => {
      fs.rmSync(file, { force: true });
      assert.strictEqual(readConfig(root), null);
    }, { runs: 1 });

    forAll('an invalid file is a GpsError, a valid one gives sane settings', projectConfigText, (text) => {
      fs.writeFileSync(file, text);
      const { value, error } = gpsOutcome(() => readConfig(root));
      if (error) return assert.match(error.message, /gps-config\.json/);
      assert.ok(value && typeof value === 'object' && typeof value.github.enabled === 'boolean');

      const changelog = changelogSettings(root);
      assert.ok(typeof changelog.enabled === 'boolean' && typeof changelog.path === 'string' && changelog.path !== '');
      assert.ok(!path.isAbsolute(changelog.path) && !changelog.path.split('/').includes('..'), `unsafe changelog path ${changelog.path}`);

      const release = releaseSettings(root);
      assert.ok(release.versionFiles === null || release.versionFiles.every((f) => typeof f === 'string' && f && !f.split('/').includes('..')));
      for (const list of [release.postBump, release.postBumpApproved]) assert.ok(list.every((c) => typeof c === 'string'));

      const scratch = scratchSettings(root);
      assert.ok(SCRATCH_POLICIES.includes(scratch.cleanupOnFinish) && scratch.extraDirs.every(isPlainName));

      const ship = shipSettings(root);
      assert.strictEqual(typeof ship.autoFinish, 'boolean');
      assert.ok(ship.maxBudgetUsd === undefined || (Number.isFinite(ship.maxBudgetUsd) && ship.maxBudgetUsd > 0));

      const review = reviewSettings(root);
      for (const [key, allowed] of Object.entries(REVIEW_VALUES)) assert.ok(allowed.includes(review[key]), `review.${key}`);
    }, fileRuns(runs));
  });
});

const SESSION_ID = '2026-01-01__fuzz';

function sessionConfigText(rng) {
  const valid = { feature_name: 'fuzz', created_at: '2026-01-01T00:00:00Z', history: [], git: { branch: 'main' } };
  const kind = rng.int(4);
  if (kind === 0) return JSON.stringify(jsonValue(rng));
  if (kind === 1) return corrupt(rng, JSON.stringify(valid, null, 2));
  if (kind === 2) return randomString(rng, { maxTokens: 20 });
  for (let i = rng.range(1, 3); i > 0; i--) valid[rng.pick(KEYS)] = jsonValue(rng);
  return JSON.stringify(valid);
}

fuzzTest('session config: resolveSession and the pointer', ({ forAll, runs }) => {
  withTempDir('gps-fuzz-session-', (root) => {
    const sessionsDir = path.join(root, '.work', 'sessions');
    const sessionDir = path.join(sessionsDir, SESSION_ID);
    fs.mkdirSync(sessionDir, { recursive: true });
    const configFile = path.join(sessionDir, CONFIG_FILENAME);
    fs.writeFileSync(path.join(sessionsDir, CURRENT_SESSION_FILENAME), SESSION_ID);

    forAll('resolveSession returns a config object or throws a GpsError', sessionConfigText, (text) => {
      fs.writeFileSync(configFile, text);
      const { value, error } = gpsOutcome(() => resolveSession(root));
      if (error) return assert.ok(error.message.length > 0);
      assert.ok(value.config && typeof value.config === 'object' && !Array.isArray(value.config));
      assert.strictEqual(value.sessionId, SESSION_ID);
    }, fileRuns(runs));

    forAll('listing unfinished sessions copes with any config content', sessionConfigText, (text) => {
      fs.writeFileSync(configFile, text);
      const sessions = listUnfinishedSessions(sessionsDir);
      assert.ok(sessions.every((s) => s.sessionId === SESSION_ID));
    }, fileRuns(runs));

    forAll('resolveCurrentPointer reads any pointer text as a problem or a session', (rng) => rng.pick([
      SESSION_ID, '', '.', '..', 'a/b', '..\\x', '../x', 'C:\\x', '   ', `${SESSION_ID}\n`, ` ${SESSION_ID} `, randomString(rng, { maxTokens: 5 }),
    ]), (pointer) => {
      fs.writeFileSync(configFile, JSON.stringify({ feature_name: 'fuzz' }));
      fs.writeFileSync(path.join(sessionsDir, CURRENT_SESSION_FILENAME), pointer);
      const result = resolveCurrentPointer(sessionsDir);
      if (result.problem === null) {
        assert.ok(isSafeSessionName(result.sessionId) && fs.existsSync(path.join(sessionsDir, result.sessionId, CONFIG_FILENAME)));
      } else {
        assert.ok(['invalid-pointer', 'missing-session', 'finished-session', 'no-pointer', 'no-sessions'].includes(result.problem));
        assert.strictEqual(result.sessionId, null);
      }
    }, fileRuns(runs));
  });
});
