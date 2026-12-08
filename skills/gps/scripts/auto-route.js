#!/usr/bin/env node

/**
 * auto-route.js [plan|ship|finish] [--delegate|--inline] [--headless] [--auth <subscription|api-key>] [--review] [--json]
 *
 * /gps auto: prints the steps that take the current session from its phase
 * to the target (default finish). --delegate or --inline presets the ship mode;
 * otherwise the agent chooses per ticket. --review asks the finish step for a
 * branch review (references/finish.md); a route without finish ignores it.
 * A route with finish prints its Branch review line: requested, or the policy
 * (review.branch) when --review was not typed.
 * --headless and --auth are carried to the ship step, where ticket-queue.js
 * checks them (decision 0020); a route without ship ignores them.
 * Records an auto_started event once the route is valid. Runs no step
 * itself: references/auto.md drives them.
 */

const { main } = require('./lib/cli');
const { computeRoute } = require('./lib/auto-route');
const { resolveSession } = require('./lib/session-store');
const { recordEvent } = require('./lib/history');
const { shipSettings, reviewSettings } = require('./lib/project-config');
const { resolveOptIn } = require('./lib/headless-auth');
const { UsageError } = require('./lib/guard');

main({
  usage: 'auto-route.js [plan|ship|finish] [--delegate|--inline] [--headless] [--auth <subscription|api-key>] [--review] [--json]',
  positionals: { min: 0, max: 1 },
  options: { delegate: 'boolean', inline: 'boolean', headless: 'boolean', auth: 'string', review: 'boolean' },
  run({ positionals, options, projectRoot, warn }) {
    if (options.delegate && options.inline) throw new UsageError('Give --delegate or --inline, not both.');
    const preset = (options.delegate && 'delegate') || (options.inline && 'inline') || undefined;
    // Flags only: GPS_AUTH and the environment are checked by ticket-queue.js at ship.
    const asked = resolveOptIn(options, {});
    const typed = [options.headless && '--headless', options.auth && `--auth ${options.auth}`].filter(Boolean).join(' ');
    const { sessionId, sessionDir, configPath, config } = resolveSession(projectRoot);
    const { target, steps, shipMode, chainedFinish } = computeRoute(sessionDir, config, positionals[0] || 'finish',
      { shipMode: preset, autoFinish: shipSettings(projectRoot).autoFinish });
    if (preset && !shipMode) warn(`--${preset} ignored: this route has no ship step.`);
    const review = Boolean(options.review) && steps.includes('finish');
    if (options.review && !review) warn('--review ignored: this route has no finish step.');
    const headless = asked.headless && steps.includes('ship');
    if (asked.headless && !headless) warn(`${typed} ignored: this route has no ship step.`);

    recordEvent(configPath, config, sessionDir, {
      event: 'auto_started',
      detail: { target, steps: steps.join(' → '), ...(shipMode && { shipMode }), ...(review && { review }), ...(headless && { headless: typed }) },
    });

    const lines = [`Route for ${sessionId} (target ${target}): ${steps.join(' → ')}`];
    if (chainedFinish) lines.push('finish follows ship because ship.autoFinish is on.');
    if (shipMode) lines.push(`Ship mode: ${shipMode} (preset).`);
    const finishes = steps.includes('finish');
    const branchReview = review ? 'requested' : finishes && reviewSettings(projectRoot).branch;
    if (review) lines.push('Branch review: requested; finish runs it before finish.js.');
    else if (finishes) lines.push(`Branch review: ${branchReview}`);
    if (headless) lines.push(`Headless ship: requested; pass ${typed} to ticket-queue.js.`);
    return { text: lines.join('\n'), data: { sessionId, target, steps, ...(chainedFinish && { chainedFinish }), ...(shipMode && { shipMode }), ...(review && { review }), ...(branchReview && { branchReview }), ...(headless && { headless: { flags: typed } }) } };
  },
});
