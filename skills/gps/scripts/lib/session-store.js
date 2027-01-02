// skills/gps/scripts/lib/session-store.js
//
// Where sessions live (.work/sessions/<id>/.session-config.json) and which
// one is current (.work/sessions/.current-session). Never falls back to
// "the most recent session": a bad pointer is an error with a hint.

const fs = require('fs');
const path = require('path');
const { GpsError, readJson, readJsonOrNull } = require('./guard');
const { isFinished } = require('./phase');
const { branchesHolding, currentBranch } = require('./git');
const { warn } = require('./cli');

const CURRENT_SESSION_FILENAME = '.current-session';
const CONFIG_FILENAME = '.session-config.json';
// Script names in hints follow the references' convention: SKILL.md maps
// `<name>.js` to the full node command.
const SET_CURRENT = 'set-current.js <session-id> --confirmed';

function sessionsDirOf(projectRoot) {
  return path.join(projectRoot, '.work', 'sessions');
}

function setCurrentSession(sessionsDir, sessionId) {
  fs.writeFileSync(path.join(sessionsDir, CURRENT_SESSION_FILENAME), sessionId, 'utf-8');
}

function clearCurrentSession(sessionsDir) {
  fs.rmSync(path.join(sessionsDir, CURRENT_SESSION_FILENAME), { force: true });
}

// Session ids (directories holding a config), in directory order.
function listSessionDirs(sessionsDir) {
  if (!fs.existsSync(sessionsDir)) return [];
  return fs.readdirSync(sessionsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .filter((entry) => fs.existsSync(path.join(sessionsDir, entry.name, CONFIG_FILENAME)))
    .map((entry) => entry.name);
}

// A session's parsed config, or null when it is missing or unreadable.
function readConfigOrNull(sessionsDir, sessionId) {
  return readJsonOrNull(path.join(sessionsDir, sessionId, CONFIG_FILENAME));
}

// The raw pointer, even when it names a finished or missing session.
function readCurrentPointer(sessionsDir) {
  try {
    return fs.readFileSync(path.join(sessionsDir, CURRENT_SESSION_FILENAME), 'utf-8').trim();
  } catch (_err) {
    return null;
  }
}

// Sessions that /gps finish has not closed, newest first.
function listUnfinishedSessions(sessionsDir) {
  return listSessionDirs(sessionsDir)
    .map((sessionId) => ({ sessionId, config: readConfigOrNull(sessionsDir, sessionId) }))
    .filter(({ config }) => !isFinished(config))
    .map(({ sessionId, config }) => ({
      sessionId,
      featureName: config ? config.feature_name : null,
      createdAt: config ? config.created_at : null,
    }))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

// The newest unfinished session whose id is <any date>__<slug>, or null.
// /gps start resumes it instead of creating a duplicate.
function findUnfinishedBySlug(sessionsDir, slug) {
  const match = listUnfinishedSessions(sessionsDir)
    .find(({ sessionId }) => (/^\d{4}-\d{2}-\d{2}__(.+)$/.exec(sessionId) || [])[1] === slug);
  return match ? { ...match, config: readConfigOrNull(sessionsDir, match.sessionId) } : null;
}

// A session id must be a single plain directory name (no separators, not
// "." or ".."). Sessions created before slug cleaning may not match the
// strict slug rule, so this only rules out path tricks.
function isSafeSessionName(sessionId) {
  return typeof sessionId === 'string'
    && sessionId !== '' && sessionId !== '.' && sessionId !== '..'
    && !/[\\/]/.test(sessionId)
    && path.basename(sessionId) === sessionId;
}

// The one unfinished session that makes the checked-out branch busy, or
// null (no git, detached HEAD, no match or several matches).
function busyBranchOwner(sessionsDir) {
  const branch = currentBranch(path.resolve(sessionsDir, '..', '..'));
  if (!branch) return null;
  const owners = listSessionDirs(sessionsDir).filter((sessionId) => {
    const config = readConfigOrNull(sessionsDir, sessionId);
    return config && !isFinished(config) && config.git && config.git.branch === branch;
  });
  return owners.length === 1 ? { sessionId: owners[0], branch } : null;
}

// Reads .current-session and checks it. Never falls back to another
// session, except one case (ADR 0002): with no pointer file, the single
// unfinished session that owns the checked-out branch becomes current, as
// when a stacked session's finish, merged into this branch, deleted it.
// With `readOnly` that session is returned without writing the pointer.
// Returns { sessionId, problem } where problem is one of
// null | 'no-sessions' | 'no-pointer' | 'invalid-pointer' |
// 'missing-session' | 'finished-session'.
function resolveCurrentPointer(sessionsDir, { readOnly = false } = {}) {
  const sessionId = readCurrentPointer(sessionsDir);
  // A pointer with no session directory may name a session committed on
  // another branch, so it is checked before "no sessions".
  if (sessionId === null) {
    const owner = busyBranchOwner(sessionsDir);
    if (owner && readOnly) return { sessionId: owner.sessionId, problem: null };
    if (owner) {
      setCurrentSession(sessionsDir, owner.sessionId);
      warn(`No current session was selected: restored ${owner.sessionId}, the unfinished session on the checked-out branch ${owner.branch}.`);
      return { sessionId: owner.sessionId, problem: null };
    }
    return { sessionId: null, problem: listSessionDirs(sessionsDir).length === 0 ? 'no-sessions' : 'no-pointer' };
  }
  if (!isSafeSessionName(sessionId)) return { sessionId: null, problem: 'invalid-pointer', pointer: sessionId };
  if (!fs.existsSync(path.join(sessionsDir, sessionId, CONFIG_FILENAME))) {
    return { sessionId: null, problem: 'missing-session', pointer: sessionId };
  }
  if (isFinished(readConfigOrNull(sessionsDir, sessionId))) {
    return { sessionId: null, problem: 'finished-session', pointer: sessionId };
  }
  return { sessionId, problem: null };
}

const POINTER_MESSAGES = {
  'no-sessions': () => 'No sessions found.',
  'no-pointer': () => 'No current session is selected.',
  'invalid-pointer': (p) => `.work/sessions/.current-session holds an invalid session id: ${JSON.stringify(p)}.`,
  'missing-session': (p) => `The current session ${p} no longer exists (no .session-config.json).`,
  'finished-session': (p) => `The current session ${p} is already finished.`,
};

// Turns a resolveCurrentPointer() problem into a GpsError with a recovery hint.
function pointerError(sessionsDir, { problem, pointer }) {
  const message = POINTER_MESSAGES[problem](pointer);
  if (problem === 'no-sessions') return new GpsError(message, 'Run /gps start <feature-name> first.');
  if (problem === 'missing-session') {
    // .work/ is committed, so the session may live on a branch not checked out.
    const projectRoot = path.resolve(sessionsDir, '..', '..');
    const [branch] = branchesHolding(projectRoot, `.work/sessions/${pointer}/${CONFIG_FILENAME}`);
    if (branch) {
      return new GpsError(`The current session ${pointer} is on branch ${branch}, which is not checked out.`,
        `Run git switch ${branch}, then run the command again.`);
    }
  }

  const unfinished = listUnfinishedSessions(sessionsDir).map((s) => s.sessionId);
  const hint = unfinished.length === 0
    ? 'There are no unfinished sessions. Run /gps start <feature-name>.'
    : `Unfinished sessions: ${unfinished.join(', ')}. Ask the user which one to use, then run ` +
      `${SET_CURRENT} (or /gps start <feature-name> for a new one).`;
  return new GpsError(message, hint);
}

// Resolves the current session for a handler, or throws a GpsError with a
// recovery hint. Returns paths plus the parsed config. `readOnly` is
// resolveCurrentPointer's.
function resolveSession(projectRoot, { readOnly = false } = {}) {
  const sessionsDir = sessionsDirOf(projectRoot);
  const pointer = resolveCurrentPointer(sessionsDir, { readOnly });
  if (pointer.problem) throw pointerError(sessionsDir, pointer);
  const { sessionId } = pointer;

  const sessionDir = path.join(sessionsDir, sessionId);
  const configPath = path.join(sessionDir, CONFIG_FILENAME);
  const config = readJson(configPath, `.session-config.json of ${sessionId}`);
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    throw new GpsError(`.session-config.json of ${sessionId} must be a JSON object.`, 'Restore or repair the config before retrying; no session changes were made.');
  }
  return { sessionsDir, sessionId, sessionDir, configPath, config };
}

module.exports = {
  CURRENT_SESSION_FILENAME,
  CONFIG_FILENAME,
  SET_CURRENT,
  sessionsDirOf,
  setCurrentSession,
  clearCurrentSession,
  listUnfinishedSessions,
  findUnfinishedBySlug,
  listSessionDirs,
  readConfigOrNull,
  readCurrentPointer,
  isSafeSessionName,
  resolveCurrentPointer,
  pointerError,
  resolveSession,
};
