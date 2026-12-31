#!/usr/bin/env node

/**
 * config.js [--json]                  show .work/gps-config.json and what detection finds now
 * config.js --rescan [--json]         detect GitHub again; writes only when the value is unchanged
 * config.js --rescan --apply [--json] write the newly detected value
 * config.js --enable-jev [--json]    authorize ticket transmission to TypeSafe
 * config.js --enable-aidb [--json]   the AIDB setup steps (link, init, sync, commit)
 *                                    and which are done; writes nothing
 * config.js --enable-aidb --step <link|init|sync|commit> [--json]
 *                                    run one step: link turns aidb.enabled on (and
 *                                    sends the living specs in spec mode), init runs
 *                                    `aidb init --repo`, sync `aidb sync`, commit
 *                                    commits what init wrote. The user is asked first.
 *
 * Also shows (read-only) changelog.enabled, release.versionFiles,
 * release.githubRelease, release.postBump, scratch.cleanupOnFinish, scratch.extraDirs, ship.autoFinish,
 * ship.maxBudgetUsd, review.ticket, review.plan and review.branch.
 *
 * /gps config. Bare config.js is read-only (it only creates a missing
 * file). Claude runs --rescan --apply only after the user confirmed the
 * change.
 */

const path = require('path');
const { main, warn } = require('./lib/cli');
const { pinnedCodexModel } = require('./lib/host-dispatch');
const { TICKET_MODELS } = require('./lib/ticket-model');
const { CONFIG_FILENAME, readConfig, rescanProjectConfig, rescanJevConfig, enableJev, aidbEnabled, changelogSettings, releaseSettings, postBumpApproved, scratchSettings, shipSettings, reviewSettings } = require('./lib/project-config');
const { detectAidb } = require('./lib/aidb');
const { STEPS, runSetupStep } = require('./lib/aidb-setup');
const { UsageError } = require('./lib/guard');

const SCOPE_NOTE = 'The flag applies to sessions whose plan is not saved yet; sessions already planned keep their current mode.';
const onOff = (value) => (value ? 'on' : 'off');

// The report lines for one flag (github or jev): created/unchanged/differs/updated,
// each phrased the same way regardless of which flag it describes.
function describeFlag(name, label, file, result, { rescan, extraDiffers } = {}) {
  const { status, stored, storedAt, detected } = result;
  const now = `${label} detected now: ${onOff(detected.enabled)} (${detected.reason})`;
  if (status === 'created') {
    return [`✅ Created ${file}: ${name}.enabled = ${detected.enabled}`, now];
  }
  const lines = [`${file}: ${name}.enabled = ${stored} (detected_at ${storedAt || 'unknown'})`, now];
  if (status === 'unchanged') {
    lines.push(rescan ? '✅ Unchanged; detected_at refreshed.' : '✅ Stored value matches detection.');
  } else if (status === 'differs') {
    lines.push(`⚠️  Stored value differs: ${name}.enabled ${stored} → ${detected.enabled}. Nothing was changed.`);
    if (extraDiffers) lines.push(extraDiffers);
    lines.push(rescan
      ? 'Next: confirm with the user, then run config.js --rescan --apply.'
      : 'Next: /gps config --rescan to update it.', SCOPE_NOTE);
  } else {
    lines.push(`✅ Updated: ${name}.enabled ${stored} → ${detected.enabled}.`, SCOPE_NOTE);
  }
  return lines;
}

main({
  usage: 'config.js [--rescan [--apply]] [--enable-jev] [--enable-aidb [--step <link|init|sync|commit>]] [--json]',
  options: { rescan: 'boolean', apply: 'boolean', 'enable-jev': 'boolean', 'enable-aidb': 'boolean', step: 'string' },
  run({ options, projectRoot }) {
    if (options.apply && !options.rescan) throw new UsageError('--apply only goes with --rescan.');
    if (options.step !== null && !options['enable-aidb']) throw new UsageError('--step only goes with --enable-aidb.');
    if (options['enable-aidb']) {
      if (options.rescan || options['enable-jev']) throw new UsageError('--enable-aidb goes alone, without --rescan or --enable-jev.');
      if (options.step !== null && !STEPS.includes(options.step)) {
        throw new UsageError(`--step must be one of ${STEPS.join(', ')}.`);
      }
      return runSetupStep(projectRoot, options.step || undefined, warn);
    }
    if (options['enable-jev']) enableJev(projectRoot);
    const file = path.join('.work', CONFIG_FILENAME);
    const rescanOpts = { apply: options.apply, check: !options.rescan };
    const github = rescanProjectConfig(projectRoot, rescanOpts);
    const jev = rescanJevConfig(projectRoot, rescanOpts);
    const changelog = changelogSettings(projectRoot);
    const release = releaseSettings(projectRoot);
    const scratch = scratchSettings(projectRoot);
    const ship = shipSettings(projectRoot);
    const review = reviewSettings(projectRoot);
    const config = readConfig(projectRoot) || {};
    const delegation = config.delegation || null;
    // `aidb` is only probed with the link on: off means no aidb process.
    const aidb = { enabled: aidbEnabled(projectRoot) };
    if (aidb.enabled) aidb.detected = detectAidb();
    let aidbNote = 'enable with /gps config --enable-aidb';
    if (aidb.enabled) aidbNote = aidb.detected.found ? `aidb found: ${aidb.detected.version}` : `aidb not found: ${aidb.detected.reason}`;
    const data = { github, jev, aidb, file, changelog, release, scratch, ship, review, delegation };
    const settings = [
      `aidb.enabled = ${aidb.enabled} (${aidbNote})`,
      `jev.consent = ${Boolean(config.jev && config.jev.consent)} (authorizes complete ticket names and bodies to https://api.typesafe.ai/v1/systemone; enable with config.js --enable-jev)`,
      `changelog.enabled = ${changelog.enabled} (path ${changelog.path})`,
      `release.versionFiles = ${release.versionFiles ? release.versionFiles.join(', ') : 'not saved yet'}`,
      `release.githubRelease = ${release.githubRelease}`,
      `release.postBump = ${release.postBump.length ? `${release.postBump.join(' ; ')} (${postBumpApproved(release) ? 'approved' : 'not approved: /gps release asks first'})` : 'none'}`,
      `scratch.cleanupOnFinish = ${scratch.cleanupOnFinish}`,
      `scratch.extraDirs = ${scratch.extraDirs.length ? scratch.extraDirs.join(', ') : 'none'}`,
      `ship.autoFinish = ${ship.autoFinish}`,
      `ship.maxBudgetUsd = ${ship.maxBudgetUsd || 'none (no spend cap on headless runs)'}`,
      `review.ticket = ${review.ticket}`,
      `review.plan = ${review.plan}`,
      `review.branch = ${review.branch}`,
    ];
    const codex = delegation && delegation.codex;
    const pins = TICKET_MODELS.map((tier) => [tier, pinnedCodexModel(tier, config)]).filter(([, pin]) => pin);
    settings.push(`delegation.codex.models = ${pins.length ? pins.map(([tier, pin]) => `${tier}: ${pin.model}`).join(', ') : 'none (the parent picks from its spawn tool)'}`);
    if (codex && codex.inheritEfforts) settings.push('⚠️  delegation.codex.inheritEfforts is no longer read; you can remove it.');
    const githubExtra = github.stored && !github.detected.enabled
      ? '⚠️  Applying turns GitHub off: a hand-forced true (e.g. GitHub Enterprise) would be lost.'
      : null;

    const lines = [
      ...describeFlag('github', 'GitHub', file, github, { rescan: options.rescan, extraDiffers: githubExtra }),
      ...describeFlag('jev', 'Jev', file, jev, { rescan: options.rescan }),
      ...settings,
    ];
    return { text: lines.join('\n'), data };
  },
});
