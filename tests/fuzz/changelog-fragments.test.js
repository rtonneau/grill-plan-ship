// tests/fuzz/changelog-fragments.test.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { LEVELS } = require('../../skills/gps/scripts/lib/semver');
const { SECTIONS } = require('../../skills/gps/scripts/lib/changelog');
const { serializeFragment, parseFragment, listFragments, FRAGMENTS_DIR } = require('../../skills/gps/scripts/lib/changelog-fragments');
const {
  fuzzTest, randomString, randomLine, corrupt, gpsOutcome, fileRuns,
} = require('./fuzz-helpers');

// A valid changelog body: plain bullets, or "### <Section>" blocks of bullets,
// with indented continuation lines.
function body(rng) {
  const bullet = () => {
    const lines = [`- ${randomLine(rng) || 'x'}`];
    for (let i = rng.int(3); i > 0; i--) lines.push(`  ${randomLine(rng) || 'y'}`);
    return lines.join('\n');
  };
  const bullets = () => Array.from({ length: rng.range(1, 3) }, bullet).join('\n');
  if (rng.chance(0.4)) return bullets();
  const names = [...SECTIONS].sort(() => rng.next() - 0.5).slice(0, rng.range(1, 3));
  return names.map((name) => `### ${name}\n${bullets()}`).join('\n\n');
}

// A one-line reason may hold any character but a line break, line and paragraph separators included.
function reasonText(rng) {
  return randomString(rng, { maxTokens: 4, pools: ['words', 'punctuation', 'unicode', 'space'] }).replace(/[\r\n]+/g, ' ');
}

function fragment(rng) {
  return {
    bump: rng.pick(LEVELS),
    floor: rng.pick(LEVELS),
    reason: rng.chance(0.5) ? reasonText(rng) : rng.pick([null, '']),
    body: body(rng),
  };
}

function assertParsedShape(parsed) {
  assert.ok(LEVELS.includes(parsed.bump) && LEVELS.includes(parsed.floor));
  assert.ok(parsed.reason === null || (typeof parsed.reason === 'string' && parsed.reason.length > 0));
  assert.ok(typeof parsed.body === 'string' && parsed.body.length > 0);
  assert.ok(!/^\n|\s$/.test(parsed.body), 'body must not start with a line break or end with whitespace');
}

fuzzTest('changelog fragments: serialize then parse', ({ forAll }) => {
  forAll('round trip keeps bump, floor, reason and body', fragment, (f) => {
    const text = serializeFragment(f);
    assert.ok(text.endsWith('\n') && !text.endsWith('\n\n'));
    assert.deepStrictEqual(parseFragment(text), { ...f, reason: (f.reason || '').trim() || null, body: f.body.trim() });
    // Windows line endings and a BOM read the same.
    assert.deepStrictEqual(parseFragment(text.replace(/\n/g, '\r\n')), parseFragment(text));
    assert.deepStrictEqual(parseFragment(`\ufeff${text}`), parseFragment(text));
  });

  forAll('a reason with a line break is refused with a GpsError', (rng) => ({
    ...fragment(rng), reason: `${randomLine(rng) || 'a'}${rng.pick(['\n', '\r', '\r\n'])}${randomLine(rng) || 'b'}`,
  }), (f) => {
    const { error } = gpsOutcome(() => serializeFragment(f));
    assert.ok(error, 'expected a GpsError');
  });
});

fuzzTest('changelog fragments: garbage is refused or parsed, never a crash', ({ forAll, runs }) => {
  forAll('corrupted valid fragments', (rng) => corrupt(rng, serializeFragment(fragment(rng))), (text) => {
    const { value, error } = gpsOutcome(() => parseFragment(text));
    if (!error) assertParsedShape(value);
  });

  forAll('random text', (rng) => randomString(rng, { maxTokens: 30 }), (text) => {
    const { value, error } = gpsOutcome(() => parseFragment(text));
    if (!error) assertParsedShape(value);
  });

  forAll('random text behind a valid front matter', (rng) => `---\nbump: minor\nfloor: patch\n---\n${randomString(rng, { maxTokens: 20 })}`, (text) => {
    const { value, error } = gpsOutcome(() => parseFragment(text));
    if (!error) assertParsedShape(value);
  });

  // Files on disk: listFragments adds the file name to a GpsError and rethrows anything else.
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gps-fuzz-fragments-'));
  try {
    const dir = path.join(root, ...FRAGMENTS_DIR.split('/'));
    fs.mkdirSync(dir, { recursive: true });
    forAll('listFragments over corrupted files', (rng) => corrupt(rng, serializeFragment(fragment(rng))), (text) => {
      fs.writeFileSync(path.join(dir, '2026-01-01__one.md'), text);
      const { value, error } = gpsOutcome(() => listFragments(root));
      if (error) assert.match(error.message, /2026-01-01__one\.md: /);
      else assert.strictEqual(value.length, 1);
    }, fileRuns(runs));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
