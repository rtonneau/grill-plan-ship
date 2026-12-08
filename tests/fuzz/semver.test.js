// tests/fuzz/semver.test.js
const assert = require('assert');
const {
  LEVELS, parseVersion, formatVersion, compareVersions, bumpVersion, maxLevel, levelRank, bumpFloor, levelBetween,
} = require('../../skills/gps/scripts/lib/semver');
const { fuzzTest, randomString } = require('./fuzz-helpers');

const MAX = Number.MAX_SAFE_INTEGER - 2;
const COMPONENT_BOUNDS = [3, 12, 1000, MAX];

// Small values collide often (equal versions, shared prefixes); a few are huge.
function version(rng) {
  const bound = rng.pick(COMPONENT_BOUNDS);
  const part = () => (rng.chance(0.2) ? rng.int(3) : rng.int(Math.min(bound, 2 ** 31)) + (bound === MAX && rng.chance(0.3) ? MAX - 2 ** 31 : 0));
  return { major: part(), minor: part(), patch: part() };
}

const sign = (n) => Math.sign(n);
const tuple = (v) => [v.major, v.minor, v.patch];

function digits(rng) {
  return String(rng.pick(['0', '1', '9', '10', '007', '9'.repeat(rng.range(1, 30))]));
}

// Strings near the X.Y.Z shape: valid, padded, prefixed, and broken.
function versionLike(rng) {
  const base = [digits(rng), digits(rng), digits(rng)].join(rng.pick(['.', '.', '.', '..', ',', '-']));
  const parts = [rng.pick(['', '', 'v', 'V', ' v', 'v ']), base, rng.pick(['', '', ' ', '\n', '\r\n', '-rc.1', '+b', '.0', 'x'])];
  return parts.join('');
}

fuzzTest('semver: parseVersion and formatVersion', ({ forAll }) => {
  forAll('format then parse is the identity (also with a v prefix and padding)', (rng) => ({
    v: version(rng), prefix: rng.pick(['', 'v']), pad: rng.pick(['', ' ', '\t', '\r\n']),
  }), ({ v, prefix, pad }) => {
    const text = formatVersion(v);
    assert.deepStrictEqual(parseVersion(text), v);
    assert.deepStrictEqual(parseVersion(`${pad}${prefix}${text}${pad}`), v);
    assert.strictEqual(formatVersion(parseVersion(text)), text);
  });

  forAll('parseVersion of arbitrary text is null or a safe-integer version', (rng) => (
    rng.chance(0.6) ? versionLike(rng) : randomString(rng)
  ), (text) => {
    const v = parseVersion(text);
    if (v === null) return;
    assert.deepStrictEqual(Object.keys(v).sort(), ['major', 'minor', 'patch']);
    for (const n of tuple(v)) assert.ok(Number.isSafeInteger(n) && n >= 0, `component ${n} is not a safe non-negative integer`);
    assert.deepStrictEqual(parseVersion(formatVersion(v)), v);
  });
});

fuzzTest('semver: compareVersions is a total order', ({ forAll }) => {
  forAll('antisymmetric, reflexive and equal only for equal versions', (rng) => [version(rng), version(rng)], ([a, b]) => {
    assert.strictEqual(compareVersions(a, a), 0);
    assert.strictEqual(sign(compareVersions(a, b)) + sign(compareVersions(b, a)), 0);
    assert.strictEqual(compareVersions(a, b) === 0, tuple(a).every((n, i) => n === tuple(b)[i]));
  });

  forAll('transitive and consistent with lexicographic order', (rng) => [version(rng), version(rng), version(rng)], ([a, b, c]) => {
    if (compareVersions(a, b) <= 0 && compareVersions(b, c) <= 0) assert.ok(compareVersions(a, c) <= 0);
    if (compareVersions(a, b) >= 0 && compareVersions(b, c) >= 0) assert.ok(compareVersions(a, c) >= 0);
    const lexical = (x, y) => {
      for (let i = 0; i < 3; i++) if (tuple(x)[i] !== tuple(y)[i]) return tuple(x)[i] < tuple(y)[i] ? -1 : 1;
      return 0;
    };
    assert.strictEqual(compareVersions(a, b), lexical(a, b));
  });

  forAll('sorting with it is stable under reshuffling', (rng) => Array.from({ length: rng.range(2, 8) }, () => version(rng)), (list) => {
    const forward = [...list].sort(compareVersions);
    const backward = [...list].reverse().sort(compareVersions);
    assert.deepStrictEqual(forward.map(formatVersion), backward.map(formatVersion));
    for (let i = 1; i < forward.length; i++) assert.ok(compareVersions(forward[i - 1], forward[i]) <= 0);
  });
});

fuzzTest('semver: bumps are monotonic', ({ forAll }) => {
  forAll('every bump is greater than its input and parses back', (rng) => ({ v: version(rng), level: rng.pick(LEVELS) }), ({ v, level }) => {
    const bumped = bumpVersion(v, level);
    assert.strictEqual(compareVersions(bumped, v), 1);
    assert.deepStrictEqual(parseVersion(formatVersion(bumped)), bumped);
  });

  forAll('patch < minor <= major, and levelBetween names the step', (rng) => version(rng), (v) => {
    const [patch, minor, major] = LEVELS.map((level) => bumpVersion(v, level));
    assert.strictEqual(compareVersions(patch, minor), -1);
    assert.ok(compareVersions(minor, major) <= 0);
    assert.strictEqual(levelBetween(v, patch), 'patch');
    assert.strictEqual(levelBetween(v, minor), 'minor');
    assert.strictEqual(levelBetween(v, major), v.major === 0 ? 'minor' : 'major'); // the 0.x rule
    if (v.major === 0) assert.deepStrictEqual(major, minor);
  });

  forAll('a bigger version never bumps to a smaller one', (rng) => ({ a: version(rng), b: version(rng), level: rng.pick(LEVELS) }), ({ a, b, level }) => {
    if (compareVersions(a, b) > 0) assert.ok(compareVersions(bumpVersion(a, level), bumpVersion(b, level)) >= 0);
  });

  forAll('maxLevel picks the highest rank', (rng) => Array.from({ length: rng.int(6) }, () => rng.pick(LEVELS)), (levels) => {
    const best = maxLevel(levels);
    if (levels.length === 0) return assert.strictEqual(best, null);
    assert.ok(levels.includes(best));
    for (const level of levels) assert.ok(levelRank(level) <= levelRank(best));
  });
});

fuzzTest('semver: bumpFloor on arbitrary commit messages', ({ forAll }) => {
  const message = (rng) => {
    const type = rng.pick(['feat', 'fix', 'docs', 'chore(gps)', 'feat(x)!', 'refactor!', 'FEAT', '']);
    const head = rng.chance(0.7) ? `${type}: ${randomString(rng, { maxTokens: 4 })}` : randomString(rng);
    return rng.chance(0.2) ? `${head}\n\nBREAKING CHANGE: ${randomString(rng, { maxTokens: 3 })}` : head;
  };

  forAll('returns a level and never lowers when messages are added', (rng) => ({
    a: Array.from({ length: rng.int(5) }, () => message(rng)),
    b: Array.from({ length: rng.int(5) }, () => message(rng)),
  }), ({ a, b }) => {
    const floorA = bumpFloor(a);
    assert.ok(LEVELS.includes(floorA));
    assert.ok(levelRank(bumpFloor([...a, ...b])) >= levelRank(floorA));
    assert.strictEqual(bumpFloor([...a].reverse()), floorA);
  });
});
