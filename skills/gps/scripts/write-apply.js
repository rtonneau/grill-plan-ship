#!/usr/bin/env node

/**
 * write-apply.js [--check | --draft <fingerprint>] [--json]
 *
 * /gps write, step 2 (after write-prepare.js and Claude's payload).
 * Applies the payload Claude wrote to <sessionDir>/.write-payload.md:
 * checks it against the pending phase's headings, fills resume.md or
 * plan.md, writes the plan's
 * NN-<slug>.md tickets (removing the [slug] stubs older sessions have),
 * then deletes the payload. Writes nothing unless every check passes (they
 * live in lib/draft.js). The
 * tickets are written before plan.md, so a write that fails halfway leaves
 * the plan pending and the same payload can simply be applied again.
 *
 * --check runs every check of a save and writes nothing: no file, branch,
 * event or issue. It prints the draft's fingerprint and, when the draft
 * needs the user's approval, the exact question and answers.
 * --draft saves only when the payload still is that draft, so what the user
 * approved is what gets saved (decision 0029).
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
const { resolveWriteTarget, checkPlanWritten } = require('./lib/write-target');
const { recordEvent, sessionPath } = require('./lib/history');
const { PAYLOAD_FILENAME } = require('./lib/write-payload');
const { REQUEST_CHANGES, SUBJECTS, readDraft } = require('./lib/draft');
const { createSessionBranch, renameBranch, commitWorkDir, describeWorkCommit } = require('./lib/git');
const { createIssue, buildIssueBody } = require('./lib/github');
const { githubEnabled } = require('./lib/project-config');
const { sessionDeltaPath } = require('./lib/spec-store');
const { computeSessionState } = require('./lib/phase');
const { GpsError, UsageError, replaceFile, writeJsonAtomic } = require('./lib/guard');

const NOTHING_PENDING_HINT = {
  'plan-not-started': 'Run /gps plan first.',
};

function nothingPendingHint(reason, sessionDir, config) {
  if (NOTHING_PENDING_HINT[reason]) return NOTHING_PENDING_HINT[reason];
  const { command, why } = computeSessionState(sessionDir, config).suggestedNext;
  return `Both phases are written. Next: ${command} — ${why}`;
}

// The session's draft, refused while it has a problem.
function readyDraft(projectRoot, session) {
  const { sessionDir, config } = session;
  const { target, reason } = resolveWriteTarget(sessionDir);
  if (target === 'none') {
    throw new GpsError('Nothing to write for this session.', nothingPendingHint(reason, sessionDir, config));
  }
  const draft = readDraft(projectRoot, session);
  if (!draft) {
    throw new GpsError(
      `No payload at ${path.join(sessionDir, PAYLOAD_FILENAME)}.`,
      'Run write-prepare.js, write the filled skeleton to its payload path, then run this again.'
    );
  }
  if (draft.problems.length > 0) {
    throw new GpsError(
      `The payload is not ready (nothing was written):\n   - ${draft.problems.join('\n   - ')}`,
      `Fix the listed problem(s) and run write-apply.js --check again. The prepared payload remains at ${draft.payloadPath}.`
    );
  }
  return draft;
}

function check({ projectRoot, warn }) {
  const session = resolveSession(projectRoot, { readOnly: true });
  const { fingerprint, target, payloadPath, approval, warnings } = readyDraft(projectRoot, session);
  warnings.forEach(warn);
  const subject = SUBJECTS[target];
  const answers = approval ? [approval.approve, REQUEST_CHANGES] : [];
  const save = `write-apply.js --draft ${fingerprint}`;
  const lines = [
    `✅ The ${subject} draft of ${session.sessionId} passes every check; nothing was written.`,
    `Draft: ${fingerprint}`,
  ];
  if (approval) {
    lines.push(`Question: ${approval.question}`, `Answers: ${answers.join(' | ')}`,
      `Draft file: ${path.relative(projectRoot, payloadPath).split(path.sep).join('/')}`,
      `Next: ask exactly that question with exactly those answers. The user has not seen the draft: give "${approval.approve}" the whole ${subject} as its preview, copied word for word, and the draft file in its description. On "${approval.approve}", ${save}.`);
  } else if (target === 'grill') {
    lines.push('No approval needed (Small work).', `Next: ${save}.`);
  } else {
    lines.push('No approval needed: the design approval covers this plan.', 'Next: /gps ship saves and implements it.');
  }
  return { text: lines.join('\n'), data: { sessionId: session.sessionId, target: subject, fingerprint, approval, answers } };
}

function apply({ projectRoot, warn, options }) {
  const session = resolveSession(projectRoot);
  const { sessionId, sessionDir, configPath, config } = session;
  const draft = readyDraft(projectRoot, session);
  const { target, payload, payloadPath, targetPath, branch, renameTo } = draft;
  if (options.draft !== null && options.draft !== draft.fingerprint) {
    throw new GpsError(
      `The draft is not ${options.draft} any more: it is ${draft.fingerprint} (nothing was written).`,
      'It changed after it was shown. Run write-apply.js --check, show the draft and ask again.'
    );
  }
  draft.warnings.forEach(warn);
  const ticketsDir = path.join(sessionDir, '02-plan', 'tickets');
  const issueWanted = target === 'grill' && config.kind === 'issue' && !config.issue && githubEnabled(projectRoot);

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
    for (const ticket of draft.tickets) replaceFile(path.join(ticketsDir, ticket.fileName), ticket.text);
    for (const stub of draft.stubs) fs.unlinkSync(path.join(ticketsDir, stub));
  }
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  // Deltas first: resume.md is what marks the grill as written, so a failed write is retried whole.
  const deltaFiles = draft.deltas.map(({ capability, text }) => {
    const file = sessionDeltaPath(sessionDir, capability);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    replaceFile(file, text);
    return sessionPath(sessionDir, file);
  });
  replaceFile(targetPath, draft.text);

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

main({
  usage: 'write-apply.js [--check | --draft <fingerprint>] [--json]',
  options: { check: 'boolean', draft: 'string' },
  run(context) {
    const { check: checkOnly, draft } = context.options;
    if (checkOnly && draft !== null) throw new UsageError('--check and --draft cannot be used together.');
    return checkOnly ? check(context) : apply(context);
  },
});
