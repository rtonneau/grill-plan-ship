// tests/lib/shortcuts.test.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { gitProject, git } = require('../helpers');
const { collectShortcuts, shortcutText, describeShortcut } = require('../../skills/gps/scripts/lib/shortcuts');

// The comment markers, each directly before `shortcut:`.
for (const marker of ['//', '#', '/*', '*', '--', '<!--', ';', '%']) {
  assert.strictEqual(shortcutText(`code ${marker} shortcut: gap`), 'gap', marker);
  assert.strictEqual(shortcutText(`${marker}shortcut: gap`), 'gap', marker);
}
assert.strictEqual(shortcutText('/* shortcut: gap */'), 'gap');
assert.strictEqual(shortcutText('<!-- shortcut: gap -->'), 'gap');
// Not a comment marker directly before it.
assert.strictEqual(shortcutText('Use `shortcut:` here'), null);
assert.strictEqual(shortcutText('the shortcut: is "x"'), null);
assert.strictEqual(shortcutText('// a shortcut: later'), null);
assert.strictEqual(shortcutText('const shortcut = 1;'), null);
// Inside a string literal (a test fixture) it is not a comment; after a closed string it is.
assert.strictEqual(shortcutText('const f = \'x(); // shortcut: fixture\\n\';'), null);
assert.strictEqual(shortcutText('write("# shortcut: fixture")'), null);
assert.strictEqual(shortcutText('const s = "a"; // shortcut: real'), 'real');

const root = gitProject('gps-shortcuts-');
const start = git(root, 'rev-parse', 'HEAD');
fs.writeFileSync(path.join(root, 'a.js'), 'x();\ny(); // shortcut: first\n');
fs.mkdirSync(path.join(root, '.work'));
fs.writeFileSync(path.join(root, '.work', 'n.md'), '// shortcut: bookkeeping\n');
git(root, 'add', '-A');
git(root, 'commit', '-qm', 'work');
// In the working tree too: `git diff <base>` includes it.
fs.appendFileSync(path.join(root, 'app.js'), '-- shortcut: tracked edit\n');

// No base: nothing collected. A start_commit is the base without a branch.
assert.deepStrictEqual(collectShortcuts(root, {}), []);
assert.deepStrictEqual(collectShortcuts(root, { start_commit: null }), []);
assert.deepStrictEqual(collectShortcuts(root, { start_commit: 'deadbeef' }), []);
const found = collectShortcuts(root, { start_commit: start });
assert.deepStrictEqual(found, [
  { file: 'a.js', line: 2, text: 'first' },
  { file: 'app.js', line: 2, text: 'tracked edit' },
]);
assert.strictEqual(describeShortcut(found[0]), 'a.js:2 — first');

// A branch session: the merge-base with the base branch wins over start_commit.
git(root, 'add', 'app.js');
git(root, 'commit', '-qm', 'edit');
git(root, 'switch', '-q', '-c', 'feat/x');
fs.writeFileSync(path.join(root, 'b.js'), '// shortcut: on the branch\n');
git(root, 'add', 'b.js');
git(root, 'commit', '-qm', 'branch work');
assert.deepStrictEqual(collectShortcuts(root, { git: { base_branch: 'main' }, start_commit: start }),
  [{ file: 'b.js', line: 1, text: 'on the branch' }]);
assert.deepStrictEqual(collectShortcuts(root, { git: { base_branch: 'nope' }, start_commit: start }), []);
assert.deepStrictEqual(collectShortcuts(root, { git: {} }), []);

// Not a repository: no error.
assert.deepStrictEqual(collectShortcuts(fs.mkdtempSync(path.join(os.tmpdir(), 'gps-sc-')), { start_commit: start }), []);

console.log('shortcuts.test.js: all assertions passed');
