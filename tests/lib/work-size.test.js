// tests/lib/work-size.test.js
const assert = require('assert');
const { parseWorkSize } = require('../../skills/gps/scripts/lib/work-size');

for (const [text, size, note] of [
  ['Small', 'Small', ''], ['standard', 'Standard', ''], ['HIGH-RISK. Both halves', 'High-risk', '. Both halves'],
  [' small (one file)', 'Small', ' (one file)'], ['High-risk — public', 'High-risk', ' — public'],
]) assert.deepStrictEqual(parseWorkSize(text), { size, note }, text);

for (const text of ['Medium', 'Standardish', 'Small-medium', 'High', '', null, undefined, '<!-- gps:fill Small -->']) {
  assert.strictEqual(parseWorkSize(text), null, String(text));
}

console.log('work-size.test.js: all assertions passed');
