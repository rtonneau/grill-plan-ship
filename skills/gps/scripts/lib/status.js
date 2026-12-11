// skills/gps/scripts/lib/status.js
//
// /gps status: every session, every scouted seed not started yet, and for
// the current session its phase, tickets, recent commits and saved handoff
// (with drift against live state). buildStatusReport gathers the data;
// renderStatus turns it into the text relayed to the user. Read-only.

const fs = require('fs');
const path = require('path');
const {
  listSessionDirs, readConfigOrNull, resolveCurrentPointer, pointerError, isSafeSessionName,
} = require('./session-store');
const { computeSessionState } = require('./phase');
const { readRecentCommits, gitPrivatePath } = require('./git');
const { SEEDS_FILENAME, STRENGTHS, peekSeeds } = require('./seeds-store');
const { computeIdleness, STALE_DAYS } = require('./staleness');
const { readHandoff } = require('./handoff');
const { getHistory } = require('./history');
const { withTicketStates } = require('./ticket-state');
const { mdCell, readJsonOrNull } = require('./guard');
const { isSpecMode, readSessionDeltas } = require('./spec-store');
const { deltaCounts, describeCounts } = require('./spec');

// The session's spec delta as counts per capability, with totals; null outside
// spec mode or without a delta.
function summarizeSpec(projectRoot, sessionDir) {
  if (!isSpecMode(projectRoot)) return null;
  const deltas = readSessionDeltas(sessionDir);
  if (deltas.length === 0) return null;
  const capabilities = deltas.map(({ capability, delta }) => ({ name: capability, ...deltaCounts(delta) }));
  const sum = (key) => capabilities.reduce((n, c) => n + c[key], 0);
  return { capabilities, added: sum('added'), modified: sum('modified'), removed: sum('removed'), renamed: sum('renamed') };
}

// Phase is computed from the session's files; status / phases_completed
// fields in older configs are ignored.
function summarizeSession(sessionsDir, sessionId, projectRoot) {
  const config = readConfigOrNull(sessionsDir, sessionId);
  const { phase } = computeSessionState(path.join(sessionsDir, sessionId), config);
  return {
    sessionId,
    featureName: config ? config.feature_name : null,
    createdAt: config ? config.created_at : null,
    finishedAt: config ? config.finished_at || null : null,
    phase,
    currentPhase: config && config.current_phase ? config.current_phase : null,
    phaseDrift: config && config.current_phase && config.current_phase !== phase
      ? { recorded: config.current_phase, derived: phase }
      : null,
    branch: config && config.git ? config.git.branch || null : null,
    prUrl: config && config.git ? config.git.pr_url || null : null,
    issueUrl: config && config.issue ? config.issue.url || null : null,
    configReadable: Boolean(config),
    spec: summarizeSpec(projectRoot, path.join(sessionsDir, sessionId)),
    ...computeIdleness(sessionsDir, sessionId, config),
  };
}

// Scouted seeds not yet turned into sessions, strongest first; scout order
// is kept within a strength.
function listPendingSeeds(sessionsDir) {
  const { seeds: pending, problem } = peekSeeds(sessionsDir);
  const rank = (strength) => {
    const i = STRENGTHS.indexOf(strength);
    return i === -1 ? STRENGTHS.length : i;
  };
  const seeds = Object.entries(pending)
    .map(([slug, seed], index) => ({ slug, seed: seed || {}, index }))
    .sort((a, b) => rank(a.seed.strength) - rank(b.seed.strength) || a.index - b.index)
    .map(({ slug, seed }) => ({
      slug,
      strength: seed.strength || null,
      severity: seed.severity || null,
      problem: seed.problem || null,
      sourceReport: seed.sourceReport || null,
      sourcePath: seed.sourcePath || null,
      createdAt: seed.createdAt || null,
      startCommand: `/gps start ${slug}`,
    }));
  const seedsProblem = problem
    ? `${SEEDS_FILENAME} is unreadable (${problem}); the next /gps scout will move it aside and start fresh.`
    : null;
  return { seeds, seedsProblem };
}

const RECENT_EVENTS = 10;

// A ticket as status reports it: `state` and `blocker` replace the internal
// `done` flag (schema v2, docs/STATUS-JSON.md).
function reportTicket({ done, ...ticket }) {
  return ticket;
}

// The last recorded events, oldest first, in the shape outside tools read.
function recentEvents(history) {
  return history.slice(-RECENT_EVENTS).filter((e) => e && typeof e.event === 'string').map((e) => ({
    at: e.at || null, event: e.event, phase: e.phase || null, detail: e.detail || null,
  }));
}

// The report of a project with no session and no seed: `code` is
// 'no-work-dir' (no .work/sessions) or 'no-sessions'.
function emptyStatusReport(code) {
  return {
    sessions: [], seeds: [], seedsProblem: null, finishRecovery: null, current: null,
    currentProblem: { code, message: 'No sessions found.', hint: 'Run /gps start <feature-name> (or /gps scout for seeds) first.' },
  };
}

function buildStatusReport(sessionsDir, projectRoot) {
  const sessions = listSessionDirs(sessionsDir).map((sessionId) => summarizeSession(sessionsDir, sessionId, projectRoot));
  const { seeds, seedsProblem } = listPendingSeeds(sessionsDir);
  const journalPath = gitPrivatePath(projectRoot, 'gps-finish.json') || path.join(projectRoot, '.scratch', 'gps-finish.json');
  const journal = readJsonOrNull(journalPath);
  const finishRecovery = journal && isSafeSessionName(journal.sessionId)
    ? { sessionId: journal.sessionId, branch: journal.branch || null, path: journalPath } : null;

  const pointer = resolveCurrentPointer(sessionsDir);
  if (pointer.problem) {
    const { message, hint } = pointerError(sessionsDir, pointer);
    const report = { sessions, seeds, seedsProblem, finishRecovery, current: null, currentProblem: { code: pointer.problem, message, hint } };
    if (pointer.problem === 'no-sessions' && seeds.length > 0) {
      report.suggestedNext = {
        command: seeds[0].startCommand,
        why: `No session started yet; ${seeds.length} scouted seed(s) are waiting and ${seeds[0].slug} is ranked first (${seeds[0].strength}).`,
      };
    }
    return report;
  }

  const sessionId = pointer.sessionId;
  const sessionDir = path.join(sessionsDir, sessionId);
  const config = readConfigOrNull(sessionsDir, sessionId);
  const { writeTarget, ticketQueue, phase, suggestedNext } = computeSessionState(sessionDir, config);
  const history = config ? getHistory(config) : [];
  const tickets = withTicketStates(ticketQueue.tickets, history);
  const nextPending = ticketQueue.nextPending
    ? tickets.find((t) => t.ticketPath === ticketQueue.nextPending.ticketPath) || null : null;
  const activeTicket = nextPending ? `${nextPending.num}-${nextPending.slug}` : null;

  return {
    sessions,
    seeds,
    seedsProblem,
    finishRecovery,
    current: {
      sessionId,
      phase,
      suggestedNext,
      writeTarget,
      tickets: tickets.map(reportTicket),
      nextPending: nextPending && reportTicket(nextPending),
      skippedTicketFiles: ticketQueue.skipped,
      gitLog: readRecentCommits(projectRoot, config ? config.created_at : null),
      handoff: readHandoff(sessionDir, { phase, activeTicket }),
      recentEvents: recentEvents(history),
    },
    suggestedNext,
  };
}


function sessionLine(s, currentId) {
  const parts = [`- ${s.sessionId === currentId ? '**' : ''}${s.featureName || s.sessionId}${s.sessionId === currentId ? '** (current)' : ''} — ${s.phase}`];
  if (s.branch) parts.push(`branch \`${s.branch}\``);
  if (s.prUrl) parts.push(`PR ${s.prUrl}`);
  if (s.issueUrl) parts.push(`issue ${s.issueUrl}`);
  if (s.staleness) parts.push(`${s.staleness}, idle ${s.idleDays} days`);
  let line = parts.join(' · ');
  if (s.phaseDrift) {
    line += `\n  ⚠️ recorded phase "${s.phaseDrift.recorded}" differs from its files ("${s.phaseDrift.derived}"); `
      + 'usually a ticket set to Done by hand, not with ticket-complete.js. The files are the truth.';
  }
  return line;
}

function seedsTable(seeds) {
  return [
    '| Seed | Badge | Problem | Start |',
    '|---|---|---|---|',
    ...seeds.map((i) => `| ${mdCell(i.slug)} | ${mdCell(i.severity ? `${i.severity} · ${i.strength}` : i.strength)} | ${mdCell(i.problem)} | \`${i.startCommand}\` |`),
  ];
}

function currentBlock(current, sessions) {
  const summary = sessions.find((s) => s.sessionId === current.sessionId) || {};
  const name = summary.featureName || current.sessionId;
  const done = current.tickets.filter((t) => t.state === 'done').length;
  const lines = [`## Current: ${name}`, '', `- **Session:** ${current.sessionId}`, `- **Phase:** ${current.phase}`];
  if (current.tickets.length > 0) {
    const next = current.nextPending ? `; next ${current.nextPending.num} ${current.nextPending.slug}` : '';
    lines.push(`- **Tickets:** ${done}/${current.tickets.length} done${next}`);
  }
  if (summary.spec) lines.push(`spec: ${summary.spec.capabilities.map((c) => `${c.name} ${describeCounts(c)}`).join(', ')}`);
  for (const t of current.tickets.filter((ticket) => ticket.state === 'blocked')) {
    lines.push(`- ⛔ Blocked: ${t.num} ${t.slug}${t.blocker.reason ? ` — ${t.blocker.reason}` : ''}`);
  }
  for (const fileName of current.skippedTicketFiles) lines.push(`- ⚠️ Ignored ${fileName}: ticket files must be named NN-<slug>.md`);
  lines.push('', '**Commits since the session started:**', '');
  lines.push(...(current.gitLog.length > 0 ? current.gitLog.map((c) => `- ${c}`) : ['- none']));

  const handoff = current.handoff;
  if (handoff) {
    lines.push('', `## Handoff (saved ${handoff.meta.Saved || 'earlier'})`, '');
    if (handoff.drift) lines.push(`⚠️ Drift since the handoff: ${handoff.drift}.`, '');
    for (const [heading, body] of Object.entries(handoff.sections)) {
      if (heading.startsWith('Machine State')) continue;
      const text = (body || '').replace(/<!--\s*gps:fill[\s\S]*?-->/g, '(not filled)') || '(empty)';
      lines.push(`**${heading}:**${text.includes('\n') ? '\n' : ' '}${text}`, '');
    }
  }
  return lines;
}

function renderStatus(report) {
  const currentId = report.current ? report.current.sessionId : null;
  const lines = [];
  if (report.finishRecovery) {
    const recovery = report.finishRecovery;
    lines.push(`⚠️ Session delivery is pending for ${recovery.sessionId}; run /gps finish${recovery.branch ? ` on ${recovery.branch}` : ''}. The local finished record does not prove delivery.`, '');
  }
  if (report.sessions.length > 0) {
    lines.push('## Sessions', '', ...report.sessions.map((s) => sessionLine(s, currentId)), '');
  }
  if (report.seeds.length > 0) lines.push('## Scouted seeds not started', '', ...seedsTable(report.seeds), '');
  if (report.seedsProblem) lines.push(`⚠️ ${report.seedsProblem}`, '');
  if (report.current) lines.push(...currentBlock(report.current, report.sessions), '');
  if (report.currentProblem && report.currentProblem.code !== 'no-sessions') {
    lines.push(`⚠️ ${report.currentProblem.message}`, report.currentProblem.hint, '');
  }
  if (report.sessions.some((s) => s.staleness)) {
    lines.push(`Sessions idle ${STALE_DAYS}+ days are flagged stale; /gps clean removes the ones you no longer need.`, '');
  }
  if (report.suggestedNext) lines.push(`Next: ${report.suggestedNext.command} — ${report.suggestedNext.why}`);
  return lines.join('\n').trimEnd();
}

module.exports = { RECENT_EVENTS, buildStatusReport, emptyStatusReport, renderStatus };
