#!/usr/bin/env node

/**
 * headless-run.js <number> [--role <implementer|reviewer>] [--base <sha>] [--auth <subscription|api-key>]
 *                 [--model <m>] [--effort <e>] [--max-budget-usd <n>] [--timeout <minutes>] [--json]
 *
 * /gps ship --headless: runs one ticket role as its own `claude -p` process,
 * with the brief of dispatch-prompt.js on stdin (decision 0020). Run
 * ticket-start.js <number> first. The auth mode is --auth, else GPS_AUTH, else
 * subscription; only api-key mode gives the child ANTHROPIC_API_KEY. The child
 * is killed when its first message reports another credential, permission mode
 * or tool set. The key is redacted from everything saved or printed. One run,
 * no retry. The parent owns acceptance, Git writes and session state.
 */

const fs = require('fs');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { mainAsync } = require('./lib/cli');
const { resolveSession } = require('./lib/session-store');
const { buildPrompt, subject, scratchDirOf, assertReviewBase } = require('./lib/role-brief');
const { ROLES } = require('./lib/host-dispatch');
const { TICKET_MODELS, TICKET_EFFORTS } = require('./lib/ticket-queue');
const { resolveAuthMode, childEnv, keyToRedact, redact, EXPECTED_SOURCE } = require('./lib/headless-auth');
const { resolveClaude, claudeArgs, parseEvent, initProblem, finalLine } = require('./lib/claude-cli');
const { shipSettings } = require('./lib/project-config');
const { GpsError, UsageError } = require('./lib/guard');

const HEADLESS_ROLES = ['implementer', 'reviewer'];
const SHA = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i;
const DEFAULT_TIMEOUT_MINUTES = 60;
const MAX_TIMEOUT_MINUTES = 24 * 60;
const STDERR_TAIL = 2000;

function positiveNumber(value, flag) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) throw new UsageError(`${flag} must be a positive number.`);
  return number;
}

function checkArgs([arg], options) {
  const role = options.role || 'implementer';
  if (!HEADLESS_ROLES.includes(role)) throw new UsageError(`--role must be one of: ${HEADLESS_ROLES.join(', ')}.`);
  if (!/^\d+$/.test(arg)) throw new UsageError(`Invalid ticket number: ${arg}`);
  if (ROLES[role].base && !SHA.test(options.base || '')) throw new UsageError(`--base must be a full commit SHA for ${role} runs.`);
  if (!ROLES[role].base && options.base !== null) throw new UsageError('--base is only used by the reviewer role.');
  if (options.model !== null && !TICKET_MODELS.includes(options.model)) throw new UsageError(`--model must be one of: ${TICKET_MODELS.join(', ')}.`);
  if (options.effort !== null && !TICKET_EFFORTS.includes(options.effort)) throw new UsageError(`--effort must be one of: ${TICKET_EFFORTS.join(', ')}.`);
  const budget = options['max-budget-usd'] === null ? null : positiveNumber(options['max-budget-usd'], '--max-budget-usd');
  const minutes = options.timeout === null ? DEFAULT_TIMEOUT_MINUTES : positiveNumber(options.timeout, '--timeout');
  if (minutes > MAX_TIMEOUT_MINUTES) throw new UsageError(`--timeout is at most ${MAX_TIMEOUT_MINUTES} minutes.`);
  return { role, arg, budget, minutes };
}

// The child and whatever it started: claude's own subprocesses outlive a plain kill.
function killTree(child) {
  if (!child.pid || child.exitCode !== null) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(child.pid), '/t', '/f'], { stdio: 'ignore' });
  else {
    try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill('SIGKILL'); }
  }
}

// Runs the child once, saving its redacted stream as it arrives. Resolves with
// what it reported; never rejects for a child's failure.
function runChild({ claude, args, env, prompt, cwd, key, logPath, timeoutMs, check }) {
  return new Promise((resolve) => {
    const seen = { init: null, result: null, problem: null, timedOut: false, exitCode: null, stderr: '', spawnError: null };
    const child = spawn(claude.file, [...claude.prefix, ...args], { cwd, env, stdio: ['pipe', 'pipe', 'pipe'], detached: process.platform !== 'win32' });
    const stop = () => killTree(child);
    const onSignal = () => { stop(); process.exit(130); };
    process.once('SIGINT', onSignal);
    process.once('SIGTERM', onSignal);
    const timer = setTimeout(() => { seen.timedOut = true; stop(); }, timeoutMs);

    let pending = '';
    let stderr = '';
    const take = (raw) => {
      if (!raw.trim() || seen.problem) return;
      const line = redact(raw, key);
      fs.appendFileSync(logPath, `${line}\n`);
      const event = parseEvent(line);
      if (!event) return;
      if (event.type === 'system' && event.subtype === 'init' && !seen.init) {
        seen.init = event;
        seen.problem = check(event);
        if (seen.problem) stop();
      } else if (event.type === 'result') {
        seen.result = event;
      }
    };
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      const lines = (pending + chunk).split('\n');
      pending = lines.pop();
      lines.forEach(take);
    });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', (err) => { seen.spawnError = err.code || err.message; });
    child.stdin.on('error', () => {});
    child.stdin.end(prompt);
    child.on('close', (code) => {
      clearTimeout(timer);
      process.removeListener('SIGINT', onSignal);
      process.removeListener('SIGTERM', onSignal);
      take(pending);
      seen.exitCode = code;
      // Redact before cutting, so a cut cannot leave part of the key.
      seen.stderr = redact(stderr, key).trim().slice(-STDERR_TAIL);
      if (seen.stderr) fs.appendFileSync(logPath, `${JSON.stringify({ type: 'gps_stderr', text: seen.stderr })}\n`);
      resolve(seen);
    });
  });
}

// Why the run does not count, or null when it does.
function failureOf(role, seen, timeoutMinutes) {
  if (seen.spawnError) return `claude could not be started (${seen.spawnError})`;
  if (seen.problem) return seen.problem;
  if (seen.timedOut) return `the child did not finish within ${timeoutMinutes} minutes`;
  if (!seen.init) return `the child never reported how it started (exit ${seen.exitCode})`;
  const result = seen.result;
  if (!result) return `the child ended without a result (exit ${seen.exitCode})`;
  if (result.is_error || result.subtype !== 'success') {
    return `the child failed (${result.subtype}): ${String(result.result || (result.errors || []).join('; ')).slice(0, 500)}`;
  }
  if (seen.exitCode !== 0) return `claude exited with ${seen.exitCode}`;
  return finalLine(role, result.result) ? null : `the child's report has no final ${role} line`;
}

const money = (cost) => (typeof cost === 'number' ? `$${cost.toFixed(4)} (client-side estimate)` : 'unknown');

mainAsync({
  usage: 'headless-run.js <number> [--role <implementer|reviewer>] [--base <sha>] [--auth <subscription|api-key>] [--model <fast|medium|heavy|inherit>] [--effort <low|medium|high|xhigh|inherit>] [--max-budget-usd <n>] [--timeout <minutes>] [--json]',
  positionals: { min: 1, max: 1 },
  options: { role: 'string', base: 'string', auth: 'string', model: 'string', effort: 'string', 'max-budget-usd': 'string', timeout: 'string' },
  async run({ positionals, options, projectRoot }) {
    const { role, arg, budget, minutes } = checkArgs(positionals, options);
    const auth = resolveAuthMode(options.auth, process.env);
    const env = childEnv(auth, process.env);
    const key = keyToRedact(auth, process.env);
    const maxBudgetUsd = budget || shipSettings(projectRoot).maxBudgetUsd || null;
    const { sessionId, sessionDir, config } = resolveSession(projectRoot);
    const about = subject(role, ROLES[role], arg, sessionId, sessionDir, projectRoot);
    if (ROLES[role].base) assertReviewBase(projectRoot, options.base);
    const claude = resolveClaude();

    const scratchDir = scratchDirOf(sessionId, config);
    const prompt = buildPrompt(role, { ...about.vars, base: options.base, projectRoot, scratchDir });
    const model = options.model || about.model;
    const effort = options.effort || about.effort;
    const logDir = path.resolve(projectRoot, scratchDir, 'headless');
    fs.mkdirSync(logDir, { recursive: true });
    const logPath = path.join(logDir, `${about.id}-${role}-${new Date().toISOString().replace(/[:.]/g, '-')}.jsonl`);

    process.stderr.write(`🔑 Auth mode: ${auth}${auth === 'api-key' ? ' (billed to Console API credits)' : ' (Claude Code login; ANTHROPIC_API_KEY is not passed to the child)'}\n`);
    process.stderr.write(`Headless ${role} for ${about.label}: model ${model}, effort ${effort}, spend cap ${maxBudgetUsd ? `$${maxBudgetUsd}` : 'none'}.\n`);

    const expectedSource = EXPECTED_SOURCE[auth];
    const seen = await runChild({
      claude, env, prompt, key, logPath,
      cwd: projectRoot,
      args: claudeArgs({ role, model, effort, maxBudgetUsd }),
      timeoutMs: minutes * 60 * 1000,
      check: (init) => initProblem(init, { role, expectedSource }),
    });

    const result = seen.result || {};
    const denials = (result.permission_denials || []).map((d) => d.tool_name || 'unknown tool');
    const denied = denials.length ? `${denials.length} (${[...new Set(denials)].join(', ')})` : 'none';
    const failure = failureOf(role, seen, minutes);
    if (failure) {
      throw new GpsError(
        redact(`Headless ${role} failed: ${failure}. Auth mode ${auth}, cost ${money(result.total_cost_usd)}, permission denials: ${denied}.`, key),
        `Stream log: ${logPath}\n   ${seen.stderr ? `claude stderr: ${seen.stderr}\n   ` : ''}Follow Recovery in references/ship.md. Do not retry with another auth mode or a native spawn.`,
      );
    }

    const line = finalLine(role, result.result);
    const text = [
      `Headless ${role} for ${about.label} finished.`,
      `Auth mode: ${auth} (child reported apiKeySource ${seen.init.apiKeySource})`,
      `Cost: ${money(result.total_cost_usd)}`,
      `Permission denials: ${denied}`,
      `Stream log: ${logPath}`,
      'Child report:',
      '',
      '````',
      String(result.result).trim(),
      '````',
      '',
      `Final line: ${line}`,
      denials.length ? 'Next: a permission denial blocks the ticket (Recovery in references/ship.md).' : 'Next: assess the report as the parent (references/ship.md).',
    ].join('\n');
    return {
      text,
      data: {
        ticket: about.id, role, auth, apiKeySource: seen.init.apiKeySource, model, effort, maxBudgetUsd,
        costUsd: typeof result.total_cost_usd === 'number' ? result.total_cost_usd : null,
        permissionDenials: denials, finalLine: line, report: String(result.result), logPath,
      },
    };
  },
});
