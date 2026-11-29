// tests/headless-run.test.js — headless-run.js (/gps ship --headless) against a stub claude.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const h = require('./helpers');

const KEY = 'sk-ant-api03-SENTINEL-not-a-real-key';
const tools = h.tempProject();
const stub = path.join(tools, 'claude-stub.js');
const seenFile = path.join(tools, 'seen.json');
// Records how it was started, then plays STUB_CASE. It echoes the key it was
// given on every channel, as a careless child could.
fs.writeFileSync(stub, `
const fs = require('fs');
const stdin = fs.readFileSync(0, 'utf8');
const key = process.env.ANTHROPIC_API_KEY || '';
const kind = process.env.STUB_CASE || 'ok';
fs.writeFileSync(${JSON.stringify(seenFile)}, JSON.stringify({
  args: process.argv.slice(2), stdin, hasKey: Boolean(key), gpsAuth: process.env.GPS_AUTH || null,
}));
const say = (event) => process.stdout.write(JSON.stringify(event) + '\\n');
const role = process.argv[process.argv.indexOf('--agent') + 1];
if (kind === 'no-init') process.exit(3);
say({ type: 'system', subtype: 'hook_started' });
say({
  type: 'system', subtype: 'init',
  apiKeySource: kind === 'wrong-source' ? 'apiKeyHelper' : (key ? 'ANTHROPIC_API_KEY' : 'none'),
  permissionMode: kind === 'wrong-mode' ? 'default' : 'auto',
  tools: role.endsWith('implementer') || kind === 'no-limits' ? ['Read', 'Edit', 'Write', 'Bash'] : ['Read', 'Bash'],
});
if (['wrong-source', 'wrong-mode', 'no-limits', 'hang'].includes(kind)) {
  setInterval(() => {}, 1000);
} else {
  say({ type: 'assistant', text: 'my key is ' + key });
  process.stderr.write('debug: ' + key + '\\n');
  if (kind === 'no-result') process.exit(1);
  const final = role.endsWith('reviewer') ? 'REVIEWED — no findings — none' : 'READY — app.js — node app.js passed';
  const base = { type: 'result', subtype: 'success', is_error: false, total_cost_usd: 0.0123, permission_denials: [], result: 'Report ' + key + '\\n' + final };
  if (kind === 'invalid-key') say({ ...base, is_error: true, total_cost_usd: 0, result: 'Invalid API key ' + key });
  else if (kind === 'budget') say({ ...base, subtype: 'error_max_budget_usd', is_error: true, result: undefined });
  else if (kind === 'no-final') say({ ...base, result: 'I did the work.' });
  else if (kind === 'denied') say({ ...base, permission_denials: [{ tool_name: 'Bash' }], result: 'BLOCKED — Bash denied' });
  else say(base);
  process.exitCode = kind === 'invalid-key' || kind === 'budget' ? 1 : 0;
}
`);

const root = h.gitProject();
h.shipReady(root, 'headless', [{ slug: 'toggle', model: 'fast', effort: 'low' }, { slug: 'docs' }]);
const base = h.git(root, 'rev-parse', 'HEAD');
const clean = {
  GPS_CLAUDE_BIN: stub, GPS_AUTH: '', ANTHROPIC_API_KEY: '', ANTHROPIC_AUTH_TOKEN: '', CLAUDE_CODE_USE_BEDROCK: '',
  CLAUDE_CODE_USE_VERTEX: '', CLAUDE_CODE_USE_FOUNDRY: '',
};
const runIt = (args, env = {}) => h.run(root, 'headless-run.js', args, { ...clean, ...env });
const seen = () => JSON.parse(fs.readFileSync(seenFile, 'utf-8'));
const forget = () => fs.rmSync(seenFile, { force: true });
const filesUnder = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
  const full = path.join(dir, e.name);
  if (e.name === '.git') return [];
  return e.isDirectory() ? filesUnder(full) : [full];
});
const assertNoKey = (res) => {
  assert.ok(!`${res.out}${res.err}`.includes(KEY), 'the key is never printed');
  for (const file of filesUnder(root)) assert.ok(!fs.readFileSync(file, 'utf-8').includes(KEY), `${file} holds the key`);
};

// Usage and preconditions: nothing is started.
h.assertFails(runIt([]), 2);
h.assertFails(runIt(['x']), 2, /Invalid ticket number/);
h.assertFails(runIt(['1', '--role', 'scout']), 2, /--role must be one of: implementer, reviewer/);
h.assertFails(runIt(['1', '--role', 'reviewer']), 2, /--base/);
h.assertFails(runIt(['1', '--base', base]), 2, /--base is only used/);
h.assertFails(runIt(['1', '--auth', KEY]), 2, /--auth must be one of: subscription, api-key/);
h.assertFails(runIt(['1', '--max-budget-usd', '0']), 2, /--max-budget-usd must be a positive number/);
h.assertFails(runIt(['1', '--timeout', 'soon']), 2, /--timeout/);
h.assertFails(runIt(['1']), 1, /no workspace yet/);
h.ok(root, 'ticket-start.js', ['1', '--mode', 'delegate']);
h.assertFails(runIt(['1', '--auth', 'api-key']), 1, /needs ANTHROPIC_API_KEY/);
h.assertFails(runIt(['1'], { ANTHROPIC_AUTH_TOKEN: 'x' }), 1, /ANTHROPIC_AUTH_TOKEN is set/);
assert.ok(!fs.existsSync(seenFile), 'claude was not started');

// subscription (default): an ambient key never reaches the child.
let res = runIt(['1'], { ANTHROPIC_API_KEY: KEY });
assert.strictEqual(res.code, 0, res.err);
assert.deepStrictEqual([seen().hasKey, seen().gpsAuth], [false, null]);
assert.match(res.err, /Auth mode: subscription \(Claude Code login; ANTHROPIC_API_KEY is not passed to the child\)/);
assert.match(res.err, /model fast, effort low, spend cap none/);
assert.match(res.out, /Auth mode: subscription \(child reported apiKeySource none\)/);
assert.match(res.out, /Cost: \$0\.0123 \(client-side estimate\)/);
assert.match(res.out, /Permission denials: none/);
assert.match(res.out, /Final line: READY — app\.js/);
assert.match(seen().stdin, /# GPS implementer: ticket 01 \(toggle\)/);
assert.ok(!seen().args.some((a) => a.includes('# GPS')), 'the brief goes on stdin');
assert.ok(seen().args.join(' ').includes('--agent grill-plan-ship:gps-implementer --model haiku --effort low'));
assert.ok(!seen().args.includes('--max-budget-usd'));
assertNoKey(res);

// api-key: only the child gets the key; every echo of it is redacted. GPS_AUTH selects it too.
res = runIt(['1', '--max-budget-usd', '3'], { ANTHROPIC_API_KEY: KEY, GPS_AUTH: 'api-key' });
assert.strictEqual(res.code, 0, res.err);
assert.deepStrictEqual([seen().hasKey, seen().gpsAuth], [true, null]);
assert.ok(!seen().args.join(' ').includes(KEY));
assert.ok(seen().args.join(' ').includes('--max-budget-usd 3'));
assert.match(res.err, /Auth mode: api-key \(billed to Console API credits\)/);
assert.match(res.out, /child reported apiKeySource ANTHROPIC_API_KEY/);
assert.match(res.out, /\[redacted\]/);
assertNoKey(res);
const data = JSON.parse(runIt(['1', '--auth', 'api-key', '--json'], { ANTHROPIC_API_KEY: KEY }).out);
assert.deepStrictEqual([data.auth, data.apiKeySource, data.costUsd, data.permissionDenials], ['api-key', 'ANTHROPIC_API_KEY', 0.0123, []]);
assert.ok(fs.readFileSync(data.logPath, 'utf-8').includes('gps_stderr'));
assert.ok(data.logPath.includes(`${path.sep}headless${path.sep}01-toggle-implementer-`));
assert.ok(!JSON.stringify(data).includes(KEY));

// The flag wins over GPS_AUTH; the configured cap applies and the flag overrides it.
const configFile = path.join(root, '.work', 'gps-config.json');
const projectConfig = fs.readFileSync(configFile, 'utf-8');
fs.writeFileSync(configFile, JSON.stringify({ ...JSON.parse(projectConfig), ship: { maxBudgetUsd: 7 } }));
res = runIt(['1', '--auth', 'subscription'], { ANTHROPIC_API_KEY: KEY, GPS_AUTH: 'api-key' });
assert.strictEqual(seen().hasKey, false);
assert.ok(seen().args.join(' ').includes('--max-budget-usd 7'));
runIt(['1', '--max-budget-usd', '2']);
assert.ok(seen().args.join(' ').includes('--max-budget-usd 2'));
fs.writeFileSync(configFile, projectConfig);

// Reviewer: the reviewer agent and its final line.
res = runIt(['1', '--role', 'reviewer', '--base', base]);
assert.strictEqual(res.code, 0, res.err);
assert.ok(seen().args.includes('grill-plan-ship:gps-reviewer'));
assert.match(res.out, /Final line: REVIEWED — no findings — none/);

// A denial is reported with the next step.
res = runIt(['1'], { STUB_CASE: 'denied' });
assert.strictEqual(res.code, 0);
assert.match(res.out, /Permission denials: 1 \(Bash\)/);
assert.match(res.out, /Next: a permission denial blocks the ticket/);

// Failures never count as success and leak nothing.
for (const [kind, pattern] of [
  ['wrong-source', /credential source "apiKeyHelper", expected "ANTHROPIC_API_KEY"/],
  ['wrong-mode', /permission mode "default"/],
  ['no-init', /never reported how it started \(exit 3\)/],
  ['no-result', /ended without a result/],
  ['invalid-key', /failed \(success\): Invalid API key \[redacted\][\s\S]*cost \$0\.0000/],
  ['budget', /failed \(error_max_budget_usd\)[\s\S]*cost \$0\.0123/],
  ['no-final', /no final implementer line/],
]) {
  forget();
  const failed = runIt(['1', '--auth', 'api-key'], { ANTHROPIC_API_KEY: KEY, STUB_CASE: kind });
  h.assertFails(failed, 1, pattern);
  assert.match(failed.err, /Auth mode api-key/);
  assert.match(failed.err, /Do not retry with another auth mode/);
  assert.strictEqual(seen().hasKey, true);
  assertNoKey(failed);
}
h.assertFails(runIt(['1', '--role', 'reviewer', '--base', base], { STUB_CASE: 'no-limits' }), 1, /tool limits are not in force/);
h.assertFails(runIt(['1', '--timeout', '0.02'], { STUB_CASE: 'hang' }), 1, /did not finish within 0\.02 minutes/);
h.assertFails(runIt(['1'], { GPS_CLAUDE_BIN: path.join(tools, 'nowhere.exe') }), 1, /could not be started/);

// It changes no session state and no tracked file.
const state = fs.readFileSync(h.configPath(root), 'utf-8');
runIt(['1']);
assert.strictEqual(fs.readFileSync(h.configPath(root), 'utf-8'), state);
assert.strictEqual(h.git(root, 'rev-parse', 'HEAD'), base);

h.done('headless-run.test.js');
