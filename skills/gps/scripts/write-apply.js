#!/usr/bin/env node

/**
 * write-apply.js [--json]
 *
 * /gps write, step 2 (after write-prepare.js and Claude's payload).
 * Applies the payload Claude wrote to <sessionDir>/.write-payload.md:
 * checks it against the pending phase's headings, fills resume.md or
 * plan.md, writes the plan's
 * NN-<slug>.md tickets (removing the [slug] stubs older sessions have),
 * then deletes the payload. Writes nothing unless every check passes. The
 * tickets are written before plan.md, so a write that fails halfway leaves
 * the plan pending and the same payload can simply be applied again.
 *
 * Plan phase in a GitHub project (github.enabled in .work/gps-config.json),
 * for a session without a branch yet: also creates the session branch named
 * by the payload's "**Branch:**" field (from the current HEAD) and records
 * it in .session-config.json as `git`, for /gps finish to open the PR.
 * Bounded sessions (no plan) never get a branch.
 *
 * Plan phase: then commits .work/ (the resume, plan and tickets) on its own,
 * after the branch is created; a failed commit only warns.
 *
 * Spec mode (.work/specs/ exists), grill phase: the payload's "--- spec: <capability> ---" delta blocks
 * (or "**Spec:** No spec change: <reason>"; Small work may omit both) are checked against
 * the living specs and saved as 01-grill/spec/<capability>.md before resume.md.
 *
 * Grill phase of a `kind: "issue"` session (/gps start --issue) in a GitHub project:
 * also files the GitHub issue from the resume sections and records it in
 * .session-config.json as `issue`. If gh fails nothing is written.
 */

const fs = require('fs');
const path = require('path');
const { main } = require('./lib/cli');
const { resolveSession } = require('./lib/session-store');
const { resolveWriteTarget, placeholderTester, checkPlanWritten } = require('./lib/write-target');
const { recordEvent, sessionPath } = require('./lib/history');
const {
  PAYLOAD_FILENAME,
  phaseFilePath,
  loadPhaseFile,
  expectedHeadings,
  expectedFields,
  parsePayload,
  validatePayload,
  validateSpecPayload,
  renderPhaseFile,
  renderTicket,
} = require('./lib/write-payload');
const { validateBranchName, createSessionBranch, renameBranch, remoteBranchExists, currentBranch, commitWorkDir, describeWorkCommit } = require('./lib/git');
const { createIssue, buildIssueBody } = require('./lib/github');
const { githubEnabled } = require('./lib/project-config');
const { isSpecMode, readLivingSpecs, sessionDeltaPath } = require('./lib/spec-store');
const { computeSessionState } = require('./lib/phase');
const { GpsError, replaceFile, writeJsonAtomic } = require('./lib/guard');

const NOTHING_PENDING_HINT = {
  'plan-not-started': 'Run /gps plan first.',
};

function nothingPendingHint(reason, sessionDir, config) {
  if (NOTHING_PENDING_HINT[reason]) return NOTHING_PENDING_HINT[reason];
  const { command, why } = computeSessionState(sessionDir, config).suggestedNext;
  return `Both phases are written. Next: ${command} — ${why}`;
}

function apply({ projectRoot, warn }) {
  const { sessionId, sessionDir, configPath, config } = resolveSession(projectRoot);
  const { target, reason } = resolveWriteTarget(sessionDir);
  if (target === 'none') {
    throw new GpsError('Nothing to write for this session.', nothingPendingHint(reason, sessionDir, config));
  }

  const payloadPath = path.join(sessionDir, PAYLOAD_FILENAME);
  if (!fs.existsSync(payloadPath)) {
    throw new GpsError(
      `No payload at ${payloadPath}.`,
      'Run write-prepare.js, write the filled skeleton to its payload path, then run this again.'
    );
  }

  const current = loadPhaseFile(sessionDir, target, config);
  const specMode = target === 'grill' && isSpecMode(projectRoot);
  const payload = parsePayload(fs.readFileSync(payloadPath, 'utf-8'), { specs: specMode });
  const isUnfilled = placeholderTester(sessionDir);
  const errors = validatePayload(payload, {
    expectedHeadings: expectedHeadings(current),
    expectedFields: expectedFields(current),
    phase: target,
    isUnfilled,
  });

  if (specMode) errors.push(...validateSpecPayload(payload, { living: readLivingSpecs(projectRoot), isUnfilled }));

  const targetPath = phaseFilePath(sessionDir, target);
  const rendered = renderPhaseFile(current, payload.sections, payload.fields);
  if (errors.length === 0 && isUnfilled(rendered)) {
    errors.push(`${path.basename(targetPath)} would still have a placeholder outside the payload's reach (e.g. a hand-edited header line). Remove it from ${targetPath} by hand.`);
  }

  const branch = target === 'plan' && !config.git && githubEnabled(projectRoot) ? payload.fields.Branch || '' : null;
  if (branch !== null) errors.push(...validateBranchName(projectRoot, branch));
  // A worktree session already has its branch (made by start --worktree): the plan keeps it.
  let renameTo = null;
  const ownBranch = target === 'plan' && config.git && config.git.worktree_path ? config.git.branch : null;
  if (ownBranch) {
    const onBranch = currentBranch(projectRoot);
    if (onBranch !== ownBranch) {
      errors.push(`This worktree session works on branch ${ownBranch}, but ${onBranch || 'a detached HEAD'} is checked out here. Run it from ${config.git.worktree_path}, or git switch ${ownBranch}.`);
    }
    const asked = payload.fields.Branch && payload.fields.Branch.trim();
    if (asked && asked !== ownBranch) {
      if (config.git.pr_url || remoteBranchExists(projectRoot, ownBranch)) {
        warn(`"**Branch:** ${asked}" is ignored: ${ownBranch} is already pushed, so the worktree session keeps it.`);
      } else {
        errors.push(...validateBranchName(projectRoot, asked).filter((e) => !/^Missing field/.test(e)));
        renameTo = asked;
      }
    }
  }
  const issueWanted = target === 'grill' && config.kind === 'issue' && !config.issue && githubEnabled(projectRoot);

  const ticketsDir = path.join(sessionDir, '02-plan', 'tickets');
  const stubs = [];
  if (target === 'plan' && fs.existsSync(ticketsDir)) {
    // A ticket the payload names is replaced (left by a failed earlier run);
    // any other existing ticket would silently join the plan, so it is refused.
    const named = new Set(payload.tickets.map((t) => t.fileName));
    for (const fileName of fs.readdirSync(ticketsDir).filter((f) => f.endsWith('.md'))) {
      if (fileName.includes('[slug]')) stubs.push(fileName);
      else if (!named.has(fileName)) errors.push(`02-plan/tickets/${fileName} already exists and is not in the payload. Move or delete it.`);
    }
  }

  if (errors.length > 0) {
    throw new GpsError(
      `The payload is not ready (nothing was written):\n   - ${errors.join('\n   - ')}`,
      `Fix the listed problem(s) and run write-apply.js again. The prepared payload remains at ${payloadPath}.`
    );
  }

  // A worktree session's provisional branch is renamed first: if git refuses, nothing is written.
  let renamed = null;
  if (renameTo) {
    const from = config.git.branch;
    try {
      renameBranch(projectRoot, from, renameTo);
    } catch (err) {
      throw new GpsError(`${err.message} (nothing was written).`,
        `Fix the problem (or change "**Branch:**" in ${payloadPath}) and run write-apply.js again.`);
    }
    config.git.branch = renameTo;
    writeJsonAtomic(configPath, config);
    recordEvent(configPath, config, sessionDir, { event: 'branch_renamed', detail: { from, to: renameTo } });
    renamed = { from, to: renameTo };
  }

  // The branch is created first: if git refuses, nothing is written.
  let gitInfo = null;
  if (branch) {
    try {
      gitInfo = createSessionBranch(projectRoot, branch);
    } catch (err) {
      throw new GpsError(`${err.message} (nothing was written).`,
        `Fix the problem (or change "**Branch:**" in ${payloadPath}) and run write-apply.js again.`);
    }
    // Recorded at once: if a later write fails, the retry sees config.git and
    // skips the branch instead of failing on a branch that already exists.
    config.git = gitInfo;
    writeJsonAtomic(configPath, config);
    recordEvent(configPath, config, sessionDir, {
      event: 'branch_created',
      detail: { branch: gitInfo.branch, base: gitInfo.base_branch },
      at: gitInfo.branch_created_at,
    });
  }

  // Same rule for the issue: if gh refuses, nothing is written.
  let issue = null;
  if (issueWanted) {
    try {
      issue = createIssue(projectRoot, { title: config.feature_name, body: buildIssueBody(payload.sections, sessionId) });
    } catch (err) {
      throw new GpsError(`${err.message} (nothing was written).`,
        `Fix the problem (check that gh is installed and logged in) and run write-apply.js again.`);
    }
    // Recorded at once: if resume.md then fails to write, the retry sees
    // config.issue and files no second issue.
    config.issue = issue;
    writeJsonAtomic(configPath, config);
    recordEvent(configPath, config, sessionDir, {
      event: 'issue_created',
      files: ['01-grill/resume.md'],
      detail: { number: issue.number, url: issue.url },
      at: issue.created_at,
    });
  }

  if (target === 'plan') {
    fs.mkdirSync(ticketsDir, { recursive: true });
    for (const ticket of payload.tickets) {
      replaceFile(path.join(ticketsDir, ticket.fileName), renderTicket(ticket));
    }
    for (const stub of stubs) fs.unlinkSync(path.join(ticketsDir, stub));
  }
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  // Deltas first: resume.md is what marks the grill as written, so a failed write is retried whole.
  const deltaFiles = payload.specs.map(({ capability, body }) => {
    const file = sessionDeltaPath(sessionDir, capability);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    replaceFile(file, `${body}\n`);
    return sessionPath(sessionDir, file);
  });
  replaceFile(targetPath, rendered);

  if (target === 'grill') {
    recordEvent(configPath, config, sessionDir, { event: 'grill_written', files: ['01-grill/resume.md', ...deltaFiles] });
    fs.unlinkSync(payloadPath);
    const lines = [`✅ Grill written for ${sessionId}: ${targetPath}`];
    if (issue) lines.push(`📌 Issue #${issue.number}: ${issue.url}`);
    lines.push('Next: /gps plan (bounded work skips the plan: implement it on the current branch, then /gps finish).');
    return { text: lines.join('\n'), data: { sessionId, phase: 'grill', path: targetPath, issue } };
  }

  const { tickets, skipped } = checkPlanWritten(sessionDir);
  for (const fileName of skipped) warn(`Skipped ${fileName}: ticket files must be named NN-<slug>.md`);
  recordEvent(configPath, config, sessionDir, {
    event: 'plan_written',
    files: ['02-plan/plan.md', ...tickets.map((t) => sessionPath(sessionDir, t.ticketPath))],
    detail: { tickets: tickets.length },
  });
  fs.unlinkSync(payloadPath);
  const record = commitWorkDir(projectRoot, `chore(gps): plan ${sessionId}`);
  const lines = [`✅ Plan written for ${sessionId}: ${tickets.length} ticket(s).`];
  if (renamed) lines.push(`🌿 Branch renamed ${renamed.from} → ${renamed.to}; /gps finish delivers it.`);
  if (gitInfo) lines.push(`🌿 Working on branch ${gitInfo.branch} (from ${gitInfo.base_branch}); /gps finish opens the PR.`);
  const recorded = describeWorkCommit(record);
  if (recorded.line) lines.push(recorded.line);
  if (recorded.warning) warn(recorded.warning);
  lines.push('Next: /gps ship');
  return {
    text: lines.join('\n'),
    data: { sessionId, phase: 'plan', path: targetPath, tickets: tickets.map((t) => `${t.num}-${t.slug}`), git: gitInfo, record },
  };
}

main({ usage: 'write-apply.js [--json]', run: apply });
