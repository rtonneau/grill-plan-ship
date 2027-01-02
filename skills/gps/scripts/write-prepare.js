#!/usr/bin/env node

/**
 * write-prepare.js [--json]
 *
 * /gps write, step 1: detects which phase (grill or plan) still needs its
 * output saved and prints the payload skeleton for it: header fields,
 * "## " sections and (plan) a ticket block, each gap marked with
 * <!-- gps:fill … -->. Claude writes the filled skeleton to the printed
 * payload path; write-apply.js checks it (--check), then turns it into the phase's files. On the plan
 * phase of a GitHub project the skeleton also asks for the session branch.
 * Nothing pending is not an error: it says what to run instead.
 */

const fs = require('fs');
const path = require('path');
const { main } = require('./lib/cli');
const { resolveWriteTarget } = require('./lib/write-target');
const { resolveSession } = require('./lib/session-store');
const { PAYLOAD_FILENAME, loadPhaseFile, expectedHeadings, expectedFields, buildSkeleton } = require('./lib/write-payload');
const { isSpecMode, readLivingSpecs } = require('./lib/spec-store');
const { BRANCH_TYPES, BRANCH_PATTERN } = require('./lib/git');
const { githubEnabled } = require('./lib/project-config');
const { computeSessionState } = require('./lib/phase');

const NOTHING_PENDING = {
  'plan-not-started': 'Nothing to write: the grill is saved and no plan is started. Next: /gps plan (bounded work: implement it, then /gps finish).',
};

// 'complete' has no fixed next command: it depends on the tickets left.
function nothingPending(reason, sessionDir, config) {
  if (NOTHING_PENDING[reason]) return NOTHING_PENDING[reason];
  const { command, why } = computeSessionState(sessionDir, config).suggestedNext;
  return `Nothing to write: the grill and the plan are saved. Next: ${command} — ${why}`;
}

main({
  usage: 'write-prepare.js [--json]',
  run({ projectRoot }) {
    const { sessionId, sessionDir, config } = resolveSession(projectRoot);
    const result = resolveWriteTarget(sessionDir);
    if (result.target === 'none') {
      return { text: nothingPending(result.reason, sessionDir, config), data: { sessionId, sessionDir, ...result } };
    }

    const phaseFile = loadPhaseFile(sessionDir, result.target, config);
    const payloadPath = path.join(sessionDir, PAYLOAD_FILENAME);
    const existingPayload = fs.existsSync(payloadPath);
    const fields = expectedFields(phaseFile);
    const extraFields = [];
    // GitHub projects: the plan payload also names the session branch
    // (unless the session already has one); write-apply.js creates it.
    if (result.target === 'plan' && !config.git && githubEnabled(projectRoot)) {
      fields.unshift('Branch');
      extraFields.push(`**Branch:** <!-- gps:fill ${BRANCH_PATTERN}: the type that fits (${BRANCH_TYPES.join(', ')}), then a short slug naming the change -->`);
    } else if (result.target === 'plan' && config.git && config.git.worktree_path) {
      // A worktree session got a provisional branch at start: the plan may rename it.
      fields.unshift('Branch');
      extraFields.push(`**Branch:** <!-- gps:fill ${config.git.branch} to keep it, or a better ${BRANCH_PATTERN} name now that the plan says what the change is; write-apply.js renames the branch -->`);
    }
    const specMode = result.target === 'grill' && isSpecMode(projectRoot);
    const skeleton = buildSkeleton(phaseFile, result.target, extraFields, { spec: specMode });

    const lines = [
      `Pending: the ${result.target} phase of ${sessionId}.`,
      existingPayload
        ? `A draft is already at ${payloadPath}: keep it, and fix it in place (Read, then Edit) where it needs a change.`
        : `Write the payload to ${payloadPath} in one Write call.`,
      'Write what was settled with the user into the skeleton below: replace every <!-- gps:fill … --> marker, '
        + 'and keep the headings and their order.',
    ];
    if (result.target === 'plan') {
      lines.push('Repeat the ticket block once per ticket, renaming 01-<slug> (NN-<slug>, lowercase a-z 0-9 with -, _ or . between). '
        + 'Its **Model:** line takes one value, or delete the line for inherit.');
    }
    if (specMode) {
      const capabilities = readLivingSpecs(projectRoot).map((l) => l.capability);
      lines.push('Spec mode: after the sections, one `--- spec: <capability> ---` block per capability the change touches, in delta syntax '
        + `(living specs: ${capabilities.join(', ') || 'none yet'}). `
        + 'For no spec change, delete the block and add `**Spec:** No spec change: <reason>` before the first ## heading. Small work may omit both.');
    }
    lines.push('Then run write-apply.js --check: it saves nothing and prints what comes next (the approval question, or the save).', '', '````markdown', skeleton.trimEnd(), '````');

    return {
      text: lines.join('\n'),
      data: {
        sessionId, sessionDir, ...result, payloadPath, existingPayload, fields,
        sections: expectedHeadings(phaseFile),
        ...(fields.includes('Branch') && { branchPattern: BRANCH_PATTERN }),
        ...(result.target === 'plan' && { ticketSeparator: '--- ticket: NN-<slug> ---' }),
        ...(specMode && { specSeparator: '--- spec: <capability> ---' }),
        skeleton,
      },
    };
  },
});
