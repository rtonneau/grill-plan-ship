// skills/gps/scripts/lib/role-brief.js
//
// A role's shared brief (assets/role-<role>.md) and what it is about, one
// ticket or a whole session. dispatch-prompt.js (native spawn) and
// headless-run.js (claude -p) build the same text from it.

const fs = require('fs');
const path = require('path');
const { GpsError } = require('./guard');
const { ROLES } = require('./host-dispatch');
const { findTicketByNumber } = require('./ticket-lookup');
const { loadTemplate, renderTemplate } = require('./templates');
const { commitExists } = require('./git');
const { PAYLOAD_FILENAME } = require('./write-payload');
const { isSpecMode, livingSpecPath, sessionDeltaPaths } = require('./spec-store');
const { recallLine } = require('./aidb');

// Ticket roles open with the ticket header, area roles with their area, others with the
// session header; the rules every role shares follow (with the AIDB link on, the
// lookup rule too), then the role's own brief.
function buildPrompt(role, vars) {
  const spec = ROLES[role];
  const context = loadTemplate((spec.ticket && 'role-context.md') || (spec.noSession && 'role-area-context.md') || 'role-session-context.md');
  const text = `${context}${loadTemplate('role-rules.md')}\n${loadTemplate(`role-${role}.md`)}`;
  const recall = recallLine(vars.projectRoot, 'brief');
  return renderTemplate(text, { role, ...vars, aidbRule: recall ? `\n${recall}` : '' }).trimEnd();
}

// What each role does with the session's spec delta; the {{ specRule }} slot of its brief.
const SPEC_RULES = {
  implementer: ' With a spec delta listed above, implement so the scenarios the criteria name hold and the listed living specs\' other requirements stay true; new tests may name a scenario (`scenario: <capability>/<name>`); report a spec mismatch instead of silently diverging.',
  reviewer: ' With a spec delta listed above, check the diff against the scenarios the criteria name and the listed requirements; a violated requirement or unmet scenario is a P1 finding.',
  'branch-reviewer': ' With a spec delta listed above, check the diff against its scenarios and the listed requirements; a violated requirement or unmet scenario is a P1 finding.',
  'plan-checker': ' With a spec delta listed above, report any delta scenario that no ticket\'s Acceptance Criteria name as `<capability>/<scenario>` in backticks, exactly.',
};

// The spec delta files of the session and the living specs of the capabilities they touch, as bullet lines (none outside spec mode or without a delta).
function specLines(projectRoot, sessionDir) {
  const deltas = isSpecMode(projectRoot) ? sessionDeltaPaths(sessionDir) : [];
  if (deltas.length === 0) return [];
  const living = deltas.map((file) => livingSpecPath(projectRoot, path.basename(file, '.md'))).filter((file) => fs.existsSync(file));
  return [...deltas.map((file) => `- Spec delta: ${file}`), ...living.map((file) => `- Living spec: ${file}`)];
}

// The session files a non-ticket role reads, as the brief's bullet lines. The plan
// checker reads the drafted plan payload, before write-apply.js saves it.
function sessionFiles(role, sessionDir, extra) {
  const resume = `- Grill resume: ${path.join(sessionDir, '01-grill', 'resume.md')}`;
  if (role === 'plan-checker') {
    const draft = path.join(sessionDir, PAYLOAD_FILENAME);
    if (!fs.existsSync(draft) || !/^--- ticket: /m.test(fs.readFileSync(draft, 'utf-8'))) {
      throw new GpsError('No drafted plan to check.', `Write the drafted plan and tickets to ${draft} first (write-prepare.js prints the skeleton), then dispatch the plan checker.`);
    }
    return [resume, `- Plan draft: ${draft}`, ...extra].join('\n');
  }
  return [resume, `- Plan: ${path.join(sessionDir, '02-plan', 'plan.md')}`, `- Tickets: ${path.join(sessionDir, '02-plan', 'tickets')}`, ...extra].join('\n');
}

// What the brief is about, one ticket or the whole session: label, id, hints and template slots.
function subject(role, spec, arg, sessionId, sessionDir, projectRoot) {
  const specs = specLines(projectRoot, sessionDir);
  const specRule = specs.length > 0 ? SPEC_RULES[role] : '';
  if (!spec.ticket) {
    return {
      label: `session ${sessionId}`, id: sessionId, name: sessionId, task: `gps_${spec.task}`, model: 'inherit', effort: 'inherit',
      vars: { sessionId, sessionFiles: sessionFiles(role, sessionDir, specs), specRule },
    };
  }
  const ticket = findTicketByNumber(sessionDir, Number(arg));
  if (ticket.done) throw new GpsError(`Ticket ${ticket.num} (${ticket.slug}) is already Done.`, 'Run ticket-start.js for the next ticket.');
  if (!fs.existsSync(ticket.commitLogPath)) {
    throw new GpsError(`Ticket ${ticket.num} (${ticket.slug}) has no workspace yet.`, `Run ticket-start.js ${Number(ticket.num)} first.`);
  }
  return {
    label: `ticket ${ticket.num} (${ticket.slug})`, id: `${ticket.num}-${ticket.slug}`, name: `${ticket.num} ${ticket.slug}`,
    task: `gps_${spec.task}_${ticket.num}`, model: ticket.model, effort: ticket.effort,
    vars: { number: ticket.num, slug: ticket.slug, ticketPath: ticket.ticketPath, commitLogPath: ticket.commitLogPath, specFiles: specs.map((line) => `\n${line}`).join(''), specRule },
  };
}

const scratchDirOf = (sessionId, config) => config.scratch_dir || `.scratch/tests/${sessionId}`;

function assertReviewBase(projectRoot, base) {
  if (!commitExists(projectRoot, base)) {
    throw new GpsError(`Review base ${base} is not an available commit.`, 'Use the base recorded before implementation; do not substitute a moving ref.');
  }
}

module.exports = { buildPrompt, subject, scratchDirOf, assertReviewBase };
