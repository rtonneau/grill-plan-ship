// tests/auto-route.test.js — auto-route.js (/gps auto). Routing rules: tests/lib/auto-route.test.js.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const h = require('./helpers');

const root = h.tempProject();
h.ok(root, 'start.js', ['auto-feat']);
const autoEvents = () => h.history(root).filter((e) => e.event === 'auto_started');

// Invalid routes are refused and record nothing.
h.assertFails(h.run(root, 'auto-route.js', ['Finish']), 1, /Unknown target "Finish"/);
h.assertFails(h.run(root, 'auto-route.js', ['ship', 'finish']), 2, /Unexpected argument: finish/);
h.assertFails(h.run(root, 'auto-route.js', ['--delegate', 'ship', 'finish']), 2);
assert.strictEqual(autoEvents().length, 0);

// The whole route from the grill, with no question to ask.
let res = h.ok(root, 'auto-route.js');
assert.match(res.out, /target finish\): write:grill → plan → write:plan → ship → finish/);
let route = h.json(root, 'auto-route.js');
assert.strictEqual(route.target, 'finish');
assert.deepStrictEqual(route.steps, ['write:grill', 'plan', 'write:plan', 'ship', 'finish']);
assert.strictEqual(route.questions, undefined);
assert.deepStrictEqual(autoEvents()[0].detail, { target: 'finish', steps: 'write:grill → plan → write:plan → ship → finish' });

// Target ship chains finish by default; ship.autoFinish false in .work/gps-config.json stops at ship.
const configFile = path.join(root, '.work', 'gps-config.json');
const setAutoFinish = (value) => {
  const cfg = fs.existsSync(configFile) ? JSON.parse(fs.readFileSync(configFile, 'utf8')) : { version: 1 };
  fs.writeFileSync(configFile, JSON.stringify({ ...cfg, ship: { autoFinish: value } }));
};
res = h.ok(root, 'auto-route.js', ['ship']);
assert.match(res.out, /target ship\): write:grill → plan → write:plan → ship → finish/);
assert.match(res.out, /finish follows ship because ship\.autoFinish is on\./);
route = h.json(root, 'auto-route.js', ['ship']);
assert.strictEqual(route.target, 'ship');
assert.deepStrictEqual(route.steps, ['write:grill', 'plan', 'write:plan', 'ship', 'finish']);
assert.strictEqual(autoEvents().pop().detail.steps, 'write:grill → plan → write:plan → ship → finish');
setAutoFinish(false);
res = h.ok(root, 'auto-route.js', ['ship']);
assert.match(res.out, /target ship\): write:grill → plan → write:plan → ship$/m);
assert.doesNotMatch(res.out, /finish follows ship/);
assert.deepStrictEqual(h.json(root, 'auto-route.js', ['ship']).steps, ['write:grill', 'plan', 'write:plan', 'ship']);
assert.deepStrictEqual(h.json(root, 'auto-route.js').steps, ['write:grill', 'plan', 'write:plan', 'ship', 'finish']);
setAutoFinish(true);
assert.deepStrictEqual(h.json(root, 'auto-route.js', ['ship']).steps, ['write:grill', 'plan', 'write:plan', 'ship', 'finish']);

// --delegate presets the ship mode, wherever it sits among the arguments.
route = h.json(root, 'auto-route.js', ['ship', '--delegate']);
assert.strictEqual(route.shipMode, 'delegate');
assert.strictEqual(autoEvents().pop().detail.shipMode, 'delegate');
assert.match(h.ok(root, 'auto-route.js', ['--delegate', 'ship']).out, /Ship mode: delegate \(preset\)\./);
assert.strictEqual(h.json(root, 'auto-route.js', ['--inline']).shipMode, 'inline');
h.assertFails(h.run(root, 'auto-route.js', ['--inline', '--delegate']), 2, /not both/);

// No ship step: --delegate is ignored with a warning.
res = h.ok(root, 'auto-route.js', ['--delegate', 'plan']);
assert.match(res.err, /⚠️ {2}--delegate ignored/);
assert.strictEqual(h.json(root, 'auto-route.js', ['--delegate', 'plan']).shipMode, undefined);

// --review reaches the finish step only; a route without finish warns and drops it.
route = h.json(root, 'auto-route.js', ['--review']);
assert.strictEqual(route.review, true);
assert.strictEqual(autoEvents().pop().detail.review, true);
assert.match(h.ok(root, 'auto-route.js', ['finish', '--review']).out, /Branch review: requested/);
assert.strictEqual(h.json(root, 'auto-route.js').review, undefined, 'a plain auto never reviews the branch');
// Without --review a route with finish prints the branch policy (typed included); a route without finish prints none.
res = h.ok(root, 'auto-route.js');
assert.match(res.out, /^Branch review: typed$/m);
assert.strictEqual(h.json(root, 'auto-route.js').branchReview, 'typed');
assert.strictEqual(h.json(root, 'auto-route.js', ['--review']).branchReview, 'requested');
assert.doesNotMatch(h.ok(root, 'auto-route.js', ['plan']).out, /Branch review/);
assert.strictEqual(h.json(root, 'auto-route.js', ['plan']).branchReview, undefined);
{
  const file = path.join(root, '.work', 'gps-config.json');
  const base = JSON.parse(fs.readFileSync(file, 'utf-8'));
  fs.writeFileSync(file, JSON.stringify({ ...base, review: { branch: 'risk' } }));
  assert.match(h.ok(root, 'auto-route.js').out, /^Branch review: risk$/m);
  assert.strictEqual(h.json(root, 'auto-route.js', ['ship']).branchReview, 'risk', 'a chained finish carries it');
  assert.match(h.ok(root, 'auto-route.js', ['--review']).out, /^Branch review: requested; finish runs it/m, 'a typed --review wins over the policy');
  fs.writeFileSync(file, JSON.stringify(base));
}
res = h.ok(root, 'auto-route.js', ['plan', '--review']);
assert.match(res.err, /⚠️ {2}--review ignored/);
assert.doesNotMatch(res.out, /Branch review/);
assert.strictEqual(autoEvents().pop().detail.review, undefined);

res = h.ok(root, 'auto-route.js', ['plan', '--headless']);
assert.match(res.err, /--headless ignored: this route has no ship step/);
assert.doesNotMatch(res.out, /Headless/);

// Later phases start later; a finished session is refused.
h.writeGrill(root);
assert.deepStrictEqual(h.json(root, 'auto-route.js').steps, ['plan', 'write:plan', 'ship', 'finish']);
h.ok(root, 'finish.js');
h.ok(root, 'start.js', ['next']);
h.writeGrill(root);
h.writePlan(root, ['a']);
assert.deepStrictEqual(h.json(root, 'auto-route.js').steps, ['ship', 'finish']);
h.assertFails(h.run(root, 'auto-route.js', ['plan']), 1, /Target "plan" is already done/);

// --headless and --auth reach the ship step as typed; the environment is not read here.
{
  const clean = { GPS_AUTH: '', ANTHROPIC_API_KEY: '' };
  const routed = h.ok(root, 'auto-route.js', ['--auth', 'api-key'], clean);
  assert.match(routed.out, /Headless ship: requested; pass --auth api-key to ticket-queue\.js\./);
  assert.strictEqual(autoEvents().pop().detail.headless, '--auth api-key');
  assert.deepStrictEqual(h.json(root, 'auto-route.js', ['--headless', '--auth', 'subscription'], clean).headless, { flags: '--headless --auth subscription' });
  const without = h.ok(root, 'auto-route.js', [], { GPS_AUTH: 'api-key' });
  assert.doesNotMatch(without.out, /Headless/);
  const recorded = autoEvents().length;
  h.assertFails(h.run(root, 'auto-route.js', ['--inline', '--headless'], clean), 2, /--inline cannot be combined/);
  h.assertFails(h.run(root, 'auto-route.js', ['--delegate', '--auth', 'api-key'], clean), 2, /cannot be combined/);
  h.assertFails(h.run(root, 'auto-route.js', ['--auth', 'nope'], clean), 2, /--auth must be one of/);
  assert.strictEqual(autoEvents().length, recorded);
}

h.done('auto-route.test.js');
