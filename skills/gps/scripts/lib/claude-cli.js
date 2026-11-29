// skills/gps/scripts/lib/claude-cli.js
//
// The claude CLI as a headless child: finding the executable, the arguments
// for one role, and reading its stream-json output. The prompt goes on stdin;
// no credential is ever an argument.

const fs = require('fs');
const path = require('path');
const { GpsError } = require('./guard');
const { CLAUDE_MODELS, ROLES, claudeAgentType } = require('./host-dispatch');

const PLUGIN_ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const PERMISSION_MODE = 'auto';
const FINAL_WORDS = Object.freeze({ implementer: ['READY', 'BLOCKED'], reviewer: ['REVIEWED', 'BLOCKED'] });

const viaNode = (script) => ({ file: process.execPath, prefix: [script] });

// { file, prefix } to spawn without a shell. GPS_CLAUDE_BIN overrides (tests
// point it at a stub .js script, run with node). On Windows, Node cannot start
// npm's claude.cmd shim, so the program it wraps is started instead.
function resolveClaude(env = process.env, platform = process.platform) {
  const override = env.GPS_CLAUDE_BIN;
  if (override) return override.endsWith('.js') ? viaNode(override) : { file: override, prefix: [] };
  if (platform !== 'win32') return { file: 'claude', prefix: [] };
  const pathKey = Object.keys(env).find((key) => key.toUpperCase() === 'PATH');
  for (const dir of String((pathKey && env[pathKey]) || '').split(path.delimiter).filter(Boolean)) {
    const exe = path.join(dir, 'claude.exe');
    if (fs.existsSync(exe)) return { file: exe, prefix: [] };
    if (!fs.existsSync(path.join(dir, 'claude.cmd'))) continue;
    const pkg = path.join(dir, 'node_modules', '@anthropic-ai', 'claude-code');
    const wrapped = path.join(pkg, 'bin', 'claude.exe');
    if (fs.existsSync(wrapped)) return { file: wrapped, prefix: [] };
    const script = path.join(pkg, 'cli.js');
    if (fs.existsSync(script)) return viaNode(script);
  }
  throw new GpsError('The claude executable was not found on PATH.', 'Install Claude Code, or set GPS_CLAUDE_BIN to claude.exe.');
}

function claudeArgs({ role, model, effort, maxBudgetUsd }) {
  return [
    '-p', '--output-format', 'stream-json', '--verbose',
    '--permission-mode', PERMISSION_MODE,
    '--plugin-dir', PLUGIN_ROOT,
    '--agent', claudeAgentType(role),
    ...(model !== 'inherit' ? ['--model', CLAUDE_MODELS[model]] : []),
    ...(effort !== 'inherit' ? ['--effort', effort] : []),
    ...(maxBudgetUsd ? ['--max-budget-usd', String(maxBudgetUsd)] : []),
  ];
}

function parseEvent(line) {
  try {
    const event = JSON.parse(line);
    return event && typeof event === 'object' ? event : null;
  } catch {
    return null;
  }
}

// Why the child, by its own init message, is not the run that was asked for;
// null when it is. The tool check catches an agent definition that did not load.
function initProblem(init, { role, expectedSource }) {
  if (init.apiKeySource !== expectedSource) {
    return `the child reports credential source "${init.apiKeySource}", expected "${expectedSource}"`;
  }
  if (init.permissionMode !== PERMISSION_MODE) {
    return `the child runs in permission mode "${init.permissionMode}", expected "${PERMISSION_MODE}" (auto mode may be unavailable for this model or account)`;
  }
  const banned = ['Agent', 'Task', ...(ROLES[role].readOnly ? ['Edit', 'Write', 'NotebookEdit'] : [])];
  const extra = (Array.isArray(init.tools) ? init.tools : []).filter((tool) => banned.includes(tool));
  return extra.length ? `the ${role} role's tool limits are not in force (the child has ${extra.join(', ')})` : null;
}

// The last non-empty line of the child's report when it is one of the role's
// final lines, else null.
function finalLine(role, text) {
  const last = String(text || '').split('\n').map((line) => line.trim()).filter(Boolean).pop() || '';
  const line = last.replace(/^[`*]+|[`*]+$/g, '');
  return FINAL_WORDS[role].some((word) => line.startsWith(`${word} — `)) ? line : null;
}

module.exports = { PLUGIN_ROOT, PERMISSION_MODE, resolveClaude, claudeArgs, parseEvent, initProblem, finalLine };
