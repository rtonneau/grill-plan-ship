// skills/gps/scripts/lib/aidb-setup.js
//
// The steps of /gps config --enable-aidb: link, init, sync, commit. The
// reference asks the user before each one, and one config.js call runs one.
// Between init and commit, .scratch/aidb-setup.json remembers which of the
// files init may touch already had the user's changes.

const fs = require('fs');
const path = require('path');
const { GpsError, readJsonOrNull, writeJsonAtomic } = require('./guard');
const { detectAidb, aidbEnabled, setupVersionProblem, initRepo, syncCommits } = require('./aidb');
const { enableAidb } = require('./project-config');
const { sendSpecs } = require('./aidb-specs');
const { isSpecMode } = require('./spec-store');
const { isWorkTree, aidbEventFiles, pathHasChanges, repositoryRoot, isTracked, commitFiles } = require('./git');

const STEPS = ['link', 'init', 'sync', 'commit'];
const SNAPSHOT = ['.scratch', 'aidb-setup.json'];
// What `aidb init --repo` may write, from the repository's top folder (its
// CLAUDE.md note goes in the one of the two that exists).
const INIT_FILES = ['.claude/settings.json', '.mcp.json', 'CLAUDE.md', '.claude/CLAUDE.md', '.gitignore', '.gitattributes'];
const FORMAT_FILE = path.join('.work', 'aidb', 'format');
const CONFIG_FILE = '.work/gps-config.json';
const COMMIT_MESSAGE = 'chore(gps): set up AIDB';

const snapshotPath = (projectRoot) => path.join(projectRoot, ...SNAPSHOT);
const readSnapshot = (projectRoot) => readJsonOrNull(snapshotPath(projectRoot));
const stepCommand = (step) => `/gps config --enable-aidb --step ${step}`;

// INIT_FILES as project-relative paths (forward slashes); a file above the
// project folder is left out.
function initFiles(projectRoot) {
  const top = repositoryRoot(projectRoot) || projectRoot;
  return INIT_FILES
    .map((f) => path.relative(projectRoot, path.join(top, f)).split(path.sep).join('/'))
    .filter((f) => f && !f.startsWith('../'));
}

// Done when the repo database exists and .mcp.json names aidb.
function initDone(projectRoot) {
  if (!fs.existsSync(path.join(projectRoot, FORMAT_FILE))) return false;
  const top = repositoryRoot(projectRoot) || projectRoot;
  try {
    return fs.readFileSync(path.join(top, '.mcp.json'), 'utf-8').includes('aidb');
  } catch (_err) {
    return false;
  }
}

// [{ step, state }] with state done, pending or repeatable (sync outside a
// setup in progress), and the step to run next (null when all is done).
function setupStatus(projectRoot) {
  const snapshot = readSnapshot(projectRoot);
  const linked = aidbEnabled(projectRoot);
  const initialized = initDone(projectRoot);
  let syncState = 'repeatable';
  if (snapshot) syncState = snapshot.synced ? 'done' : 'pending';
  else if (!initialized) syncState = 'pending';
  const steps = [
    { step: 'link', state: linked ? 'done' : 'pending' },
    { step: 'init', state: initialized ? 'done' : 'pending' },
    { step: 'sync', state: syncState },
    { step: 'commit', state: initialized && !snapshot ? 'done' : 'pending' },
  ];
  const next = steps.find((s) => s.state === 'pending');
  return { steps, next: next ? next.step : null };
}

function nextLine(projectRoot) {
  const { next } = setupStatus(projectRoot);
  return next ? `Next: ask the user, then ${stepCommand(next)}` : '✅ AIDB is set up.';
}

function overview(projectRoot) {
  const status = setupStatus(projectRoot);
  const label = { done: 'done', pending: 'pending', repeatable: 'done (run again any time to add new commits)' };
  const plan = readSnapshot(projectRoot) ? commitPlan(projectRoot) : null;
  const lines = [
    'AIDB setup, one step at a time (ask the user before each):',
    ...status.steps.map((s) => `- ${s.step}: ${label[s.state]}`),
    ...(plan ? describePlan(plan, 'The commit step would commit') : []),
    nextLine(projectRoot),
  ];
  return { text: lines.join('\n'), data: { aidb: { setup: status, ...(plan ? { commit: plan } : {}) } } };
}

// Non-empty lines of the uncommitted event files: AIDB starts a new file
// after each commit, so new events are in files git does not track yet.
function newEventLines(projectRoot, files) {
  return files
    .filter((f) => f.startsWith('.work/aidb/events/') && !isTracked(projectRoot, f))
    .reduce((n, f) => n + fs.readFileSync(path.join(projectRoot, f), 'utf-8').split('\n').filter((l) => l.trim()).length, 0);
}

// What the commit step takes: the files init changed that had no changes of
// the user's before it ran, AIDB's event and format files, and gps's config.
// `left` are the changed files of init's list that stay for the user.
function commitPlan(projectRoot) {
  const { dirtyBefore = [] } = readSnapshot(projectRoot) || {};
  const changed = initFiles(projectRoot).filter((f) => pathHasChanges(projectRoot, f));
  const aidbFiles = aidbEventFiles(projectRoot, { always: true });
  const files = [
    ...changed.filter((f) => !dirtyBefore.includes(f)),
    ...aidbFiles,
    ...(pathHasChanges(projectRoot, CONFIG_FILE) ? [CONFIG_FILE] : []),
  ];
  return { files, events: newEventLines(projectRoot, aidbFiles), left: changed.filter((f) => dirtyBefore.includes(f)) };
}

function describePlan(plan, intro) {
  if (plan.files.length === 0 && plan.left.length === 0) return [`${intro}: nothing.`];
  return [
    `${intro} as "${COMMIT_MESSAGE}": ${plan.files.length ? plan.files.join(', ') : 'nothing'}`,
    `  ${plan.events} new event(s) under .work/aidb/events; they are public once pushed; aidb init's output says if any name a local folder.`,
    ...(plan.left.length ? [`  Left for the user (they had changes before init): ${plan.left.join(', ')}`] : []),
  ];
}

// aidb found and new enough, else a GpsError.
function requireAidb() {
  const detected = detectAidb();
  if (!detected.found) throw new GpsError(`aidb not found: ${detected.reason}`, 'Install aidb so it is on the PATH, then re-run.');
  const tooOld = setupVersionProblem(detected.version);
  if (tooOld) throw new GpsError(tooOld, 'Install a newer aidb, then re-run.');
  return detected;
}

function linkStep(projectRoot, warn) {
  enableAidb(projectRoot);
  const detected = detectAidb();
  let specsSent = false;
  let wroteEvents = false;
  if (isSpecMode(projectRoot)) {
    const before = new Set(aidbEventFiles(projectRoot));
    specsSent = sendSpecs(projectRoot, warn);
    wroteEvents = aidbEventFiles(projectRoot).some((f) => !before.has(f));
  }
  const lines = [
    `✅ aidb.enabled = true (aidb found: ${detected.version})`,
    ...(specsSent ? ['✅ Living specs sent to AIDB.'] : []),
    ...(wroteEvents ? ['AIDB wrote event files under .work/aidb/events; they are committed, with .work/aidb/format, in gps\'s next record commit.'] : []),
    nextLine(projectRoot),
  ];
  return { text: lines.join('\n'), data: { aidb: { enabled: true, detected, specsSent, setup: setupStatus(projectRoot) } } };
}

function initStep(projectRoot, warn) {
  if (!isWorkTree(projectRoot)) {
    throw new GpsError('Not a git repository: the AIDB repo database lives in git.', 'Run git init first, then re-run the step.');
  }
  requireAidb();
  // A second init before the commit keeps the first list: what init wrote
  // since is not the user's.
  const snapshot = readSnapshot(projectRoot)
    || { dirtyBefore: initFiles(projectRoot).filter((f) => pathHasChanges(projectRoot, f)), synced: false };
  fs.mkdirSync(path.dirname(snapshotPath(projectRoot)), { recursive: true });
  writeJsonAtomic(snapshotPath(projectRoot), snapshot);
  const res = initRepo(projectRoot);
  if (!res.ok) {
    if (res.output) warn(res.output);
    throw new GpsError(`aidb init --repo failed: ${res.reason}`, `Fix the cause, then run ${stepCommand('init')} again.`);
  }
  const lines = ['✅ aidb init --repo done.', ...(res.output ? [res.output] : []), nextLine(projectRoot)];
  return { text: lines.join('\n'), data: { aidb: { output: res.output, dirtyBefore: snapshot.dirtyBefore, setup: setupStatus(projectRoot) } } };
}

function syncStep(projectRoot, warn) {
  requireAidb();
  const res = syncCommits(projectRoot);
  if (!res.ok) {
    if (res.output) warn(res.output);
    throw new GpsError(`aidb sync failed: ${res.reason}`, `Fix the cause, then run ${stepCommand('sync')} again.`);
  }
  const snapshot = readSnapshot(projectRoot);
  if (snapshot) writeJsonAtomic(snapshotPath(projectRoot), { ...snapshot, synced: true });
  const lines = ['✅ aidb sync done.', ...(res.output ? [res.output] : []), nextLine(projectRoot)];
  return { text: lines.join('\n'), data: { aidb: { output: res.output, setup: setupStatus(projectRoot) } } };
}

function commitStep(projectRoot) {
  if (!readSnapshot(projectRoot)) {
    throw new GpsError('No AIDB setup to commit: the init step has not run here.', `Run ${stepCommand('init')} first.`);
  }
  const plan = commitPlan(projectRoot);
  let sha = null;
  if (plan.files.length > 0) {
    const res = commitFiles(projectRoot, plan.files, COMMIT_MESSAGE);
    if (!res.ok) {
      throw new GpsError(`The AIDB setup commit failed: ${res.reason}`,
        `Fix the cause, then run ${stepCommand('commit')} again, or commit by hand: ${res.commands.join(' && ')}`);
    }
    sha = res.sha;
  }
  fs.rmSync(snapshotPath(projectRoot), { force: true });
  const lines = [
    ...(sha ? [`✅ Committed the AIDB setup (${String(sha).slice(0, 7)}): ${plan.files.join(', ')}`] : ['✅ Nothing of the AIDB setup left to commit.']),
    ...(sha ? [`${plan.events} new event(s) under .work/aidb/events; review them before you push.`] : []),
    ...(plan.left.length ? [`Left for you to commit (they had changes before init): ${plan.left.join(', ')}`] : []),
    nextLine(projectRoot),
  ];
  return { text: lines.join('\n'), data: { aidb: { commit: { ...plan, sha }, setup: setupStatus(projectRoot) } } };
}

const RUNNERS = { link: linkStep, init: initStep, sync: syncStep, commit: commitStep };

// One step, or the overview when `step` is undefined.
function runSetupStep(projectRoot, step, warn) {
  return step === undefined ? overview(projectRoot) : RUNNERS[step](projectRoot, warn);
}

module.exports = { STEPS, INIT_FILES, initFiles, setupStatus, commitPlan, runSetupStep, stepCommand };
