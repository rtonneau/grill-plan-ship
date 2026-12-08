// tests/ticket-queue.test.js — ticket-queue.js (/gps ship: the queue and model hints)
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const h = require('./helpers');

// Headless opt-in comes from the environment too: keep the caller's out.
for (const name of ['GPS_AUTH', 'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX', 'CLAUDE_CODE_USE_FOUNDRY']) delete process.env[name];

const root = h.gitProject();
h.ok(root, 'start.js', ['queue']);

// Refused until the plan is written.
h.assertFails(h.run(root, 'ticket-queue.js'), 1, /grill phase is not written/);
h.writeGrill(root);
h.ok(root, 'plan.js');
h.assertFails(h.run(root, 'ticket-queue.js'), 1, /\/gps write/);
const prep = h.json(root, 'write-prepare.js');
fs.writeFileSync(prep.payloadPath, h.planPayload(prep, [{ slug: 'toggle', model: 'fast' }, { slug: 'persist', model: 'heavy' }, { slug: 'docs' }]));
h.ok(root, 'write-apply.js');

// Text: one line per ticket with its hints, and the next pending one.
let res = h.ok(root, 'ticket-queue.js');
assert.match(res.out, /0\/3 done/);
assert.match(res.out, /- 01 toggle — pending — model fast, effort inherit/);
assert.match(res.out, /Next pending: 01 toggle/);

// The ticket policy is printed while tickets are pending; the branch policy only once all are done.
assert.match(res.out, /^Ticket review: risk$/m);
assert.doesNotMatch(res.out, /Branch review/);
assert.deepStrictEqual(h.json(root, 'ticket-queue.js').review, { ticket: 'risk' });

// No ship mode recorded yet: no "Last ship mode" line.
assert.doesNotMatch(res.out, /Last ship mode/);
assert.strictEqual(h.json(root, 'ticket-queue.js').shipMode, null);

// JSON: the full queue.
let data = h.json(root, 'ticket-queue.js');
assert.deepStrictEqual(data.tickets.map((t) => [t.num, t.slug, t.model, t.done]),
  [['01', 'toggle', 'fast', false], ['02', 'persist', 'heavy', false], ['03', 'docs', 'inherit', false]]);
assert.strictEqual(data.nextPending.slug, 'toggle');

// A hand-edited unknown model warns and counts as inherit; a badly named file is skipped.
const ticketsDir = path.join(h.sessionDir(root), '02-plan', 'tickets');
const persist = path.join(ticketsDir, '02-persist.md');
fs.writeFileSync(persist, fs.readFileSync(persist, 'utf-8').replace('**Model:** heavy', '**Model:** mediumm'));
fs.writeFileSync(path.join(ticketsDir, 'notes.md'), 'stray');
res = h.ok(root, 'ticket-queue.js');
assert.match(res.err, /⚠️ {2}Ticket 02-persist: unknown model "mediumm", using inherit/);
assert.match(res.err, /⚠️ {2}Skipped notes\.md/);
assert.match(res.out, /02 persist — pending — model inherit/);

// The mode ticket-start.js recorded is reported back.
h.ok(root, 'ticket-start.js', ['--mode', 'subagent']);
assert.match(h.ok(root, 'ticket-queue.js').out, /3 done\.\nLast ship mode: delegate\n/);
assert.strictEqual(h.json(root, 'ticket-queue.js').shipMode, 'delegate');
// A pre-3.0 session keeps working: its stored mode reads as delegate, and the read rewrites nothing.
for (const legacy of ['subagent', 'subagent+inline']) {
  const cfgPath = path.join(h.sessionDir(root), '.session-config.json');
  fs.writeFileSync(cfgPath, JSON.stringify({ ...JSON.parse(fs.readFileSync(cfgPath, 'utf-8')), ship_mode: legacy }));
  assert.strictEqual(h.json(root, 'ticket-queue.js').shipMode, 'delegate');
  assert.strictEqual(h.readConfig(root).ship_mode, legacy);
}

// All done points at /gps finish.
h.completeTicket(root, 1, 'toggle');
data = h.json(root, 'ticket-queue.js');
assert.strictEqual(data.nextPending.slug, 'persist');
h.completeTicket(root, 2, 'persist');
h.completeTicket(root, 3, 'docs');
assert.match(h.ok(root, 'ticket-queue.js').out, /3\/3 done[\s\S]*All tickets are done\. Next: \/gps finish/);
assert.strictEqual(h.json(root, 'ticket-queue.js').nextPending, null);

// The review policy is printed as the agent acts on it: the ticket line always, the branch line once all is done.
{
  const configFile = path.join(root, '.work', 'gps-config.json');
  const base = JSON.parse(fs.readFileSync(configFile, 'utf-8'));
  const set = (review) => fs.writeFileSync(configFile, JSON.stringify({ ...base, review }));
  const done = h.ok(root, 'ticket-queue.js').out;
  assert.match(done, /^Ticket review: risk$/m);
  assert.match(done, /^Branch review: typed\nAll tickets are done\./m, 'typed is printed too, right before the next step');
  assert.deepStrictEqual(h.json(root, 'ticket-queue.js').review, { ticket: 'risk', branch: 'typed' });
  set({ ticket: 'strict', branch: 'always' });
  assert.match(h.ok(root, 'ticket-queue.js').out, /^Ticket review: strict$/m);
  assert.match(h.ok(root, 'ticket-queue.js').out, /^Branch review: always$/m);
  assert.deepStrictEqual(h.json(root, 'ticket-queue.js').review, { ticket: 'strict', branch: 'always' });
  fs.writeFileSync(configFile, JSON.stringify(base));
}

// Read-only, takes no arguments.
h.assertFails(h.run(root, 'ticket-queue.js', ['1']), 2);

{
  // Effort hints: shown with the model; a hand-edited max warns with the reason and runs as inherit.
  const r = h.gitProject();
  h.shipReady(r, 'effort', [{ slug: 'a', model: 'medium', effort: 'high' }, { slug: 'b', effort: 'low' }]);
  let out = h.ok(r, 'ticket-queue.js');
  assert.match(out.out, /- 01 a — pending — model medium, effort high/);
  assert.match(out.out, /- 02 b — pending — model inherit, effort low/);
  assert.deepStrictEqual(h.json(r, 'ticket-queue.js').tickets.map((t) => [t.effort, t.effortInvalid]), [['high', null], ['low', null]]);
  const b = path.join(h.sessionDir(r), '02-plan', 'tickets', '02-b.md');
  fs.writeFileSync(b, fs.readFileSync(b, 'utf-8').replace('**Effort:** low', '**Effort:** max'));
  out = h.ok(r, 'ticket-queue.js');
  assert.match(out.err, /Ticket 02-b: unknown effort "max", using inherit \(gps effort hints stop at xhigh/);
  assert.match(out.out, /- 02 b — pending — model inherit, effort inherit/);
}

// Headless opt-in (decision 0020). Without it nothing changes, whatever key is around.
{
  const KEY = 'sk-ant-api03-SENTINEL-not-a-real-key';
  const queue = (args = [], env = {}) => h.run(root, 'ticket-queue.js', args, env);
  const plain = queue();
  assert.strictEqual(plain.code, 0, plain.err);
  for (const [args, env] of [
    [[], { ANTHROPIC_API_KEY: KEY }], [[], { GPS_AUTH: 'subscription', ANTHROPIC_AUTH_TOKEN: 'x' }],
    [['--host', 'claude'], {}], [['--host', 'codex'], {}], [['--inline'], {}], [['--delegate'], {}],
  ]) {
    const same = queue(args, env);
    assert.deepStrictEqual([same.code, same.out, same.err], [0, plain.out, plain.err], args.join(' '));
  }
  assert.ok(!('headless' in h.json(root, 'ticket-queue.js', [], { ANTHROPIC_API_KEY: KEY })));

  assert.match(queue(['--headless']).out, /Headless ship: auth mode subscription\. Run each ticket with headless-run\.js --auth subscription/);
  for (const [args, env] of [[['--auth', 'api-key'], {}], [[], { GPS_AUTH: 'api-key' }]]) {
    const on = queue(args, { ...env, ANTHROPIC_API_KEY: KEY });
    assert.match(on.out, /Headless ship: auth mode api-key\./);
    assert.ok(!(on.out + on.err).includes(KEY));
    h.assertFails(queue(args, env), 1, /needs ANTHROPIC_API_KEY/);
    h.assertFails(queue([...args, '--host', 'codex'], { ...env, ANTHROPIC_API_KEY: KEY }), 1, /not supported on Codex/);
  }
  assert.deepStrictEqual(h.json(root, 'ticket-queue.js', ['--headless']).headless, { auth: 'subscription' });
  h.assertFails(queue(['--headless'], { CLAUDE_CODE_USE_BEDROCK: '1' }), 1, /CLAUDE_CODE_USE_BEDROCK is set/);
  const typed = queue(['--inline'], { GPS_AUTH: 'api-key' });
  assert.deepStrictEqual([typed.code, typed.out], [0, plain.out]);
  assert.match(typed.err, /GPS_AUTH=api-key ignored: the typed --inline wins/);
  h.assertFails(queue(['--inline', '--headless']), 2, /--inline cannot be combined/);
  h.assertFails(queue(['--delegate', '--auth', 'subscription']), 2, /--delegate cannot be combined/);
  h.assertFails(queue(['--auth', 'oauth']), 2, /--auth must be one of/);
  h.assertFails(queue([], { GPS_AUTH: 'yes' }), 2, /GPS_AUTH must be one of/);
  h.assertFails(queue(['--host', 'other']), 2, /--host/);
}

h.done('ticket-queue.test.js');
