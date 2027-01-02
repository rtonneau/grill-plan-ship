// skills/gps/scripts/lib/draft.js
//
// The draft of the current session: the pending phase's write payload, read
// once, rendered as a save would write it and checked as a save would check
// it. Nothing here writes. write-apply.js saves from this result and
// session-texts.js shows it, so what is approved is what gets saved.
//
// Also the approval gate (decision 0029): which drafts need the user's yes,
// and the exact question and answers, which outside tools match on.

const fs = require('fs');
const path = require('path');
const { createHash } = require('crypto');
const { parseTicketFilename, byNumber } = require('./ticket-queue');
const { resolveWriteTarget, placeholderTester } = require('./write-target');
const {
  PAYLOAD_FILENAME, phaseFilePath, loadPhaseFile, expectedHeadings, expectedFields,
  parsePayload, validatePayload, validateSpecPayload, renderPhaseFile, renderTicket,
} = require('./write-payload');
const { validateBranchName, remoteBranchExists, currentBranch } = require('./git');
const { githubEnabled } = require('./project-config');
const { isSpecMode, readLivingSpecs } = require('./spec-store');
const { parseWorkSize } = require('./work-size');

const APPROVE = 'Approve';
const REQUEST_CHANGES = 'Request changes';
// What a user approves, by write target: the grill is the design to them.
const SUBJECTS = { grill: 'design', plan: 'plan' };

// Any change of the payload's bytes changes it; the same text in another
// session or phase has another one.
function fingerprintOf(sessionId, target, bytes) {
  return createHash('sha256').update(`${sessionId}\n${target}\n`).update(bytes).digest('hex').slice(0, 16);
}

// { target, question, approve } when this draft needs the user's yes, else
// null: a design except in Small work, a plan only for High-risk work. A size
// that cannot be read asks, rather than skip a gate.
function approvalFor(sessionId, target, sizeText) {
  const parsed = parseWorkSize(sizeText);
  const size = parsed && parsed.size;
  const gated = target === 'grill' ? size !== 'Small' : size !== 'Small' && size !== 'Standard';
  if (!gated) return null;
  const subject = SUBJECTS[target];
  return { target: subject, question: `Approve the ${subject} of ${sessionId}?`, approve: APPROVE };
}

// A badly named ticket cannot be saved, but it can still be shown.
function draftTicket(ticket) {
  const { fileName, name, body } = ticket;
  const parsed = parseTicketFilename(fileName);
  return parsed ? { fileName, ...parsed, text: renderTicket(ticket) } : { fileName, num: null, slug: name, text: `${body}\n` };
}

const sizeIn = (resumeText) => parsePayload(resumeText).fields.Size;

// What the plan's "**Branch:**" field means for this session: the branch to
// create, or the new name of a worktree session's own branch.
function planBranch(projectRoot, config, payload) {
  const problems = [];
  const warnings = [];
  const asked = (payload.fields.Branch || '').trim();
  if (!config.git) {
    if (!githubEnabled(projectRoot)) return { problems, warnings, create: null, renameTo: null };
    problems.push(...validateBranchName(projectRoot, asked));
    return { problems, warnings, create: asked, renameTo: null };
  }
  // A worktree session already has its branch (made by start --worktree): the plan keeps it.
  const own = config.git.worktree_path ? config.git.branch : null;
  let renameTo = null;
  if (own) {
    const onBranch = currentBranch(projectRoot);
    if (onBranch !== own) {
      problems.push(`This worktree session works on branch ${own}, but ${onBranch || 'a detached HEAD'} is checked out here. Run it from ${config.git.worktree_path}, or git switch ${own}.`);
    }
    if (asked && asked !== own) {
      if (config.git.pr_url || remoteBranchExists(projectRoot, own)) {
        warnings.push(`"**Branch:** ${asked}" is ignored: ${own} is already pushed, so the worktree session keeps it.`);
      } else {
        problems.push(...validateBranchName(projectRoot, asked));
        renameTo = asked;
      }
    }
  }
  return { problems, warnings, create: null, renameTo };
}

// The draft of `session` (resolveSession's result), or null when no phase is
// pending or no payload was written:
//   target       'grill' | 'plan'            fingerprint  16 hex digits
//   payload      parsePayload's result       payloadPath, targetPath
//   text         the phase file as a save would write it
//   tickets      [{ fileName, num, slug, text }] in execution order (num null when the name is not NN-<slug>)
//   deltas       [{ capability, text }]
//   stubs        [slug] ticket files of older sessions that a save removes
//   branch       the session branch a save creates, or null
//   renameTo     the new name of a worktree session's branch, or null
//   problems     why a save would refuse it  warnings     what a save would warn about
//   approval     approvalFor's result, null while there are problems
function readDraft(projectRoot, { sessionId, sessionDir, config }) {
  const { target } = resolveWriteTarget(sessionDir);
  const payloadPath = path.join(sessionDir, PAYLOAD_FILENAME);
  if (target === 'none' || !fs.existsSync(payloadPath)) return null;

  const bytes = fs.readFileSync(payloadPath);
  const current = loadPhaseFile(sessionDir, target, config);
  const targetPath = phaseFilePath(sessionDir, target);
  const specMode = target === 'grill' && isSpecMode(projectRoot);
  const payload = parsePayload(bytes.toString('utf-8'), { specs: specMode });
  const isUnfilled = placeholderTester(sessionDir);

  const problems = validatePayload(payload, {
    expectedHeadings: expectedHeadings(current), expectedFields: expectedFields(current), phase: target, isUnfilled,
  });
  if (specMode) problems.push(...validateSpecPayload(payload, { living: readLivingSpecs(projectRoot), isUnfilled }));
  const text = renderPhaseFile(current, payload.sections, payload.fields);
  if (problems.length === 0 && isUnfilled(text)) {
    problems.push(`${path.basename(targetPath)} would still have a placeholder outside the payload's reach (e.g. a hand-edited header line). Remove it from ${targetPath} by hand.`);
  }

  const branch = target === 'plan'
    ? planBranch(projectRoot, config, payload)
    : { problems: [], warnings: [], create: null, renameTo: null };
  problems.push(...branch.problems);

  const ticketsDir = path.join(sessionDir, '02-plan', 'tickets');
  const stubs = [];
  if (target === 'plan' && fs.existsSync(ticketsDir)) {
    // A ticket the payload names is replaced (left by a failed earlier run);
    // any other existing ticket would silently join the plan, so it is refused.
    const named = new Set(payload.tickets.map((t) => t.fileName));
    for (const fileName of fs.readdirSync(ticketsDir).filter((f) => f.endsWith('.md'))) {
      if (fileName.includes('[slug]')) stubs.push(fileName);
      else if (!named.has(fileName)) problems.push(`02-plan/tickets/${fileName} already exists and is not in the payload. Move or delete it.`);
    }
  }

  const size = target === 'grill'
    ? sizeIn(text) || payload.fields.Size
    : sizeIn(loadPhaseFile(sessionDir, 'grill', config));
  return {
    target, payload, payloadPath, targetPath, text, stubs, problems,
    fingerprint: fingerprintOf(sessionId, target, bytes),
    tickets: payload.tickets.map(draftTicket).sort(byNumber),
    deltas: payload.specs.map(({ capability, body }) => ({ capability, text: `${body}\n` }))
      .sort((a, b) => (`${a.capability}.md` < `${b.capability}.md` ? -1 : 1)), // the order of their files once saved
    branch: branch.create,
    renameTo: branch.renameTo,
    warnings: branch.warnings,
    approval: problems.length > 0 ? null : approvalFor(sessionId, target, size),
  };
}

module.exports = { APPROVE, REQUEST_CHANGES, SUBJECTS, fingerprintOf, approvalFor, readDraft };
