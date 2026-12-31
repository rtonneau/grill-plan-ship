// tests/lib/aidb-setup.test.js — the steps of /gps config --enable-aidb, as
// data. The steps themselves run through config.js in tests/config.test.js.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const h = require('../helpers');
const { initFiles, setupStatus, stepCommand } = require('../../skills/gps/scripts/lib/aidb-setup');

const states = (root) => setupStatus(root).steps.map((s) => s.state);

// The files init may write, from the repository's top folder.
const root = h.gitProject('gps-aidb-setup-');
assert.deepStrictEqual(initFiles(root), ['.claude/settings.json', '.mcp.json', 'CLAUDE.md', '.claude/CLAUDE.md', '.gitignore', '.gitattributes']);
const sub = path.join(root, 'pkg');
fs.mkdirSync(sub);
assert.deepStrictEqual(initFiles(sub), [], 'a project below the top folder commits none of them');

// Nothing done yet: every step pending, link first.
assert.deepStrictEqual(states(root), ['pending', 'pending', 'pending', 'pending']);
assert.strictEqual(setupStatus(root).next, 'link');
assert.strictEqual(stepCommand('init'), '/gps config --enable-aidb --step init');

// Link on, init done (format file and .mcp.json naming aidb), no snapshot:
// set up, and sync can be run again any time.
fs.mkdirSync(path.join(root, '.work', 'aidb'), { recursive: true });
fs.writeFileSync(path.join(root, '.work', 'gps-config.json'), JSON.stringify({ version: 1, github: { enabled: false }, aidb: { enabled: true } }));
fs.writeFileSync(path.join(root, '.work', 'aidb', 'format'), '1\n');
assert.deepStrictEqual(states(root), ['done', 'pending', 'pending', 'pending'], '.mcp.json missing: init pending');
fs.writeFileSync(path.join(root, '.mcp.json'), '{"mcpServers":{"aidb":{}}}');
assert.deepStrictEqual(states(root), ['done', 'done', 'repeatable', 'done']);
assert.strictEqual(setupStatus(root).next, null);

// A setup in progress: sync, then commit.
fs.mkdirSync(path.join(root, '.scratch'));
const snapshot = path.join(root, '.scratch', 'aidb-setup.json');
fs.writeFileSync(snapshot, JSON.stringify({ dirtyBefore: [], synced: false }));
assert.deepStrictEqual(states(root), ['done', 'done', 'pending', 'pending']);
assert.strictEqual(setupStatus(root).next, 'sync');
fs.writeFileSync(snapshot, JSON.stringify({ dirtyBefore: [], synced: true }));
assert.strictEqual(setupStatus(root).next, 'commit');

h.done('aidb-setup.test.js');
