// skills/gps/scripts/lib/project-config.js
//
// Project-wide gps settings in <projectRoot>/.work/gps-config.json. Today
// that is one flag, github.enabled: true when origin is on github.com AND
// `gh auth status` succeeds. It is detected when the file is first created,
// and again only when the user runs /gps config --rescan; every other
// command just reads it, so editing the file by hand forces GitHub features
// on or off (GitHub Enterprise, opting out).

const fs = require('fs');
const path = require('path');
const { GpsError, readJson, writeJsonAtomic } = require('./guard');
const { diagnoseGithub } = require('./github');
const { diagnoseJev } = require('./jev');
const { detectAidb, aidbEnabled, setupVersionProblem } = require('./aidb');
const { CLEAN_POLICIES: SCRATCH_POLICIES } = require('./scratch-dir');

const CONFIG_FILENAME = 'gps-config.json';
const CONFIG_VERSION = 1;

function configPath(projectRoot) {
  return path.join(projectRoot, '.work', CONFIG_FILENAME);
}

const GITHUB_RELEASE_MODES = ['none', 'minor+', 'all'];
// detected (or absent): every release re-detects the list; manual: used as is.
const VERSION_FILES_SOURCES = ['detected', 'manual'];
const SCRATCH_DEFAULT_POLICY = 'build-artifacts';
// review: how much review a session gets (ticket diffs, the plan, the branch).
const REVIEW_VALUES = {
  ticket: ['risk', 'strict', 'off'],
  plan: ['auto', 'always', 'off'],
  branch: ['typed', 'risk', 'always'],
};
const REVIEW_DEFAULTS = { ticket: 'risk', plan: 'auto', branch: 'typed' };

function invalid(what, filePath) {
  return new GpsError(
    `${CONFIG_FILENAME} is invalid: ${what} (${filePath}).`,
    'Fix the file by hand, or delete it so the next command detects the settings again.'
  );
}

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

// True when `relPath` is relative and stays inside `projectRoot` (no
// absolute path, no ".." escape), on any platform.
function insideProject(projectRoot, relPath) {
  if (path.isAbsolute(relPath) || path.posix.isAbsolute(relPath) || path.win32.isAbsolute(relPath)) return false;
  const rel = path.relative(projectRoot, path.resolve(projectRoot, relPath));
  return rel !== '' && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

// A config path as git and the release compare it: backslashes become "/",
// then posix-normalized ("./CHANGELOG.md" -> "CHANGELOG.md").
const normalizeRelPath = (relPath) => path.posix.normalize(relPath.replace(/\\/g, '/'));

// A scratch.extraDirs entry is a plain name: no separators, not "." or "..".
const isPlainName = (name) => typeof name === 'string' && name !== '' && name !== '.' && name !== '..' && !/[\\/]/.test(name);

function validate(config, filePath) {
  if (!config || !config.github || typeof config.github.enabled !== 'boolean') {
    throw invalid('"github.enabled" must be true or false', filePath);
  }
  if (config.jev !== undefined && !(isObject(config.jev) && typeof config.jev.enabled === 'boolean')) {
    throw invalid('"jev.enabled" must be true or false', filePath);
  }
  if (config.jev && config.jev.consent !== undefined && typeof config.jev.consent !== 'boolean') {
    throw invalid('"jev.consent" must be true or false', filePath);
  }
  if (config.aidb !== undefined) {
    if (!isObject(config.aidb)) throw invalid('"aidb" must be an object', filePath);
    if (config.aidb.enabled !== undefined && typeof config.aidb.enabled !== 'boolean') {
      throw invalid('"aidb.enabled" must be true or false', filePath);
    }
  }
  // The file is <projectRoot>/.work/gps-config.json.
  const projectRoot = path.dirname(path.dirname(filePath));
  const { changelog, release, scratch, ship, review } = config;
  if (changelog !== undefined) {
    if (!isObject(changelog)) throw invalid('"changelog" must be an object', filePath);
    if (changelog.enabled !== undefined && typeof changelog.enabled !== 'boolean') {
      throw invalid('"changelog.enabled" must be true or false', filePath);
    }
    if (changelog.path !== undefined && (typeof changelog.path !== 'string' || !changelog.path)) {
      throw invalid('"changelog.path" must be a file path string', filePath);
    }
    if (changelog.path !== undefined && !insideProject(projectRoot, normalizeRelPath(changelog.path))) {
      throw invalid('"changelog.path" must be a relative path inside the project', filePath);
    }
  }
  if (release !== undefined) {
    if (!isObject(release)) throw invalid('"release" must be an object', filePath);
    if (release.githubRelease !== undefined && !GITHUB_RELEASE_MODES.includes(release.githubRelease)) {
      throw invalid(`"release.githubRelease" must be one of ${GITHUB_RELEASE_MODES.join(', ')}`, filePath);
    }
    if (release.versionFilesSource !== undefined && !VERSION_FILES_SOURCES.includes(release.versionFilesSource)) {
      throw invalid(`"release.versionFilesSource" must be one of ${VERSION_FILES_SOURCES.join(', ')}`, filePath);
    }
    const files = release.versionFiles;
    if (files !== undefined && files !== null) {
      if (!(Array.isArray(files) && files.every((f) => typeof f === 'string' && f))) {
        throw invalid('"release.versionFiles" must be a list of file paths', filePath);
      }
      if (!files.every((f) => insideProject(projectRoot, normalizeRelPath(f)))) {
        throw invalid('"release.versionFiles" must hold relative paths inside the project', filePath);
      }
    }
    for (const key of ['postBump', 'postBumpApproved']) {
      const list = release[key];
      if (list !== undefined && !(Array.isArray(list) && list.every((c) => typeof c === 'string' && c.trim()))) {
        throw invalid(`"release.${key}" must be a list of command strings`, filePath);
      }
    }
  }
  if (scratch !== undefined) {
    if (!isObject(scratch)) throw invalid('"scratch" must be an object', filePath);
    if (scratch.cleanupOnFinish !== undefined && !SCRATCH_POLICIES.includes(scratch.cleanupOnFinish)) {
      throw invalid(`"scratch.cleanupOnFinish" must be one of ${SCRATCH_POLICIES.join(', ')}`, filePath);
    }
    const extra = scratch.extraDirs;
    if (extra !== undefined && !(Array.isArray(extra) && extra.every(isPlainName))) {
      throw invalid('"scratch.extraDirs" must be a list of plain directory names (no "/", "\\", "." or "..")', filePath);
    }
  }
  if (ship !== undefined) {
    if (!isObject(ship)) throw invalid('"ship" must be an object', filePath);
    if (ship.autoFinish !== undefined && typeof ship.autoFinish !== 'boolean') {
      throw invalid('"ship.autoFinish" must be true or false', filePath);
    }
    if (ship.maxBudgetUsd !== undefined && !(Number.isFinite(ship.maxBudgetUsd) && ship.maxBudgetUsd > 0)) {
      throw invalid('"ship.maxBudgetUsd" must be a positive number', filePath);
    }
  }
  if (review !== undefined) {
    if (!isObject(review)) throw invalid('"review" must be an object', filePath);
    for (const [key, allowed] of Object.entries(REVIEW_VALUES)) {
      if (review[key] !== undefined && !allowed.includes(review[key])) {
        throw invalid(`"review.${key}" must be one of ${allowed.join(', ')}`, filePath);
      }
    }
  }
  return config;
}

function readConfig(projectRoot) {
  const filePath = configPath(projectRoot);
  return fs.existsSync(filePath) ? validate(readJson(filePath, CONFIG_FILENAME), filePath) : null;
}

function writeConfig(projectRoot, config) {
  const filePath = configPath(projectRoot);
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  writeJsonAtomic(filePath, config);
}

function createConfig(projectRoot, detectedGithub) {
  const config = {
    version: CONFIG_VERSION,
    github: { enabled: detectedGithub.enabled, detected_at: new Date().toISOString() },
    jev: { enabled: false, consent: false, detected_at: new Date().toISOString() },
  };
  writeConfig(projectRoot, config);
  return config;
}

// The parsed config; creates the file with GitHub detected and Jev off when missing.
function ensureProjectConfig(projectRoot) {
  return readConfig(projectRoot) || createConfig(projectRoot, diagnoseGithub(projectRoot));
}

function githubEnabled(projectRoot) {
  return ensureProjectConfig(projectRoot).github.enabled;
}

function jevEnabled(projectRoot) {
  const config = ensureProjectConfig(projectRoot);
  return Boolean(config.jev && config.jev.enabled && config.jev.consent === true);
}

// Only this explicitly requested operation authorizes sending ticket contents.
// Older enabled flags were auto-detected from credentials, so they are insufficient.
function enableJev(projectRoot) {
  const detected = diagnoseJev();
  if (!detected.enabled) throw new GpsError('TYPESAFE_API_KEY is not set.', 'Set it before enabling Jev.');
  const config = ensureProjectConfig(projectRoot);
  writeConfig(projectRoot, {
    ...config,
    jev: { ...(config.jev || {}), enabled: true, consent: true, detected_at: new Date().toISOString() },
  });
}

// Turns the AIDB link on, only when `aidb` answers; nothing leaves the machine.
function enableAidb(projectRoot) {
  const detected = detectAidb();
  if (!detected.found) throw new GpsError(`aidb not found: ${detected.reason}`, 'Install aidb so it is on the PATH, then re-run.');
  const tooOld = setupVersionProblem(detected.version);
  if (tooOld) throw new GpsError(tooOld, 'Install a newer aidb, then re-run.');
  const config = ensureProjectConfig(projectRoot);
  writeConfig(projectRoot, { ...config, aidb: { ...config.aidb, enabled: true } });
}

// Detects GitHub again and compares with the stored flag. Returns
// { status, stored, storedAt, detected: { enabled, reason }, config }, where
// stored/storedAt are the values before the call and status is:
//   created   — the file was missing and now holds the detected value
//   unchanged — same value; detected_at is refreshed unless `check` is set
//   differs   — different value, nothing written (the user must confirm)
//   updated   — different value, written because `apply` was set
// `check` (bare /gps config) never writes, except to create a missing file.
function rescanProjectConfig(projectRoot, { apply = false, check = false } = {}) {
  const existing = readConfig(projectRoot);
  const detected = diagnoseGithub(projectRoot);
  if (!existing) {
    return { status: 'created', stored: null, storedAt: null, detected, config: createConfig(projectRoot, detected) };
  }

  const stored = existing.github.enabled;
  const storedAt = existing.github.detected_at || null;
  const same = stored === detected.enabled;
  if (check || (!same && !apply)) {
    return { status: same ? 'unchanged' : 'differs', stored, storedAt, detected, config: existing };
  }

  const config = {
    ...existing,
    github: { ...existing.github, enabled: detected.enabled, detected_at: new Date().toISOString() },
  };
  writeConfig(projectRoot, config);
  return { status: same ? 'unchanged' : 'updated', stored, storedAt, detected, config };
}

// Rescan credentials without authorizing transmission. Legacy enabled flags
// lack proof of consent because they were seeded automatically from the key.
function rescanJevConfig(projectRoot, { apply = false, check = false } = {}) {
  const existing = readConfig(projectRoot);
  const available = diagnoseJev();
  const consent = Boolean(existing && existing.jev && existing.jev.consent === true);
  const detected = available.enabled && !consent
    ? { enabled: false, reason: `${available.reason}; ticket transmission is not authorized (config.js --enable-jev)` }
    : available;
  if (!existing) {
    return { status: 'created', stored: null, storedAt: null, detected, config: createConfig(projectRoot, diagnoseGithub(projectRoot)) };
  }

  const stored = existing.jev ? existing.jev.enabled : false;
  const storedAt = existing.jev ? existing.jev.detected_at || null : null;
  const same = stored === detected.enabled;
  if (check || (!same && !apply)) {
    return { status: same ? 'unchanged' : 'differs', stored, storedAt, detected, config: existing };
  }

  const config = {
    ...existing,
    jev: { ...(existing.jev || {}), enabled: detected.enabled, detected_at: new Date().toISOString() },
  };
  writeConfig(projectRoot, config);
  return { status: same ? 'unchanged' : 'updated', stored, storedAt, detected, config };
}

// Changelog and release settings, defaults applied on read (a read never
// writes the file), paths normalized. versionFiles is null until saved:
// callers detect them.
function changelogSettings(projectRoot) {
  const changelog = (readConfig(projectRoot) || {}).changelog || {};
  return {
    enabled: changelog.enabled === undefined ? true : changelog.enabled,
    path: changelog.path ? normalizeRelPath(changelog.path) : 'CHANGELOG.md',
  };
}

// Scratch cleanup settings, defaults applied on read (never written).
function scratchSettings(projectRoot) {
  const scratch = (readConfig(projectRoot) || {}).scratch || {};
  return {
    cleanupOnFinish: scratch.cleanupOnFinish || SCRATCH_DEFAULT_POLICY,
    extraDirs: scratch.extraDirs ? [...scratch.extraDirs] : [],
  };
}

// Ship settings, defaults applied on read (never written). autoFinish: when
// the last ticket of a session is done, /gps ship runs finish by itself.
// maxBudgetUsd (no default): the spend cap of each headless child.
function shipSettings(projectRoot) {
  const ship = (readConfig(projectRoot) || {}).ship || {};
  return {
    autoFinish: ship.autoFinish === undefined ? true : ship.autoFinish,
    ...(ship.maxBudgetUsd !== undefined && { maxBudgetUsd: ship.maxBudgetUsd }),
  };
}

// Review settings, defaults applied on read (never written).
function reviewSettings(projectRoot) {
  const review = (readConfig(projectRoot) || {}).review || {};
  return {
    ticket: review.ticket || REVIEW_DEFAULTS.ticket,
    plan: review.plan || REVIEW_DEFAULTS.plan,
    branch: review.branch || REVIEW_DEFAULTS.branch,
  };
}

// What follows the last ticket, as a script line says it: the chain decision
// travels with the "all done" output instead of a separate config lookup.
function allDoneNext(projectRoot) {
  return shipSettings(projectRoot).autoFinish
    ? '/gps finish (ship.autoFinish is on: a full /gps ship runs it now as a chained finish)'
    : '/gps finish';
}

function releaseSettings(projectRoot) {
  const release = (readConfig(projectRoot) || {}).release || {};
  return {
    versionFiles: release.versionFiles ? release.versionFiles.map(normalizeRelPath) : null,
    versionFilesSource: release.versionFilesSource || 'detected',
    githubRelease: release.githubRelease || 'minor+',
    postBump: release.postBump ? [...release.postBump] : [],
    postBumpApproved: release.postBumpApproved ? [...release.postBumpApproved] : [],
  };
}

// True when the commands to run are exactly the approved list (same commands, same order).
function postBumpApproved(settings) {
  return settings.postBump.length === settings.postBumpApproved.length
    && settings.postBump.every((c, i) => c === settings.postBumpApproved[i]);
}

// Records the exact list as approved. The commands are shell strings read from a
// committed file, so a changed list is a new list to approve.
function approvePostBump(projectRoot, commands) {
  const config = ensureProjectConfig(projectRoot);
  writeConfig(projectRoot, { ...config, release: { ...config.release, postBumpApproved: [...commands] } });
}

function saveVersionFiles(projectRoot, files, source = 'detected') {
  const config = ensureProjectConfig(projectRoot);
  writeConfig(projectRoot, { ...config, release: { ...config.release, versionFiles: files, versionFilesSource: source } });
}

module.exports = {
  CONFIG_FILENAME, readConfig, ensureProjectConfig, githubEnabled, rescanProjectConfig,
  jevEnabled, rescanJevConfig, enableJev, aidbEnabled, enableAidb, changelogSettings, releaseSettings, saveVersionFiles, postBumpApproved, approvePostBump,
  scratchSettings, shipSettings, reviewSettings, allDoneNext, SCRATCH_POLICIES, REVIEW_VALUES, REVIEW_DEFAULTS,
};
