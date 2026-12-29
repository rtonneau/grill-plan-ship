// skills/gps/scripts/lib/aidb.js
//
// The one module that talks to `aidb`. A leaf: it needs only ./guard and
// Node built-ins, so any lib may require it without a cycle.

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { readJson } = require('./guard');

const TIMEOUT_MS = 10000;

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

// { found: true, version } or { found: false, reason }; never throws.
function detectAidb() {
  try {
    const aidb = aidbCommand();
    const out = execFileSync(aidb.file, [...aidb.prefix, '--version'], {
      encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'], timeout: timeoutMs(),
    });
    return { found: true, version: out.trim() };
  } catch (err) {
    let reason = String(err.stderr || '').trim().split('\n')[0] || err.message;
    if (err.code === 'ENOENT') reason = 'not on the PATH';
    else if (err.code === 'ETIMEDOUT') reason = `no answer within ${timeoutMs()} ms`;
    return { found: false, reason };
  }
}

// True only when .work/gps-config.json holds aidb.enabled: true. Never writes.
function aidbEnabled(projectRoot) {
  const filePath = path.join(projectRoot, '.work', 'gps-config.json');
  if (!fs.existsSync(filePath)) return false;
  const config = readJson(filePath, 'gps-config.json');
  return Boolean(config && config.aidb && config.aidb.enabled === true);
}

module.exports = { aidbCommand, detectAidb, aidbEnabled };
