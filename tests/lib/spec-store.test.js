// tests/lib/spec-store.test.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const h = require('../helpers');
const { tracedKeys, deltaCoverage, isSpecMode, readLivingSpecs } = require('../../skills/gps/scripts/lib/spec-store');

const root = h.gitProject('gps-spec-store-');
assert.strictEqual(isSpecMode(root), false);
assert.deepStrictEqual(readLivingSpecs(root), []);

// A trace ends the line or is followed by a closer; a longer name is another scenario.
fs.writeFileSync(path.join(root, 'a.js'), '/* scenario: auth/Login */\n// scenario: auth/Logout now\n');
h.git(root, 'add', 'a.js');
assert.deepStrictEqual([...tracedKeys(root, ['auth/Login', 'auth/Logout', 'auth/Other'])], ['auth/Login']);
assert.strictEqual(tracedKeys(root, []).size, 0);

// No session files: nothing to cover.
assert.deepStrictEqual(deltaCoverage(h.tempProject()), { deltas: [], uncovered: [] });

console.log('spec-store.test.js: all assertions passed');
