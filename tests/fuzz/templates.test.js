// tests/fuzz/templates.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { loadTemplate, renderTemplate } = require('../../skills/gps/scripts/lib/templates');
const {
  fuzzTest, randomString, stripBraces, mutate,
} = require('./fuzz-helpers');

const TEMPLATES_DIR = path.join(__dirname, '..', '..', 'skills', 'gps', 'assets');
const KNOWN = ['feature-name', 'timestamp', 'N', 'slug', 'a b', '$&', 'x.y'];
// Values that would look like substitution syntax or new placeholders if the replacement were naive.
const VALUES = ['', 'v', '$&', '$1', '$$', '{{ timestamp }}', '{{ nope }}', '}}', '{{', 'multi\nline', 'line\r\nbreak'];
// Keys vars does not hold, including names Object.prototype does.
const UNKNOWN = ['nope', 'constructor', 'toString', '__proto__', 'hasOwnProperty', 'Feature-Name', 'a  b'];

fuzzTest('templates: renderTemplate', ({ forAll }) => {
  forAll('with no variables, the text is unchanged', (rng) => randomString(rng, { maxTokens: 40 }), (text) => {
    assert.strictEqual(renderTemplate(text, {}), text);
  });

  forAll('with no variables, a mutated template is unchanged', (rng) => mutate(rng, loadTemplate(rng.pick(fs.readdirSync(TEMPLATES_DIR)))), (text) => {
    assert.strictEqual(renderTemplate(text, {}), text);
  });

  // Plain text holds no braces, so the only placeholders are the ones the test puts in.
  forAll('only known placeholders are replaced, once, with their value as is', (rng) => {
    const vars = {};
    for (const key of KNOWN) if (rng.chance(0.6)) vars[key] = rng.pick(VALUES);
    const parts = Array.from({ length: rng.int(10) }, () => {
      const plain = stripBraces(randomString(rng, { maxTokens: 4 }));
      if (rng.chance(0.4)) return { source: plain, expected: plain };
      const known = rng.chance(0.6);
      const key = known ? rng.pick(KNOWN) : rng.pick(UNKNOWN);
      const open = rng.pick(['{{', '{{ ', '{{  ']);
      const close = rng.pick(['}}', ' }}', '  }}']);
      const source = `${plain}${open}${key}${close}`;
      return { source, expected: Object.prototype.hasOwnProperty.call(vars, key) ? `${plain}${vars[key]}` : source };
    });
    return { vars, source: parts.map((p) => p.source).join(''), expected: parts.map((p) => p.expected).join('') };
  }, ({ vars, source, expected }) => {
    assert.strictEqual(renderTemplate(source, vars), expected);
  });

  forAll('the shipped templates keep their text when no variable is given', () => fs.readdirSync(TEMPLATES_DIR), (files) => {
    for (const file of files) {
      const text = loadTemplate(file);
      assert.strictEqual(renderTemplate(text, {}), text, file);
      assert.ok(!text.includes('\r'), `${file} still has a CR after loadTemplate`);
    }
  }, { runs: 1 });
});
