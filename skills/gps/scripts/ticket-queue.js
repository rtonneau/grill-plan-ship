#!/usr/bin/env node

/**
 * ticket-queue.js [--headless] [--auth <subscription|api-key>] [--inline|--delegate] [--host <claude|codex>] [--json]
 *
 * /gps ship: lists the current session's tickets in execution order with
 * their state and model and effort hints, and names the next pending one. A
 * ticket is Done only when its commit-log.md Status line is exactly
 * "**Status:** ✅ Done". Unknown **Model:** or **Effort:** values (hand
 * edits) are warned about and count as inherit. Prints the review policy
 * (review.ticket; review.branch too once all tickets are done) and the ship mode
 * used last in this session (config.ship_mode, set by ticket-start.js --mode;
 * pre-3.0 values read as delegate). Read-only.
 *
 * The flags are those the user typed on /gps ship. A headless ship (--headless,
 * --auth or GPS_AUTH=api-key, decision 0020) is checked here, before any ticket
 * starts, and adds one line naming its auth mode. Without it the output is as is.
 */

const { main } = require('./lib/cli');
const { TICKET_MODELS, TICKET_EFFORTS, normalizeShipMode } = require('./lib/ticket-queue');
const { MAX_EFFORT_REASON } = require('./lib/ticket-model');
const { readyTickets } = require('./lib/ticket-lookup');
const { resolveSession } = require('./lib/session-store');
const { allDoneNext, reviewSettings } = require('./lib/project-config');
const { resolveOptIn, preflight } = require('./lib/headless-auth');
const { GpsError, UsageError } = require('./lib/guard');

// { auth } when this ship is headless, else null. Refuses before any ticket starts.
function headlessShip(options, warn) {
  if (options.host !== null && !['claude', 'codex'].includes(options.host)) throw new UsageError('--host must be one of: claude, codex.');
  const { headless, auth, ignoredEnv } = resolveOptIn(options, process.env);
  if (ignoredEnv) warn(`GPS_AUTH=api-key ignored: the typed ${options.inline ? '--inline' : '--delegate'} wins, so no run is headless or billed to the API key.`);
  if (!headless) return null;
  if (options.host === 'codex') {
    throw new GpsError('Headless ship runs claude -p and is not supported on Codex.', 'Ship without --headless and --auth, and unset GPS_AUTH.');
  }
  preflight(auth, process.env);
  return { auth };
}

main({
  usage: 'ticket-queue.js [--headless] [--auth <subscription|api-key>] [--inline|--delegate] [--host <claude|codex>] [--json]',
  options: { headless: 'boolean', auth: 'string', inline: 'boolean', delegate: 'boolean', host: 'string' },
  run({ options, projectRoot, warn }) {
    const headless = headlessShip(options, warn);
    const { sessionId, sessionDir, config } = resolveSession(projectRoot);
    const shipMode = normalizeShipMode(config.ship_mode);
    const { tickets, nextPending } = readyTickets(sessionDir);
    for (const { num, slug, modelInvalid, effortInvalid } of tickets) {
      if (modelInvalid !== null) {
        warn(`Ticket ${num}-${slug}: unknown model "${modelInvalid}", using inherit (use ${TICKET_MODELS.join(', ')})`);
      }
      if (effortInvalid !== null) {
        const why = effortInvalid.toLowerCase() === 'max' ? ` (${MAX_EFFORT_REASON})` : '';
        warn(`Ticket ${num}-${slug}: unknown effort "${effortInvalid}", using inherit${why} (use ${TICKET_EFFORTS.join(', ')})`);
      }
    }

    const review = reviewSettings(projectRoot);
    const pending = tickets.filter((t) => !t.done);
    const lines = [
      `Tickets of ${sessionId}: ${tickets.length - pending.length}/${tickets.length} done.`,
      ...(shipMode ? [`Last ship mode: ${shipMode}`] : []),
      `Ticket review: ${review.ticket}`,
      ...(headless ? [`Headless ship: auth mode ${headless.auth}. Run each ticket with headless-run.js --auth ${headless.auth} (references/ship.md).`] : []),
      '',
      ...tickets.map((t) => `- ${t.num} ${t.slug} — ${t.done ? 'done' : 'pending'} — model ${t.model}, effort ${t.effort}`),
      '',
    ];
    if (nextPending) {
      lines.push(`Next pending: ${nextPending.num} ${nextPending.slug}`);
    } else {
      lines.push(`Branch review: ${review.branch}`);
      lines.push(`All tickets are done. Next: ${allDoneNext(projectRoot)}`);
    }
    return { text: lines.join('\n'), data: { sessionId, sessionDir, tickets, nextPending, shipMode, review: { ticket: review.ticket, ...(!nextPending && { branch: review.branch }) }, ...(headless && { headless }) } };
  },
});
