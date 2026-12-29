// tests/spec.test.js: spec.js list, on, validate, coverage, baseline, map and report.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const h = require('./helpers');

const SPEC = (title, scenario = 'Valid login') => `# ${title}

## Purpose

Let people sign in.

## Requirements

### Requirement: Sign in
The system SHALL accept valid credentials.

#### Scenario: ${scenario}
- WHEN the user gives valid credentials
- THEN the user is signed in
`;
const write = (root, rel, text) => {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), text);
};
const payload = (root, text) => {
  const file = path.join(root, '.scratch', 'spec-baseline.md');
  write(root, '.scratch/spec-baseline.md', text);
  return file;
};

// list: off, then on; on is idempotent and creates a committable .gitkeep.
{
  const root = h.gitProject('gps-spec-list-');
  const off = h.ok(root, 'spec.js');
  assert.match(off.out, /Spec mode is off[\s\S]*Next: \/gps spec on/);
  assert.deepStrictEqual(h.json(root, 'spec.js', ['list']), { enabled: false, capabilities: [] });

  assert.match(h.ok(root, 'spec.js', ['on']).out, /Spec mode on/);
  assert.ok(fs.existsSync(path.join(root, '.work', 'specs', '.gitkeep')));
  assert.match(h.ok(root, 'spec.js', ['on']).out, /already on/);
  assert.strictEqual(h.json(root, 'spec.js', ['on']).created, false);

  // traced and untraced scenarios, matched by a tracked file outside .work/.
  write(root, '.work/specs/auth/spec.md', SPEC('Auth').replace('#### Scenario: Valid login', '#### Scenario: Valid login\n- WHEN a\n- THEN b\n\n#### Scenario: Bad password'));
  write(root, 'auth.test.js', '// scenario: auth/Valid login\n');
  write(root, 'other.js', '// scenario: auth/Bad password extra\n');
  h.git(root, 'add', 'auth.test.js', 'other.js');
  h.git(root, 'commit', '-q', '-m', 'tests');
  const data = h.json(root, 'spec.js');
  assert.strictEqual(data.capabilities[0].requirements, 1);
  assert.deepStrictEqual(data.capabilities[0].scenarios, [{ name: 'Valid login', traced: true }, { name: 'Bad password', traced: false }]);
  const text = h.ok(root, 'spec.js').out;
  assert.match(text, /- auth: 1 requirements, 2 scenarios \(1 traced, 0 trace gap, 1 untraced\)/);
  assert.match(text, /traced: Valid login/);
  assert.match(text, /untraced: Bad password/);

  // trace gaps: an untraced scenario with an entry is a gap; a traced or unknown one is warned by validate.
  assert.strictEqual(h.ok(root, 'spec.js', ['validate']).err, '');
  write(root, '.work/specs/TRACE-GAPS.md', '- auth/Bad password — window — a screenshot\r\n- auth/Valid login — lab — a bench\r\n- auth/Gone — lab — nothing\r\n');
  assert.deepStrictEqual(h.json(root, 'spec.js').capabilities[0].scenarios, [
    { name: 'Valid login', traced: true },
    { name: 'Bad password', traced: false, gap: { reason: 'window', evidence: 'a screenshot' } },
  ]);
  const gapText = h.ok(root, 'spec.js').out;
  assert.match(gapText, /2 scenarios \(1 traced, 1 trace gap, 0 untraced\)/);
  assert.match(gapText, /trace gap: Bad password/);
  const warned = h.ok(root, 'spec.js', ['validate']);
  assert.match(warned.err, /"auth\/Valid login" is traced now/);
  assert.match(warned.err, /"auth\/Gone" names no scenario/);
  assert.doesNotMatch(warned.err, /Bad password/);
  fs.rmSync(path.join(root, '.work', 'specs', 'TRACE-GAPS.md'));

  // validate: clean, then a broken living spec exits 1 with the errors.
  assert.match(h.ok(root, 'spec.js', ['validate']).out, /1 living spec valid/);
  write(root, '.work/specs/broken/spec.md', '# Broken\n\n## Purpose\n\nx\n\n## Requirements\n\n### Requirement: R\nNo keyword.\n');
  const bad = h.run(root, 'spec.js', ['validate']);
  h.assertFails(bad, 1, /broken: requirement "R": the text needs SHALL or MUST/);
  assert.match(bad.err, /no scenario/);
}

// coverage and validate --session over a session delta.
{
  const root = h.gitProject('gps-spec-cov-');
  h.shipReady(root, 'cov', [
    { slug: 'a', body: '**Acceptance Criteria:**\n- [ ] Covers `auth/Lockout after three tries`\n\n**Notes:**\n\nSee also auth/Other.' },
    { slug: 'b' },
  ]);
  h.ok(root, 'spec.js', ['on']);
  write(root, '.work/specs/auth/spec.md', SPEC('Auth'));
  assert.match(h.ok(root, 'spec.js', ['coverage']).out, /no spec delta/);
  const delta = (name) => `## MODIFIED Requirements\n\n### Requirement: Sign in\nThe system SHALL accept valid credentials.\n\n#### Scenario: ${name}\n- WHEN w\n- THEN t\n\n#### Scenario: Other\n- WHEN w\n- THEN t\n`;
  write(h.sessionDir(root), '01-grill/spec/auth.md', delta('Lockout after three tries'));
  const res = h.run(root, 'spec.js', ['coverage']);
  h.assertFails(res, 1, /auth\/Other: NOT NAMED/);
  assert.match(res.err, /auth\/Lockout after three tries: ticket 01 \(pending\)/);
  assert.match(h.ok(root, 'spec.js', ['validate', '--session']).out, /1 session delta valid/);

  write(h.sessionDir(root), '01-grill/spec/auth.md', '## MODIFIED Requirements\n\n### Requirement: Nope\nThe system SHALL x.\n\n#### Scenario: S\n- WHEN w\n- THEN t\n');
  h.assertFails(h.run(root, 'spec.js', ['validate', '--session']), 1, /delta auth: MODIFIED "Nope": no such requirement/);
}

// baseline: writes and commits only its files; refuses existing and delta syntax.
{
  const root = h.gitProject('gps-spec-base-');
  write(root, '.work/gps-config.json', '{}\n');
  write(root, 'unrelated.js', 'x\n');
  h.git(root, 'add', 'unrelated.js'); // staged but not baseline's
  const good = payload(root, `--- spec: auth ---\n${SPEC('Auth')}\n--- spec: billing ---\n${SPEC('Billing')}`);

  const result = h.json(root, 'spec.js', ['baseline', '--from', good]);
  assert.deepStrictEqual(result.capabilities, ['auth', 'billing']);
  assert.deepStrictEqual(h.git(root, 'show', '--name-only', '--format=%s', 'HEAD').split('\n').filter(Boolean),
    ['chore(gps): spec baseline auth billing', '.work/specs/auth/spec.md', '.work/specs/billing/spec.md']);
  assert.match(h.git(root, 'status', '--porcelain'), /A  unrelated\.js/);
  assert.match(h.git(root, 'status', '--porcelain'), /\?\? \.work\/gps-config\.json/);
  assert.strictEqual(h.json(root, 'spec.js').capabilities.length, 2);

  // An existing capability refuses the whole payload: nothing new written.
  const again = payload(root, `--- spec: auth ---\n${SPEC('Auth')}\n--- spec: shipping ---\n${SPEC('Shipping')}`);
  h.assertFails(h.run(root, 'spec.js', ['baseline', '--from', again]), 1, /auth: a living spec already exists/);
  assert.ok(!fs.existsSync(path.join(root, '.work', 'specs', 'shipping')));

  // Delta syntax is refused with its own message; invalid specs list their errors.
  const delta = payload(root, '--- spec: cart ---\n# Cart\n\n## Purpose\n\nx\n\n## ADDED Requirements\n\n### Requirement: R\nIt SHALL.\n\n#### Scenario: S\n- WHEN w\n- THEN t\n');
  h.assertFails(h.run(root, 'spec.js', ['baseline', '--from', delta]), 1, /cart: delta syntax/);
  const invalid = payload(root, '--- spec: cart ---\n# Cart\n');
  const bad = h.run(root, 'spec.js', ['baseline', '--from', invalid]);
  h.assertFails(bad, 1, /Nothing was written/);
  assert.match(bad.err, /cart: missing "## Purpose"/);
  assert.ok(!fs.existsSync(path.join(root, '.work', 'specs', 'cart')));

  h.assertFails(h.run(root, 'spec.js', ['baseline']), 2);
  h.assertFails(h.run(root, 'spec.js', ['baseline', '--from', path.join(root, 'missing.md')]), 1, /Cannot read the payload/);
  h.assertFails(h.run(root, 'spec.js', ['bogus']), 2, /Unknown spec command/);
}

// baseline with the AIDB link: the specs are sent without a session and AIDB's
// event files and changed format file go into the baseline commit; a failed send or the link off changes nothing else.
{
  const project = (enabled) => {
    const root = h.gitProject('gps-spec-base-aidb-');
    write(root, '.gitignore', '.scratch/\n*.log\n');
    write(root, '.work/gps-config.json', `${JSON.stringify({ aidb: { enabled } })}\n`);
    write(root, '.work/aidb/format', '1\n');
    h.git(root, 'add', '.gitignore', '.work/gps-config.json', '.work/aidb/format');
    h.git(root, 'commit', '-q', '-m', 'config');
    // As AIDB does when it first stores a requirement.
    write(root, '.work/aidb/format', '2\n');
    return root;
  };
  const run = (root, extra = {}) => h.ok(root, 'spec.js', ['baseline', '--from', payload(root, `--- spec: auth ---\n${SPEC('Auth')}`)], {
    GPS_AIDB_BIN: path.join(__dirname, 'fixtures', 'aidb-stub.js'), AIDB_STUB_LOG: path.join(root, 'aidb.log'), AIDB_STUB_EVENTS: '1', ...extra,
  });
  const committed = (root) => h.git(root, 'show', '--name-only', '--format=', 'HEAD').split('\n').filter(Boolean);

  const linked = project(true);
  run(linked);
  const call = JSON.parse(fs.readFileSync(path.join(linked, 'aidb.log'), 'utf-8'));
  assert.deepStrictEqual(call.args, ['gps', 'record-specs']);
  assert.ok(!('session' in JSON.parse(call.stdin)));
  const files = committed(linked);
  assert.strictEqual(files.length, 3);
  assert.match(files[0], /^\.work\/aidb\/events\//);
  assert.deepStrictEqual(files.slice(1), ['.work/aidb/format', '.work/specs/auth/spec.md']);
  assert.strictEqual(h.git(linked, 'status', '--porcelain'), '');

  const failing = project(true);
  assert.match(run(failing, { AIDB_STUB_FAIL: '1' }).err, /Specs not stored in AIDB: aidb stub: forced failure/);
  assert.deepStrictEqual(committed(failing), ['.work/aidb/format', '.work/specs/auth/spec.md']);

  const off = project(false);
  run(off);
  assert.ok(!fs.existsSync(path.join(off, 'aidb.log')), 'link off: no aidb process');
  assert.deepStrictEqual(committed(off), ['.work/specs/auth/spec.md']);
  assert.match(h.git(off, 'status', '--porcelain'), /M \.work\/aidb\/format/, 'link off: left alone');
}

// amend: replaces or adds the session's delta; refuses without a grill, an invalid delta, a finished session.
{
  const root = h.gitProject('gps-spec-amend-');
  h.ok(root, 'spec.js', ['on']);
  write(root, '.work/specs/auth/spec.md', SPEC('Auth'));
  h.ok(root, 'start.js', ['amended']);
  const file = path.join(root, '.scratch', 'delta.md');
  const delta = (name) => `## MODIFIED Requirements\n\n### Requirement: Sign in\nThe system SHALL accept valid credentials.\n\n#### Scenario: ${name}\n- WHEN w\n- THEN t\n`;
  write(root, '.scratch/delta.md', delta('First'));
  h.assertFails(h.run(root, 'spec.js', ['amend', 'auth', '--from', file]), 1, /no saved grill yet/);

  // Save the grill with a delta for auth (spec mode asks for one on Standard work).
  const prep = h.json(root, 'write-prepare.js');
  fs.writeFileSync(prep.payloadPath, `**Size:** Standard\n\n${prep.sections.map((x) => `## ${x}\n\n${x} content.\n`).join('\n')}\n--- spec: auth ---\n${delta('Original')}`);
  h.ok(root, 'write-apply.js');
  const deltaFile = path.join(h.sessionDir(root), '01-grill', 'spec', 'auth.md');
  assert.match(fs.readFileSync(deltaFile, 'utf-8'), /Scenario: Original/);

  // Replaced after validation, and recorded.
  const res = h.json(root, 'spec.js', ['amend', 'auth', '--from', file]);
  assert.strictEqual(res.replaced, true);
  assert.match(fs.readFileSync(deltaFile, 'utf-8'), /Scenario: First/);
  assert.doesNotMatch(fs.readFileSync(deltaFile, 'utf-8'), /Original/);
  const event = h.history(root).pop();
  assert.deepStrictEqual([event.event, event.files, event.detail], ['spec_amended', ['01-grill/spec/auth.md'], { capability: 'auth', replaced: true }]);

  // A capability the session had no delta for is added; an invalid delta writes nothing.
  write(root, '.scratch/new.md', '## Purpose\n\nShop.\n\n## ADDED Requirements\n\n### Requirement: Add\nThe cart SHALL hold items.\n\n#### Scenario: Add item\n- WHEN w\n- THEN t\n');
  assert.strictEqual(h.json(root, 'spec.js', ['amend', 'cart', '--from', path.join(root, '.scratch', 'new.md')]).replaced, false);
  assert.ok(fs.existsSync(path.join(h.sessionDir(root), '01-grill', 'spec', 'cart.md')));
  write(root, '.scratch/bad.md', '## MODIFIED Requirements\n\n### Requirement: Nope\nThe system SHALL x.\n\n#### Scenario: S\n- WHEN w\n- THEN t\n');
  h.assertFails(h.run(root, 'spec.js', ['amend', 'auth', '--from', path.join(root, '.scratch', 'bad.md')]), 1, /MODIFIED "Nope": no such requirement/);
  assert.match(fs.readFileSync(deltaFile, 'utf-8'), /Scenario: First/);

  // Usage errors and a finished session.
  h.assertFails(h.run(root, 'spec.js', ['amend', 'auth']), 2);
  h.assertFails(h.run(root, 'spec.js', ['amend', '--from', file]), 2);
  h.assertFails(h.run(root, 'spec.js', ['amend', 'Bad_Name', '--from', file]), 2);
  h.assertFails(h.run(root, 'spec.js', ['list', 'extra']), 2);
  h.assertFails(h.run(root, 'spec.js', ['amend', 'auth', '--from', path.join(root, 'missing.md')]), 1, /Cannot read/);
  const config = h.readConfig(root);
  config.finished_at = new Date().toISOString(); // simulates a finished session; finish itself is covered elsewhere
  fs.writeFileSync(h.configPath(root), JSON.stringify(config));
  h.assertFails(h.run(root, 'spec.js', ['amend', 'auth', '--from', file]), 1, /already finished/);
}

// map: signals only, no writes, works with spec mode off and no seeds/Ideas.
{
  const root = h.gitProject('gps-spec-map-');
  write(root, 'src/a/x.js', 'x\n');
  write(root, 'src/a/x.test.js', 'x\n');
  write(root, 'top.js', 'x\n');
  write(root, '.work/idea/open.md', '---\nstatus: open\n---\n');
  write(root, '.work/idea/done.md', '---\nstatus: dropped\n---\n');
  write(root, '.work/idea/global/g.md', '---\nstatus: open\n---\n');
  write(root, '.work/sessions/.pending-seeds.json', '{"s-one":{},"s-two":{}}');
  h.git(root, 'add', '.');
  h.git(root, 'commit', '-q', '-m', 'files');
  const before = h.git(root, 'status', '--porcelain');
  const data = h.json(root, 'spec.js', ['map']);
  assert.deepStrictEqual(data.capabilities, []);
  const byDir = Object.fromEntries(data.areas.map((a) => [a.dir, a]));
  assert.deepStrictEqual(Object.keys(byDir).sort(), ['.', 'src/a']);
  assert.deepStrictEqual(byDir['src/a'], { dir: 'src/a', files: 2, testFiles: 1, commits: 1 });
  assert.ok(byDir['.'].files >= 1, 'root files count under .');
  assert.deepStrictEqual(data.seeds, ['s-one', 's-two']);
  assert.deepStrictEqual(data.ideas, ['open']);
  assert.match(h.ok(root, 'spec.js', ['map']).out, /Next: explore/);

  write(root, '.work/specs/auth/spec.md', SPEC('Auth'));
  const withSpec = h.json(root, 'spec.js', ['map']);
  assert.strictEqual(withSpec.capabilities[0].capability, 'auth');
  assert.strictEqual(withSpec.capabilities[0].requirements, 1);
  assert.strictEqual(withSpec.capabilities[0].purpose, 'Let people sign in.');
  fs.rmSync(path.join(root, '.work', 'specs'), { recursive: true });
  assert.strictEqual(h.git(root, 'status', '--porcelain'), before, 'map writes nothing');

  // a seeds file that is not an object is left untouched; no seeds, no Ideas: empty lists.
  write(root, '.work/sessions/.pending-seeds.json', '[1]');
  assert.deepStrictEqual(h.json(root, 'spec.js', ['map']).seeds, []);
  assert.strictEqual(fs.readFileSync(path.join(root, '.work/sessions/.pending-seeds.json'), 'utf-8'), '[1]');
  const bare = h.json(h.gitProject('gps-spec-map-bare-'), 'spec.js', ['map']);
  assert.deepStrictEqual([bare.seeds, bare.ideas, bare.capabilities], [[], [], []]);

  h.assertFails(h.run(root, 'spec.js', ['map', 'extra']), 2, /takes no argument/);
  h.assertFails(h.run(root, 'spec.js', ['map', '--session']), 2, /--session only goes with validate/);
}

// map --from: validates everything first, orders the rows, saves MAP.md only with spec mode on.
{
  const root = h.gitProject('gps-spec-map-save-');
  const outside = h.tempProject();
  const entries = (rows, direction = 'auth first') => {
    const file = path.join(outside, 'entries.json');
    fs.writeFileSync(file, JSON.stringify({ direction, rows }));
    return file;
  };
  const row = (slug, status, strength, extra = {}) => ({ slug, status, strength, purpose: `${slug} purpose`, files: [`src/${slug}`], requirements: 1, ...extra });

  // spec mode off: printed, not saved, no .work/specs/.
  const off = h.ok(root, 'spec.js', ['map', '--from', entries([row('billing', 'unspecced', 'Strong')])]);
  assert.match(off.out, /\/gps spec baseline billing \(src\/billing\)[\s\S]*not saved[\s\S]*Next: \/gps spec on/);
  assert.ok(!fs.existsSync(path.join(root, '.work', 'specs')));
  h.assertFails(h.run(root, 'spec.js', ['map', '--from', entries([row('auth', 'specced', 'Strong')])]), 1, /no living spec auth/);

  h.ok(root, 'spec.js', ['on']);
  write(root, '.work/specs/auth/spec.md', SPEC('Auth'));
  write(root, '.work/specs/mid/spec.md', SPEC('Mid'));
  write(root, '.work/specs/MAP.md', 'old\n');
  h.git(root, 'add', '.');
  h.git(root, 'commit', '-q', '-m', 'specs');
  const before = h.git(root, 'status', '--porcelain');

  // every problem listed, nothing written.
  const bad = h.run(root, 'spec.js', ['map', '--from', entries([
    row('Bad Slug', 'specced', 'Strong'), row('a', 'partial', 'Strong'), row('a', 'unspecced', 'Nope'),
    row('auth', 'unspecced', 'Strong'), row('ghost', 'partial', 'Strong', { gap: 'x' }), row('n', 'unspecced', 'Strong', { files: [], requirements: -1 }),
  ])]);
  h.assertFails(bad, 1, /slug must be[\s\S]*a partial row needs[\s\S]*duplicate slug[\s\S]*strength must be[\s\S]*unspecced but a living spec auth exists[\s\S]*no living spec ghost[\s\S]*files must be[\s\S]*requirements must be/);
  assert.strictEqual(h.git(root, 'status', '--porcelain'), before);
  assert.ok(fs.readFileSync(path.join(root, '.work/specs/MAP.md'), 'utf-8') === 'old\n');
  h.assertFails(h.run(root, 'spec.js', ['map', '--from', path.join(root, 'nope.json')]), 1, /Cannot read the map entries/);

  // ordered by strength, specced after the others of equal strength; saved and committed alone.
  write(root, 'unrelated.txt', 'dirty\n');
  const good = entries([
    row('zeta', 'unspecced', 'Speculative'), row('auth', 'specced', 'Strong'), row('beta', 'unspecced', 'Strong'),
    row('mid', 'partial', 'Worth exploring', { gap: 'no lockout' }),
  ]);
  const out = h.ok(root, 'spec.js', ['map', '--from', good]).out;
  const order = ['beta', 'auth', 'mid', 'zeta'].map((s) => out.indexOf(`| ${s} |`));
  assert.ok(order.every((n, i) => n >= 0 && (i === 0 || n > order[i - 1])), 'strength order');
  assert.match(out, /`\/gps start mid`/);
  const map = fs.readFileSync(path.join(root, '.work/specs/MAP.md'), 'utf-8');
  assert.match(map, /^Date: \d{4}-\d\d-\d\d$/m);
  assert.match(map, /^Commit: [0-9a-f]{40}$/m);
  assert.match(map, /^Direction: auth first$/m);
  assert.strictEqual(h.git(root, 'log', '-1', '--format=%s'), 'chore(gps): spec map');
  assert.deepStrictEqual(h.git(root, 'show', '--name-only', '--format=', 'HEAD').split('\n'), ['.work/specs/MAP.md']);

  // a second run replaces it; list shows the stamp, MAP.md is no capability, an unknown commit shows the date alone.
  h.ok(root, 'spec.js', ['map', '--from', entries([row('beta', 'unspecced', 'Strong')], null)]);
  assert.match(fs.readFileSync(path.join(root, '.work/specs/MAP.md'), 'utf-8'), /^Direction: none$/m);
  assert.doesNotMatch(fs.readFileSync(path.join(root, '.work/specs/MAP.md'), 'utf-8'), /zeta/);
  assert.match(h.ok(root, 'spec.js').out, /2 capabilities\)[\s\S]*Spec map saved \d{4}-\d\d-\d\d \(0 commits since\)/);
  write(root, 'more.txt', 'x\n');
  h.git(root, 'add', 'more.txt');
  h.git(root, 'commit', '-q', '-m', 'more');
  assert.match(h.ok(root, 'spec.js').out, /\(1 commit since\)/);
  write(root, '.work/specs/MAP.md', 'Date: 2020-01-01\nCommit: ' + 'a'.repeat(40) + '\n');
  assert.match(h.ok(root, 'spec.js').out, /Spec map saved 2020-01-01\.$/m);
  assert.strictEqual(h.json(root, 'spec.js', ['list']).capabilities.length, 2);

  // no capability: the Next line names spec map.
  const empty = h.gitProject('gps-spec-map-empty-');
  h.ok(empty, 'spec.js', ['on']);
  assert.match(h.ok(empty, 'spec.js').out, /Next: \/gps spec map/);
}

// report: capabilities in full with traces, the map, the spec history and open sessions.
{
  const root = h.gitProject('gps-spec-report-');
  h.assertFails(h.run(root, 'spec.js', ['report']), 1, /Spec mode is off[\s\S]*\/gps spec on/);
  h.assertFails(h.run(root, 'spec.js', ['report', 'extra']), 2, /takes no argument/);

  const specOf = (title, requirements) => `# ${title}\n\n## Purpose\n\n${title} purpose.\n\n## Requirements\n\n${requirements.map(([name, scenarios]) => (
    `### Requirement: ${name}\nThe system SHALL ${name.toLowerCase()}.\n\n${scenarios.map((s) => `#### Scenario: ${s}\n- WHEN w\n- THEN t\n`).join('\n')}`)).join('\n')}`;
  const commitSpec = (capability, text, subject) => {
    write(root, `.work/specs/${capability}/spec.md`, text);
    h.git(root, 'add', `.work/specs/${capability}/spec.md`);
    h.git(root, 'commit', '-q', '-m', subject);
  };
  const auth = [['Sign in', ['Valid login', 'Valid login twice']]];
  h.ok(root, 'spec.js', ['on']);
  h.ok(root, 'spec.js', ['baseline', '--from', payload(root, `--- spec: auth ---\n${specOf('Auth', auth)}`)]);
  h.ok(root, 'spec.js', ['baseline', '--from', payload(root, `--- spec: billing ---\n${specOf('Billing', [['Charge', ['Card ok']], ['Refund', ['Refund ok']]])}`)]);
  commitSpec('auth', specOf('Auth', [...auth, ['Lockout', ['Locked out']]]), 'feat: x (#12)');
  const entries = path.join(h.tempProject(), 'entries.json');
  const row = (slug, status) => ({ slug, status, strength: 'Strong', purpose: `${slug} | purpose`, files: [`src/${slug}`, 'lib'], requirements: 1 });
  fs.writeFileSync(entries, JSON.stringify({ direction: null, rows: [row('auth', 'specced'), row('billing', 'specced'), row('shipping', 'unspecced')] }));
  h.ok(root, 'spec.js', ['map', '--from', entries]);
  commitSpec('billing', specOf('Billing', [['Charge', ['Card ok']], ['Refund money', ['Refund ok']]]), 'chore(gps): finish 2026-01-01__y');
  // one scenario name is a prefix of the other: each gets only its own marks.
  write(root, 'tests/auth.test.js', '// scenario: auth/Valid login twice\nx\n// scenario: auth/Valid login */\n// scenario: auth/Valid login extra words\n');
  h.git(root, 'add', 'tests/auth.test.js');
  h.git(root, 'commit', '-q', '-m', 'test: traces');
  write(root, '.work/specs/TRACE-GAPS.md', '- billing/Card ok — window — a screenshot\n');

  const data = h.json(root, 'spec.js', ['report']);
  assert.deepStrictEqual(data.history.map((e) => [e.kind, e.label, e.pr]), [
    ['baseline', 'auth', null], ['baseline', 'billing', null], ['change', 'feat: x (#12)', 12], ['session', 'y', null],
  ]);
  assert.deepStrictEqual(data.history.map((e) => e.requirements), [{ auth: 1 }, { auth: 1, billing: 2 }, { auth: 2, billing: 2 }, { auth: 2, billing: 2 }]);
  assert.deepStrictEqual(data.history.map((e) => e.changes), [
    { auth: { added: ['Sign in'], removed: [] } },
    { billing: { added: ['Charge', 'Refund'], removed: [] } },
    { auth: { added: ['Lockout'], removed: [] } },
    { billing: { added: ['Refund money'], removed: ['Refund'] } },
  ]);
  const last = data.history[3];
  assert.deepStrictEqual(data.specCommit, { sha: last.sha, date: last.date });
  assert.strictEqual(h.git(root, 'log', '-1', '--format=%h', '--', '.work/specs/billing/spec.md'), last.sha);
  assert.match(last.date, /^\d{4}-\d\d-\d\d$/);

  assert.strictEqual(data.map.commitsSince, 2);
  assert.strictEqual(data.map.specCommitsSince, 1); // the billing finish came after the map
  assert.match(data.map.sha, /^[0-9a-f]{40}$/);
  assert.deepStrictEqual(data.map.rows.map((r) => r.slug), ['shipping', 'auth', 'billing']); // the saved order
  assert.deepStrictEqual(data.unspecced, [{
    slug: 'shipping', status: 'unspecced', strength: 'Strong', purpose: 'shipping | purpose', files: ['src/shipping', 'lib'], requirements: 1,
    gap: null, next: '/gps spec baseline shipping (src/shipping, lib)',
  }]);

  const [authCap, billingCap] = data.capabilities;
  assert.deepStrictEqual([authCap.name, authCap.title, authCap.purpose, authCap.map.slug], ['auth', 'Auth', 'Auth purpose.', 'auth']);
  assert.deepStrictEqual([authCap.changedSinceMap, billingCap.changedSinceMap], [false, true]);
  assert.strictEqual(authCap.requirements[0].statement, 'The system SHALL sign in.');
  assert.deepStrictEqual(authCap.requirements[0].scenarios, [
    { name: 'Valid login', steps: ['WHEN w', 'THEN t'], traced: true, traces: ['tests/auth.test.js:3'], gap: null },
    { name: 'Valid login twice', steps: ['WHEN w', 'THEN t'], traced: true, traces: ['tests/auth.test.js:1'], gap: null },
  ]);
  assert.deepStrictEqual(authCap.requirements[1].scenarios[0], { name: 'Locked out', steps: ['WHEN w', 'THEN t'], traced: false, traces: [], gap: null });
  assert.deepStrictEqual(billingCap.requirements[0].scenarios[0].gap, { reason: 'window', evidence: 'a screenshot' });
  assert.deepStrictEqual(data.openSessions, []);
  assert.match(h.ok(root, 'spec.js', ['report']).out, /Spec report: 2 capabilities, 5 scenarios \(2 traced, 1 trace gap, 2 untraced\)[\s\S]*History: 4 spec commits/);

  // the report's own commit leaves commitsSince alone; an open session lists its delta counts.
  write(root, '.work/specs/REPORT.html', '<html></html>\n');
  h.git(root, 'add', '.work/specs/REPORT.html');
  h.git(root, 'commit', '-q', '-m', 'chore(gps): spec report');
  assert.strictEqual(h.json(root, 'spec.js', ['report']).map.commitsSince, 2);
  h.ok(root, 'start.js', ['open-one']);
  write(h.sessionDir(root), '01-grill/spec/auth.md', '## REMOVED Requirements\n\n### Requirement: Lockout\nNo longer needed.\n');
  assert.deepStrictEqual(h.json(root, 'spec.js', ['report']).openSessions, [{
    id: path.basename(h.sessionDir(root)), phase: 'grill', deltas: [{ name: 'auth', added: 0, modified: 0, removed: 1, renamed: 0 }],
  }]);
  // an unspecced map row that has a living spec since is no longer unspecced.
  h.ok(root, 'spec.js', ['baseline', '--from', payload(root, `--- spec: shipping ---\n${specOf('Shipping', [['Ship', ['Sent']]])}`)]);
  assert.deepStrictEqual(h.json(root, 'spec.js', ['report']).unspecced, []);
}

// report page: REPORT.html written and committed alone, the injected data round-trips,
// a "</script>" in a spec stays inside the data, the inline script compiles, a second run changes nothing.
{
  const root = h.gitProject('gps-spec-report-page-');
  h.ok(root, 'spec.js', ['on']);
  const purpose = 'Closes </script><!-- early and keeps `code` and $& as text.';
  h.ok(root, 'spec.js', ['baseline', '--from', payload(root, `--- spec: auth ---\n${SPEC('Auth').replace('Let people sign in.', () => purpose)}`)]);
  write(root, 'staged.txt', 'x\n');
  h.git(root, 'add', 'staged.txt');
  const before = h.git(root, 'rev-list', '--count', 'HEAD');

  const written = h.ok(root, 'spec.js', ['report']).out;
  assert.match(written, /Report written and committed \([0-9a-f]{7}\): \.work\/specs\/REPORT\.html\nNext: [^\n]+\n?$/);
  assert.strictEqual(h.git(root, 'rev-list', '--count', 'HEAD'), String(Number(before) + 1));
  assert.strictEqual(h.git(root, 'log', '-1', '--format=%s'), 'chore(gps): spec report');
  assert.strictEqual(h.git(root, 'show', '--name-only', '--format=', 'HEAD'), '.work/specs/REPORT.html');
  assert.strictEqual(h.git(root, 'diff', '--cached', '--name-only'), 'staged.txt', 'the staged file stays staged, uncommitted');

  const html = fs.readFileSync(path.join(root, '.work', 'specs', 'REPORT.html'), 'utf-8');
  assert.strictEqual(html.split('</script>').length, 2, 'one closing script tag: the page\'s own');
  assert.ok(!html.includes('<!-- early'));
  assert.ok(!html.includes(path.basename(root)), 'no absolute path');
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  assert.doesNotThrow(() => new vm.Script(script));
  const injected = JSON.parse(script.match(/const D = (.*);\n/)[1]);
  assert.strictEqual(injected.capabilities[0].purpose, purpose);

  // a second run: the same bytes, nothing written or committed, exit 0.
  const again = h.json(root, 'spec.js', ['report']);
  const { path: rel, unchanged, commit, ...pageData } = again;
  assert.deepStrictEqual([rel, unchanged, commit], ['.work/specs/REPORT.html', true, null]);
  assert.deepStrictEqual(injected, pageData);
  assert.match(h.ok(root, 'spec.js', ['report']).out, /Report unchanged: \.work\/specs\/REPORT\.html[^\n]*\nNext: /);
  assert.strictEqual(h.git(root, 'rev-list', '--count', 'HEAD'), String(Number(before) + 1));
  assert.strictEqual(fs.readFileSync(path.join(root, '.work', 'specs', 'REPORT.html'), 'utf-8'), html);
  // a CRLF checkout of the same page (autocrlf) is unchanged too.
  fs.writeFileSync(path.join(root, '.work', 'specs', 'REPORT.html'), html.replace(/\n/g, '\r\n'));
  assert.strictEqual(h.json(root, 'spec.js', ['report']).unchanged, true);
}

console.log('spec.test.js: all assertions passed');
