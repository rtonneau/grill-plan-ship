// skills/gps/scripts/lib/headless-auth.js
//
// Which credential a headless run (claude -p) uses, and the environment its
// child gets (decision 0020). Pure functions over an env object: nothing is
// read from files, and no message ever holds a credential's value.

const { GpsError, UsageError } = require('./guard');

const AUTH_MODES = Object.freeze(['subscription', 'api-key']);
const KEY_VAR = 'ANTHROPIC_API_KEY';
const MODE_VAR = 'GPS_AUTH';
const SCRUB_VAR = 'CLAUDE_CODE_SUBPROCESS_ENV_SCRUB';
// Each outranks ANTHROPIC_API_KEY and the login in Claude Code, so the printed
// auth mode would be false.
const OVERRIDING_VARS = Object.freeze(['ANTHROPIC_AUTH_TOKEN', 'CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX', 'CLAUDE_CODE_USE_FOUNDRY']);
// What the child's stream-json init message must report as apiKeySource.
const EXPECTED_SOURCE = Object.freeze({ subscription: 'none', 'api-key': KEY_VAR });

// Windows env names are case-insensitive, but a copied env object is not.
function matchingKeys(env, name, platform) {
  if (platform !== 'win32') return Object.prototype.hasOwnProperty.call(env, name) ? [name] : [];
  return Object.keys(env).filter((key) => key.toUpperCase() === name);
}

function readVar(env, name, platform) {
  const [key] = matchingKeys(env, name, platform);
  return (key && env[key]) || '';
}

function checkMode(value, source) {
  if (!AUTH_MODES.includes(value)) throw new UsageError(`${source} must be one of: ${AUTH_MODES.join(', ')}.`);
  return value;
}

// --auth, else GPS_AUTH, else subscription. The value is not echoed: someone
// may paste a key where a mode belongs.
function resolveAuthMode(flag, env, platform = process.platform) {
  if (flag !== null && flag !== undefined) return checkMode(flag, '--auth');
  const fromEnv = readVar(env, MODE_VAR, platform);
  return fromEnv ? checkMode(fromEnv, MODE_VAR) : 'subscription';
}

// Whether this ship is headless: { headless, auth, ignoredEnv }. auth is null
// when it is not; ignoredEnv says a typed mode overrode GPS_AUTH=api-key.
function resolveOptIn({ headless = false, auth = null, inline = false, delegate = false } = {}, env, platform = process.platform) {
  const typed = (inline && '--inline') || (delegate && '--delegate') || null;
  const flagged = headless || (auth !== null && auth !== undefined);
  if (inline && delegate) throw new UsageError('Give --delegate or --inline, not both.');
  if (typed && flagged) throw new UsageError(`${typed} cannot be combined with --headless or --auth.`);
  const mode = resolveAuthMode(auth, env, platform);
  if (flagged) return { headless: true, auth: mode, ignoredEnv: false };
  if (mode !== 'api-key') return { headless: false, auth: null, ignoredEnv: false };
  return typed ? { headless: false, auth: null, ignoredEnv: true } : { headless: true, auth: mode, ignoredEnv: false };
}

// Refuses an environment in which `auth` could not be the credential used.
function preflight(auth, env, platform = process.platform) {
  checkMode(auth, 'auth');
  const overriding = OVERRIDING_VARS.find((name) => readVar(env, name, platform));
  if (overriding) {
    throw new GpsError(`${overriding} is set; it overrides the ${auth} auth mode.`, `Unset ${overriding} for this shell, or ship without --headless, --auth and ${MODE_VAR}.`);
  }
  if (auth === 'api-key' && !readVar(env, KEY_VAR, platform).trim()) {
    throw new GpsError(`Auth mode api-key needs ${KEY_VAR} in the environment, and it is not set.`, `Set ${KEY_VAR} in the shell that starts the agent (gps never reads .env), or use --auth subscription.`);
  }
}

// A copy of `env` for the child. Only api-key mode hands it the key, and asks
// Claude Code to scrub credentials from the commands the child runs.
function childEnv(auth, env, platform = process.platform) {
  preflight(auth, env, platform);
  const child = { ...env };
  const key = readVar(env, KEY_VAR, platform);
  for (const name of [KEY_VAR, MODE_VAR]) {
    for (const found of matchingKeys(child, name, platform)) delete child[found];
  }
  if (auth === 'api-key') {
    child[KEY_VAR] = key;
    child[SCRUB_VAR] = '1';
  }
  return child;
}

// The key to strip from child output, or '' when this run hands none out.
function keyToRedact(auth, env, platform = process.platform) {
  return auth === 'api-key' ? readVar(env, KEY_VAR, platform).trim() : '';
}

function redact(text, key) {
  return key ? String(text).split(key).join('[redacted]') : String(text);
}

module.exports = {
  AUTH_MODES, KEY_VAR, MODE_VAR, SCRUB_VAR, OVERRIDING_VARS, EXPECTED_SOURCE,
  resolveAuthMode, resolveOptIn, preflight, childEnv, keyToRedact, redact,
};
