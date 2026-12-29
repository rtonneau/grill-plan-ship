// skills/gps/scripts/lib/aidb.js
//
// The one module that talks to `aidb`. A leaf: it needs only ./guard and
// Node built-ins, so any lib may require it without a cycle.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { readJson } = require('./guard');

const TIMEOUT_MS = 10000;
// Set by the first step, or specs, that could not be stored: a command waits
// and warns once for each.
let stopped = false;
let specsStopped = false;

function aidbCommand() {
  const override = process.env.GPS_AIDB_BIN;
  if (!override) return { file: 'aidb', prefix: [] };
  return override.endsWith('.js') ? { file: process.execPath, prefix: [override] } : { file: override, prefix: [] };
}

// GPS_AIDB_TIMEOUT_MS only shortens the limit (tests).
function timeoutMs() {
  const override = Number(process.env.GPS_AIDB_TIMEOUT_MS);
  return override > 0 ? Math.min(override, TIMEOUT_MS) : TIMEOUT_MS;
}

// Runs aidb and returns its stdout; its output is never printed. Throws.
function runAidb(args, options = {}) {
  const aidb = aidbCommand();
  return execFileSync(aidb.file, [...aidb.prefix, ...args], {
    encoding: 'utf-8', stdio: ['pipe', 'pipe', 'pipe'], timeout: timeoutMs(), ...options,
  });
}

// One line saying why an aidb call failed.
function failureReason(err) {
  if (err.code === 'ENOENT') return 'not on the PATH';
  if (err.code === 'ETIMEDOUT') return `no answer within ${timeoutMs()} ms`;
  return (String(err.stderr || '').trim() || String(err.message)).split('\n')[0].trim();
}

// { found: true, version } or { found: false, reason }; never throws.
function detectAidb() {
  try {
    return { found: true, version: runAidb(['--version']).trim() };
  } catch (err) {
    return { found: false, reason: failureReason(err) };
  }
}

// True only when .work/gps-config.json holds aidb.enabled: true. Never writes.
function aidbEnabled(projectRoot) {
  const filePath = path.join(projectRoot, '.work', 'gps-config.json');
  if (!fs.existsSync(filePath)) return false;
  const config = readJson(filePath, 'gps-config.json');
  return Boolean(config && config.aidb && config.aidb.enabled === true);
}

// What the agent is told to look up, by phase. A script prints its line only
// while the link is on; SKILL.md says an `AIDB:` line is followed first.
const RECALL_LINES = {
  grill: 'AIDB: before asking, run `aidb recall <the request\'s main words>` '
    + '(and `aidb recall --path <file>` for a file the request names) for past decisions.',
  plan: 'AIDB: before drafting tickets, run `aidb recall --path <file>` for the files the tickets will touch '
    + '(and `aidb recall <words>` for the design\'s main terms) for past decisions.',
  ticket: 'AIDB: before changing a file, run `aidb recall --path <file>` for each of the ticket\'s Files to Touch '
    + 'for past decisions about it.',
  brief: 'AIDB: this project\'s memory is linked. For why something is as it is, look there first: run '
    + '`aidb recall --path <file>` for the files you read or change and `aidb recall <words>` for the subject, '
    + 'before session files or git history, and respect the decisions in force. '
    + 'A lookup that fails or is denied is not a blocker: carry on without it.',
};

// Added to the grill's line in spec mode.
const SPEC_RECALL = ' For a capability the request touches, run `aidb recall --path .work/specs/<capability>` '
  + 'for the sessions and decisions behind it.';

const isSpecMode = (projectRoot) => fs.existsSync(path.join(projectRoot, '.work', 'specs'));

// The phase's line with the link on, else null.
function recallLine(projectRoot, phase) {
  if (!aidbEnabled(projectRoot)) return null;
  return phase === 'grill' && isSpecMode(projectRoot) ? RECALL_LINES.grill + SPEC_RECALL : RECALL_LINES[phase];
}

// With the link on, pipes buildStep() to `aidb gps record` in the project
// root. Returns why it was not stored, else null; never throws. After a first
// failure nothing more is sent by this process.
function recordStep(projectRoot, buildStep) {
  if (stopped) return null;
  try {
    if (aidbEnabled(projectRoot)) {
      runAidb(['gps', 'record'], { cwd: projectRoot, input: JSON.stringify(buildStep()) });
    }
    return null;
  } catch (err) {
    stopped = true;
    return failureReason(err);
  }
}

// With the link on and spec mode on (.work/specs/ exists), pipes buildInput()
// to `aidb gps record-specs` in the project root. Returns why the specs were
// not stored, else null; never throws. After a first failure this process sends
// no more specs; steps are still sent.
function recordSpecs(projectRoot, buildInput) {
  if (specsStopped) return null;
  try {
    if (aidbEnabled(projectRoot) && isSpecMode(projectRoot)) {
      runAidb(['gps', 'record-specs'], { cwd: projectRoot, input: JSON.stringify(buildInput()) });
    }
    return null;
  } catch (err) {
    specsStopped = true;
    // What aidb before 0.5.0 answers.
    if (/unrecognized subcommand/.test(String(err.stderr))) return 'storing specs needs aidb 0.5.0 or newer';
    return failureReason(err);
  }
}

module.exports = { aidbCommand, detectAidb, aidbEnabled, recallLine, recordStep, recordSpecs };
