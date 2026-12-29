// skills/gps/scripts/lib/aidb.js
//
// The one module that talks to `aidb`. A leaf: it needs only ./guard and
// Node built-ins, so any lib may require it without a cycle.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { readJson } = require('./guard');

const TIMEOUT_MS = 10000;
// Set by the first step that could not be stored: a command waits and warns once.
let stopped = false;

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

module.exports = { aidbCommand, detectAidb, aidbEnabled, recordStep };
