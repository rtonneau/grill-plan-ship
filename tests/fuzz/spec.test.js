// tests/fuzz/spec.test.js
// Seeded with GPS_FUZZ_SEED (see fuzz-helpers.js).
const assert = require('assert');
const {
  parseSpec, parseDelta, validateSpec, validateDelta, mergeDelta, renderSpec,
} = require('../../skills/gps/scripts/lib/spec');
const { fuzzTest, corrupt, randomString } = require('./fuzz-helpers');

const WORDS = ['alpha', 'beta', 'it', 'user', 'x', 'a-b', 'v1', '`code`', '**bold**', 'SHALL', 'MUST', 'WHEN', 'THEN', 'é', '日本語'];
const NAME_POOL = ['N0', 'N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7', 'N8', 'N9'];

const line = (rng) => Array.from({ length: rng.range(1, 4) }, () => rng.pick(WORDS)).join(' ');

// Several lines, sometimes with a fenced block whose content looks like headings.
function paragraph(rng, keyword) {
  const lines = Array.from({ length: rng.range(1, 3) }, () => line(rng));
  if (keyword) lines[0] = `It ${keyword} work`;
  if (rng.chance(0.3)) lines.push('', '```md', '### Requirement: Fake', '## Purpose', '#### Scenario: nope', '```');
  if (rng.chance(0.2)) lines.splice(1, 0, '', line(rng));
  return lines.join('\n').trim();
}

function requirement(rng, name, { valid = true } = {}) {
  const scenarios = Array.from({ length: valid ? rng.range(1, 2) : rng.int(3) }, () => ({
    name: line(rng),
    steps: valid || rng.chance(0.5) ? [`WHEN ${line(rng)}`, `THEN ${line(rng)}`] : [line(rng)],
  }));
  return {
    name, text: paragraph(rng, valid || rng.chance(0.5) ? rng.pick(['SHALL', 'MUST']) : null), scenarios,
  };
}

function spec(rng, { valid = true } = {}) {
  const names = NAME_POOL.filter(() => rng.chance(0.4));
  if (valid && names.length === 0) names.push(rng.pick(NAME_POOL));
  return {
    title: line(rng),
    purpose: valid || rng.chance(0.7) ? paragraph(rng) : null,
    requirements: names.map((n) => requirement(rng, n, { valid })),
    problems: [],
  };
}

// A delta built from the living spec's names, so many are valid, plus fully random ones.
function delta(rng, living) {
  const d = {
    title: living ? null : line(rng),
    purpose: rng.chance(0.4) || !living ? paragraph(rng) : null,
    added: [], modified: [], removed: [], renamed: [], problems: [],
  };
  const used = new Set((living ? living.requirements : []).map((r) => r.name));
  const fresh = () => rng.pick(NAME_POOL);
  if (rng.chance(0.25)) {
    for (let i = rng.int(4); i > 0; i--) d.modified.push(requirement(rng, fresh()));
    for (let i = rng.int(3); i > 0; i--) d.removed.push({ name: fresh(), reason: rng.chance(0.9) ? line(rng) : '' });
    for (let i = rng.int(3); i > 0; i--) d.renamed.push({ from: fresh(), to: fresh() });
    for (let i = rng.int(3); i > 0; i--) d.added.push(requirement(rng, fresh(), { valid: rng.chance(0.8) }));
    return d;
  }
  let current = [...used];
  for (const name of [...current]) {
    const roll = rng.int(5);
    let at = name;
    if (roll === 1) {
      const to = NAME_POOL.find((n) => !used.has(n));
      if (to) {
        used.add(to);
        d.renamed.push({ from: name, to });
        current = current.map((n) => (n === name ? to : n));
        at = to;
      }
    } else if (roll === 2) {
      d.removed.push({ name, reason: line(rng) });
      current = current.filter((n) => n !== name);
      continue;
    }
    if (roll === 3 || (roll === 1 && rng.chance(0.5))) d.modified.push(requirement(rng, at));
  }
  for (let i = rng.int(3); i > 0; i--) {
    const name = NAME_POOL.find((n) => !used.has(n) && !current.includes(n));
    if (!name) break;
    used.add(name);
    d.added.push(requirement(rng, name));
  }
  return d;
}

fuzzTest('spec: render and parse', ({ forAll }) => {
  forAll('parseSpec(renderSpec(x)) is x', (rng) => spec(rng, { valid: rng.chance(0.5) }), (x) => {
    const text = renderSpec(x);
    assert.deepStrictEqual(parseSpec(text), x);
    assert.deepStrictEqual(parseSpec(text.replace(/\n/g, '\r\n')), x);
    assert.strictEqual(renderSpec(parseSpec(text)), text, 'rendering is stable');
  });

  forAll('a valid spec validates clean', (rng) => spec(rng), (x) => {
    assert.deepStrictEqual(validateSpec(x), []);
  });

  forAll('arbitrary or damaged text never throws', (rng) => {
    const base = rng.chance(0.5) ? renderSpec(spec(rng)) : '';
    return rng.chance(0.5) ? corrupt(rng, base) : randomString(rng, { maxTokens: 40 });
  }, (text) => {
    const s = parseSpec(text);
    const d = parseDelta(text);
    assert.ok(Array.isArray(validateSpec(s)));
    assert.ok(Array.isArray(validateDelta(d, null)));
    assert.ok(Array.isArray(validateDelta(d, s)));
    mergeDelta(s, d);
    mergeDelta(null, d);
    renderSpec(s);
  });
});

fuzzTest('spec: merging a delta', ({ forAll }) => {
  let clean = 0;
  forAll('merge never throws and a valid delta keeps the spec valid', (rng) => {
    const living = rng.chance(0.2) ? null : spec(rng);
    return { living, delta: delta(rng, living) };
  }, ({ living, delta: d }) => {
    const before = JSON.stringify(living);
    const errors = validateDelta(d, living);
    const merged = mergeDelta(living, d);
    assert.strictEqual(JSON.stringify(living), before, 'the living spec is not changed');
    assert.ok(Array.isArray(errors));
    if (merged) {
      renderSpec(merged);
      validateSpec(merged);
    }
    if (errors.length === 0) {
      clean++;
      if (merged) assert.deepStrictEqual(validateSpec(merged), []);
      else assert.ok(living && d.added.length === 0);
      if (merged) assert.deepStrictEqual(parseSpec(renderSpec(merged)), merged);
    }
  });
  assert.ok(clean > 0, 'some generated deltas were valid');
});
