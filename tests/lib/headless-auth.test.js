const assert = require('assert');
const {
  KEY_VAR, SCRUB_VAR, OVERRIDING_VARS, EXPECTED_SOURCE,
  resolveAuthMode, resolveOptIn, preflight, childEnv, keyToRedact, redact,
} = require('../../skills/gps/scripts/lib/headless-auth');
const { GpsError, UsageError } = require('../../skills/gps/scripts/lib/guard');

const KEY = 'sk-ant-api03-SENTINEL-not-a-real-key';
const thrown = (fn) => {
  try { fn(); } catch (err) { return err; }
  throw new Error('expected a throw');
};

// Mode: flag, then GPS_AUTH, then subscription. The flag wins even over a bad variable.
assert.strictEqual(resolveAuthMode(null, {}, 'linux'), 'subscription');
assert.strictEqual(resolveAuthMode(null, { GPS_AUTH: '' }, 'linux'), 'subscription');
assert.strictEqual(resolveAuthMode(null, { GPS_AUTH: 'api-key' }, 'linux'), 'api-key');
assert.strictEqual(resolveAuthMode('subscription', { GPS_AUTH: 'api-key' }, 'linux'), 'subscription');
assert.strictEqual(resolveAuthMode('api-key', { GPS_AUTH: 'nonsense' }, 'linux'), 'api-key');
for (const [flag, env] of [['apikey', {}], [null, { GPS_AUTH: 'API-KEY' }], [null, { GPS_AUTH: KEY }], [KEY, {}]]) {
  const err = thrown(() => resolveAuthMode(flag, env, 'linux'));
  assert.ok(err instanceof UsageError);
  assert.match(err.message, /must be one of: subscription, api-key/);
  assert.ok(!err.message.includes(KEY), 'a pasted key is not echoed');
}

// Opt-in.
const optIn = (flags, env = {}) => resolveOptIn(flags, env, 'linux');
const off = { headless: false, auth: null, ignoredEnv: false };
assert.deepStrictEqual(optIn({}), off);
assert.deepStrictEqual(optIn({}, { [KEY_VAR]: KEY }), off, 'an ambient key opts into nothing');
assert.deepStrictEqual(optIn({}, { GPS_AUTH: 'subscription' }), off);
assert.deepStrictEqual(optIn({ inline: true }), off);
assert.deepStrictEqual(optIn({ delegate: true }), off);
assert.deepStrictEqual(optIn({ headless: true }), { headless: true, auth: 'subscription', ignoredEnv: false });
assert.deepStrictEqual(optIn({ auth: 'subscription' }), { headless: true, auth: 'subscription', ignoredEnv: false });
assert.deepStrictEqual(optIn({ auth: 'api-key' }), { headless: true, auth: 'api-key', ignoredEnv: false });
assert.deepStrictEqual(optIn({}, { GPS_AUTH: 'api-key' }), { headless: true, auth: 'api-key', ignoredEnv: false });
assert.deepStrictEqual(optIn({ headless: true }, { GPS_AUTH: 'api-key' }), { headless: true, auth: 'api-key', ignoredEnv: false });
for (const typed of ['inline', 'delegate']) {
  assert.deepStrictEqual(optIn({ [typed]: true }, { GPS_AUTH: 'api-key' }), { ...off, ignoredEnv: true });
  for (const flags of [{ [typed]: true, headless: true }, { [typed]: true, auth: 'api-key' }]) {
    assert.ok(thrown(() => optIn(flags)) instanceof UsageError);
  }
}
assert.ok(thrown(() => optIn({ inline: true, delegate: true })) instanceof UsageError);

// Preflight: api-key needs the key; overriding credentials are refused in both modes.
for (const env of [{}, { [KEY_VAR]: '' }, { [KEY_VAR]: '  ' }]) {
  const err = thrown(() => preflight('api-key', env, 'linux'));
  assert.ok(err instanceof GpsError);
  assert.match(err.message, /needs ANTHROPIC_API_KEY/);
  assert.match(err.hint, /never reads \.env/);
}
preflight('api-key', { [KEY_VAR]: KEY }, 'linux');
preflight('subscription', {}, 'linux');
for (const name of OVERRIDING_VARS) {
  for (const auth of ['subscription', 'api-key']) {
    const err = thrown(() => preflight(auth, { [KEY_VAR]: KEY, [name]: 'secret-value-123' }, 'linux'));
    assert.ok(err.message.includes(name));
    assert.ok(!`${err.message}${err.hint}`.includes('secret-value-123'));
    assert.ok(!`${err.message}${err.hint}`.includes(KEY));
  }
}
assert.throws(() => preflight('subscription', { anthropic_auth_token: 'x' }, 'win32'), /ANTHROPIC_AUTH_TOKEN/);

// Child environment: a copy; only api-key mode gets the key and the scrub switch.
const parent = { PATH: '/bin', [KEY_VAR]: KEY, GPS_AUTH: 'api-key' };
const before = { ...parent };
assert.deepStrictEqual(childEnv('subscription', parent, 'linux'), { PATH: '/bin' });
assert.deepStrictEqual(childEnv('api-key', parent, 'linux'), { PATH: '/bin', [KEY_VAR]: KEY, [SCRUB_VAR]: '1' });
assert.deepStrictEqual(parent, before, 'the parent environment is untouched');
assert.deepStrictEqual(childEnv('subscription', { Anthropic_Api_Key: KEY, Gps_Auth: 'subscription' }, 'win32'), {});
assert.deepStrictEqual(childEnv('api-key', { anthropic_api_key: KEY }, 'win32'), { [KEY_VAR]: KEY, [SCRUB_VAR]: '1' });
assert.throws(() => childEnv('api-key', {}, 'linux'), /needs ANTHROPIC_API_KEY/);

assert.deepStrictEqual(EXPECTED_SOURCE, { subscription: 'none', 'api-key': 'ANTHROPIC_API_KEY' });

// Redaction.
assert.strictEqual(keyToRedact('api-key', { [KEY_VAR]: ` ${KEY}\n` }, 'linux'), KEY);
assert.strictEqual(keyToRedact('subscription', { [KEY_VAR]: KEY }, 'linux'), '');
assert.strictEqual(redact(`a ${KEY} b ${KEY}`, KEY), 'a [redacted] b [redacted]');
assert.strictEqual(redact('unchanged', ''), 'unchanged');

console.log('lib/headless-auth.test.js: all assertions passed');
