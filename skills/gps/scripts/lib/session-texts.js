// skills/gps/scripts/lib/session-texts.js
//
// The current session's design, spec changes, plan and tickets as text, for
// tools that show them (docs/SESSION-TEXTS.md, decision 0029). Each is a
// draft (the pending write payload), saved, or none. Read-only: it resolves
// the session without the pointer repair other scripts do.

const fs = require('fs');
const path = require('path');
const { sessionsDirOf, resolveCurrentPointer, pointerError, resolveSession } = require('./session-store');
const { resolveWriteTarget } = require('./write-target');
const { phaseFilePath } = require('./write-payload');
const { readDraft, SUBJECTS } = require('./draft');
const { readSessionDeltas } = require('./spec-store');
const { parseDelta, requirementText } = require('./spec');
const { listTickets } = require('./ticket-queue');
const { emptyStatusReport } = require('./status');

// Its own number, apart from the status schema: renaming or removing a field
// bumps it, adding one does not.
const SESSION_TEXTS_SCHEMA = 1;

// What an unfinished draft still has to fill is the payload's business, not the reader's.
const withoutMarkers = (text) => text.replace(/<!--\s*gps:fill\b[\s\S]*?(-->|$)/g, '');

const NONE = {
  design: { state: 'none', text: null },
  specChanges: { state: 'none', capabilities: [] },
  plan: { state: 'none', text: null },
  tickets: { state: 'none', items: [] },
  draft: null,
  approval: null,
};

function capabilityChange(name, delta) {
  const withText = (requirements) => requirements.map((r) => ({ name: r.name, text: requirementText(r) }));
  return {
    name, purpose: delta.purpose, added: withText(delta.added), modified: withText(delta.modified),
    removed: delta.removed, renamed: delta.renamed,
  };
}

function savedTexts(sessionDir, { design, plan }) {
  const read = (phase) => fs.readFileSync(phaseFilePath(sessionDir, phase), 'utf-8');
  const texts = {};
  if (design) {
    texts.design = { state: 'saved', text: read('grill') };
    texts.specChanges = {
      state: 'saved', capabilities: readSessionDeltas(sessionDir).map(({ capability, delta }) => capabilityChange(capability, delta)),
    };
  }
  if (plan) {
    texts.plan = { state: 'saved', text: read('plan') };
    texts.tickets = {
      state: 'saved',
      items: listTickets(sessionDir).tickets.map(({ num, slug, ticketPath }) => ({ num, slug, text: fs.readFileSync(ticketPath, 'utf-8') })),
    };
  }
  return texts;
}

function draftTexts(draft) {
  const text = withoutMarkers(draft.text);
  const common = {
    draft: { target: SUBJECTS[draft.target], fingerprint: draft.fingerprint, problems: draft.problems },
    approval: draft.approval,
  };
  if (draft.target === 'grill') {
    return {
      ...common,
      design: { state: 'draft', text },
      specChanges: {
        state: 'draft',
        capabilities: draft.deltas.map((d) => capabilityChange(d.capability, parseDelta(withoutMarkers(d.text)))),
      },
    };
  }
  return {
    ...common,
    plan: { state: 'draft', text },
    tickets: { state: 'draft', items: draft.tickets.map((t) => ({ num: t.num, slug: t.slug, text: withoutMarkers(t.text) })) },
  };
}

function buildSessionTexts(projectRoot) {
  const sessionsDir = sessionsDirOf(projectRoot);
  if (!fs.existsSync(sessionsDir)) {
    return { sessionId: null, currentProblem: emptyStatusReport('no-work-dir').currentProblem, ...NONE };
  }
  const pointer = resolveCurrentPointer(sessionsDir, { readOnly: true });
  if (pointer.problem) {
    const { message, hint } = pointerError(sessionsDir, pointer);
    return { sessionId: null, currentProblem: { code: pointer.problem, message, hint }, ...NONE };
  }
  const session = resolveSession(projectRoot, { readOnly: true });
  const { target, reason } = resolveWriteTarget(session.sessionDir);
  const draft = readDraft(projectRoot, session);
  return {
    sessionId: session.sessionId,
    currentProblem: null,
    ...NONE,
    ...savedTexts(session.sessionDir, { design: target !== 'grill', plan: reason === 'complete' }),
    ...(draft ? draftTexts(draft) : {}),
  };
}

function renderSessionTexts(texts) {
  if (!texts.sessionId) return `${texts.currentProblem.message}\n${texts.currentProblem.hint}`;
  const { design, specChanges, plan, tickets, draft, approval } = texts;
  const lines = [
    `Session: ${texts.sessionId}`,
    `Design: ${design.state}`,
    `Spec changes: ${specChanges.state}${specChanges.capabilities.length > 0 ? ` (${specChanges.capabilities.map((c) => c.name).join(', ')})` : ''}`,
    `Plan: ${plan.state}`,
    `Tickets: ${tickets.state}${tickets.items.length > 0 ? ` (${tickets.items.length})` : ''}`,
  ];
  if (draft) lines.push(`Draft: ${draft.target} ${draft.fingerprint}`);
  if (draft && draft.problems.length > 0) lines.push('The draft cannot be saved yet:', ...draft.problems.map((p) => `- ${p}`));
  if (approval) lines.push(`Waiting for approval: ${approval.question}`);
  return lines.join('\n');
}

module.exports = { SESSION_TEXTS_SCHEMA, buildSessionTexts, renderSessionTexts };
