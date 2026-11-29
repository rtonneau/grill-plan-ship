const assert = require('assert');
const fs = require('fs');
const path = require('path');
const h = require('../helpers');
const { PLUGIN_ROOT, resolveClaude, claudeArgs, parseEvent, initProblem, finalLine } = require('../../skills/gps/scripts/lib/claude-cli');

// Executable: the override, then PATH. On Windows the npm shim is never spawned itself.
assert.deepStrictEqual(resolveClaude({ GPS_CLAUDE_BIN: '/x/stub.js' }, 'linux'), { file: process.execPath, prefix: ['/x/stub.js'] });
assert.deepStrictEqual(resolveClaude({ GPS_CLAUDE_BIN: '/x/claude' }, 'win32'), { file: '/x/claude', prefix: [] });
assert.deepStrictEqual(resolveClaude({ PATH: '' }, 'linux'), { file: 'claude', prefix: [] });
const touch = (...parts) => {
  const file = path.join(...parts);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '');
  return file;
};
const native = h.tempProject();
const exe = touch(native, 'claude.exe');
assert.deepStrictEqual(resolveClaude({ Path: native }, 'win32'), { file: exe, prefix: [] });
const npm = h.tempProject();
touch(npm, 'claude.cmd');
const wrapped = touch(npm, 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe');
assert.deepStrictEqual(resolveClaude({ PATH: [h.tempProject(), npm].join(path.delimiter) }, 'win32'), { file: wrapped, prefix: [] });
const old = h.tempProject();
touch(old, 'claude.cmd');
const script = touch(old, 'node_modules', '@anthropic-ai', 'claude-code', 'cli.js');
assert.deepStrictEqual(resolveClaude({ PATH: old }, 'win32'), { file: process.execPath, prefix: [script] });
assert.throws(() => resolveClaude({ PATH: h.tempProject() }, 'win32'), /not found on PATH/);

// Arguments: stream-json, auto mode, the role agent from this plugin; hints only when set.
const args = claudeArgs({ role: 'reviewer', model: 'inherit', effort: 'inherit', maxBudgetUsd: null });
assert.deepStrictEqual(args, ['-p', '--output-format', 'stream-json', '--verbose', '--permission-mode', 'auto', '--plugin-dir', PLUGIN_ROOT, '--agent', 'grill-plan-ship:gps-reviewer']);
assert.ok(fs.existsSync(path.join(PLUGIN_ROOT, 'agents', 'gps-reviewer.md')));
assert.deepStrictEqual(claudeArgs({ role: 'implementer', model: 'fast', effort: 'high', maxBudgetUsd: 1.5 }).slice(args.length),
  ['--model', 'haiku', '--effort', 'high', '--max-budget-usd', '1.5']);

assert.deepStrictEqual(parseEvent('{"type":"result"}'), { type: 'result' });
assert.strictEqual(parseEvent('not json'), null);
assert.strictEqual(parseEvent('null'), null);

// Init checks: credential source, permission mode, the role's tool limits.
const init = { apiKeySource: 'none', permissionMode: 'auto', tools: ['Read', 'Bash', 'SendMessage'] };
const want = { role: 'reviewer', expectedSource: 'none' };
assert.strictEqual(initProblem(init, want), null);
assert.match(initProblem({ ...init, apiKeySource: 'ANTHROPIC_API_KEY' }, want), /credential source "ANTHROPIC_API_KEY", expected "none"/);
assert.match(initProblem({ ...init, apiKeySource: undefined }, want), /credential source/);
assert.match(initProblem({ ...init, permissionMode: 'default' }, want), /permission mode "default"/);
assert.match(initProblem({ ...init, tools: ['Read', 'Write', 'Task'] }, want), /tool limits are not in force \(the child has Write, Task\)/);
assert.strictEqual(initProblem({ ...init, tools: ['Edit', 'Write'] }, { ...want, role: 'implementer' }), null);
assert.match(initProblem({ ...init, tools: ['Agent'] }, { ...want, role: 'implementer' }), /Agent/);

// Final line: the last non-empty line, with the role's own words.
assert.strictEqual(finalLine('implementer', 'report\n\n`READY — a.js — tests pass`\n'), 'READY — a.js — tests pass');
assert.strictEqual(finalLine('implementer', 'BLOCKED — no access'), 'BLOCKED — no access');
assert.strictEqual(finalLine('reviewer', 'REVIEWED — no findings — none'), 'REVIEWED — no findings — none');
assert.strictEqual(finalLine('reviewer', 'READY — a.js — ok'), null);
assert.strictEqual(finalLine('implementer', 'READY — a.js — ok\nThanks!'), null);
assert.strictEqual(finalLine('implementer', 'READYING'), null);
assert.strictEqual(finalLine('implementer', undefined), null);

console.log('lib/claude-cli.test.js: all assertions passed');
