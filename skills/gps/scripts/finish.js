#!/usr/bin/env node

/**
 * finish.js [--close-issue | --keep-issue] [--title <title>] [--json]
 *
 * --title is the PR title's descriptive part (after the "feat:"/"fix:"
 * prefix derived from the branch): a clean one-line summary of what the
 * session ended up doing, written by Claude. Without it, the raw feature
 * name from /gps start is used instead.
 *
 * /gps finish: closes the current session: writes INDEX.md (session
 * summary), records finished_at in .session-config.json, clears
 * .current-session, and lists the sessions still unfinished so Claude can
 * offer to switch to one (set-current.js, after the user confirms).
 *
 * Refuses (changing nothing) when:
 * - the session is already finished;
 * - the grill or plan phase is not written yet;
 * - any ticket is not Done;
 * - a GitHub session's branch is not checked out;
 * - a bounded issue session gets neither --close-issue nor --keep-issue
 *   (the user's answer to "close issue #N as well?");
 * - spec mode (.work/specs/ exists) and the session's spec delta (01-grill/spec/)
 *   has a scenario no ticket's Acceptance Criteria name (planned sessions only),
 *   or no longer applies to the living specs on the branch.
 * A bounded session (resume written, no plan) may finish with no tickets.
 *
 * Tracked changes outside .work/ block delivery until their owner reviews
 * and commits them; finish never sweeps them up. Untracked files are only
 * listed. Sessions with a branch (`git` in the
 * config, set by the plan write in a GitHub project) are pushed and get a
 * PR against their base branch (an existing one is reused). Then INDEX.md
 * and the finished state are written and .work/ is committed on its own
 * (the session record, glossary and ADRs), pushed again for a branch
 * session, and the base branch is checked out again (not after a failed
 * commit, which would leave changes behind). Delivery failures exit 1 and
 * preserve a private, per-worktree gps-finish.json recovery journal. Retry
 * resolves this exact session even after its pointer was removed or its
 * finished record committed. The journal is removed only after the record
 * reaches origin and the base switch succeeds. It is not cloned/published.
 *
 * The spec delta is merged into .work/specs/ after the delivery steps and before
 * INDEX.md (lib/spec.js planMerge), then `spec_merged` is recorded: a retry skips
 * the check and the merge, and a merge written but not recorded is recognized
 * from the specs. INDEX.md and the PR body list the capabilities with +A ~M -R →N.
 * With the AIDB link on, the living specs are then sent to AIDB with the session
 * and its renames (lib/aidb-specs.js), on a retry too.
 *
 * When the session wrote its changelog fragment (`changelog` in the config,
 * set by changelog-apply.js), INDEX.md gets a Changelog section linking the
 * fragment and the output a line with the bump and the bullet count. The
 * fragment (.work/changelog/) goes into the .work/ commit; CHANGELOG.md is
 * never touched here.
 *
 * The `shortcut:` comments the session added (lib/shortcuts.js; diff base: the
 * merge-base with the base branch, else the commit recorded at start) are listed
 * in the output, `shortcuts` of --json, INDEX.md and the PR body, computed
 * before the switch back to the base branch.
 *
 * Issue sessions (`issue` in the config): without a branch (bounded),
 * finish comments a summary on the issue and, with --close-issue, closes
 * it. With a branch, the PR body says "Closes #N".
 *
 * After the finished state is recorded and before the .work/ commit, the
 * session's scratch dir (.scratch/tests/<session-id>/) is cleaned per
 * scratch.cleanupOnFinish in .work/gps-config.json (none | build-artifacts |
 * all, see lib/scratch-dir.js). A removal that fails is a warning naming the
 * path left behind; the finish itself is unchanged. A refused finish never
 * touches the scratch dir.
 */

const fs = require('fs');
const path = require('path');
const { main } = require('./lib/cli');
const { resolveSession, clearCurrentSession, listUnfinishedSessions, sessionsDirOf, readCurrentPointer, isSafeSessionName, SET_CURRENT } = require('./lib/session-store');
const { isFinished } = require('./lib/phase');
const { resolveWriteTarget } = require('./lib/write-target');
const { listTickets } = require('./lib/ticket-queue');
const { splitSections } = require('./lib/write-payload');
const {
  currentBranch, branchType, commitsBetween, commitRemainingChanges, commitWorkDir, describeWorkCommit,
  pushBranch, switchBranch, readRecentCommits, gitPrivatePath,
} = require('./lib/git');
const { PR_ATTRIBUTION, openPullRequest, describePullRequest, commentOnIssue, findIssueComment, closeIssue } = require('./lib/github');
const { GpsError, UsageError, writeJsonAtomic, readJson, replaceFile } = require('./lib/guard');
const { getHistory, hasEvent, renderTimeline, recordEvent } = require('./lib/history');
const { FRAGMENTS_DIR } = require('./lib/changelog-fragments');
const { scratchSettings, githubEnabled } = require('./lib/project-config');
const { cleanScratch, formatBytes } = require('./lib/scratch-dir');
const { collectShortcuts, describeShortcut } = require('./lib/shortcuts');
const { deltaCounts, describeCounts, planMerge } = require('./lib/spec');
const { specsDir, livingSpecPath, isSpecMode, readLivingSpecs, readSessionDeltas, deltaCoverage } = require('./lib/spec-store');
const { sendSpecs } = require('./lib/aidb-specs');

// Where session directories live, relative to the project root, with '/' separators.
const SESSIONS_REL = path.relative('.', sessionsDirOf('.')).split(path.sep).join('/');

// Quotes a path for a copy-paste command when it holds a space.
function quoteArg(value) {
  return /\s/.test(value) ? `"${value}"` : value;
}

function buildIndex(config, finishedAt, tickets, bounded, pr, events, issueResult, leftover, shortcuts, specs) {
  const lines = [
    `# Session Summary: ${config.feature_name}`,
    '',
    `**Session ID:** ${config.session_id}`,
    `**Created:** ${config.created_at}`,
    `**Finished:** ${finishedAt}`,
    `**Status:** Complete${bounded ? ' (bounded: no plan or tickets)' : ''}`,
    '',
    '## Grill',
    '',
    '- Resume: [01-grill/resume.md](01-grill/resume.md)',
    '',
  ];
  if (!bounded) {
    lines.push(
      '## Plan',
      '',
      '- Plan: [02-plan/plan.md](02-plan/plan.md)',
      '',
      '## Tickets',
      '',
      ...tickets.map((t) =>
        `- ✅ ${t.num} ${t.slug} — [ticket](02-plan/tickets/${path.basename(t.ticketPath)}) · ` +
        `[log](03-implement/${t.num}-${t.slug}/commit-log.md)`),
      ''
    );
  }
  if (specs.length > 0) lines.push(...specSection(specs));
  if (leftover.sha || !leftover.ok) lines.push(...leftoverSection(leftover));
  if (config.changelog) lines.push(...changelogSection(config.session_id, config.changelog));
  if (config.git) lines.push(...branchSection(config.git, pr));
  if (config.issue) lines.push(...issueSection(config, issueResult));
  if (shortcuts.length > 0) lines.push(...shortcutsSection(shortcuts));
  lines.push(...renderTimeline(events));
  lines.push('## Next', '', 'Start a new feature with /gps start <next-feature>', '');
  return lines.join('\n');
}

// One line per capability the session's spec delta changes.
function specSection(specs) {
  return ['## Spec changes', '', ...specs.map((s) => `- ${s.capability} ${describeCounts(s)}`), ''];
}

function shortcutsSection(shortcuts) {
  return ['## Shortcuts', '', ...shortcuts.map((s) => `- ${describeShortcut(s)}`), ''];
}

function leftoverSection(leftover) {
  const lines = ['## Remaining changes', ''];
  if (leftover.ok) {
    const files = leftover.files.map((f) => `\`${f}\``).join(', ');
    lines.push(`Committed by /gps finish (\`${leftover.sha}\`): ${files}`, '');
  } else {
    lines.push(`Not committed (${leftover.reason}). Commit them by hand:`, '', '```bash', ...leftover.commands, '```', '');
  }
  return lines;
}

function changelogSection(sessionId, changelog) {
  const lines = ['## Changelog', '', `- **Bump:** ${changelog.bump}`];
  if (changelog.reason) lines.push(`- **Reason:** ${changelog.reason}`);
  // The fragment's path is project-relative; INDEX.md sits in the session dir.
  if (changelog.path && changelog.path.startsWith(`${FRAGMENTS_DIR}/`)) {
    const link = path.posix.relative(`${SESSIONS_REL}/${sessionId}`, changelog.path);
    lines.push(`- **Fragment:** [${path.posix.basename(changelog.path)}](${link}) (merged into the CHANGELOG at release)`);
  }
  lines.push('');
  return lines;
}

function branchSection(gitInfo, pr) {
  const lines = [
    '## Branch & PR',
    '',
    `- **Branch:** \`${gitInfo.branch}\``,
    `- **Base:** \`${gitInfo.base_branch}\``,
  ];
  if (gitInfo.worktree_path) lines.push(`- **Worktree:** \`${gitInfo.worktree_path}\``);
  if (!pr) {
    lines.push('- **Pull request:** none (no GitHub): merge the branch into its base by hand', '');
  } else if (pr.ok) {
    lines.push(`- **Pull request:** ${describePullRequest(pr)} — ${pr.url}`, '');
  } else {
    lines.push(
      `- **Pull request:** not opened (${pr.step === 'push' ? 'push' : 'gh pr create'} failed: ${pr.reason})`,
      '',
      'Open it by hand:',
      '',
      '```bash',
      ...pr.commands,
      '```',
      ''
    );
  }
  return lines;
}

function issueSection(config, result) {
  const lines = ['## Issue', '', `- **Issue:** ${config.issue.url}`];
  if (config.git) {
    lines.push('- **Closed by:** the pull request, when it is merged', '');
    return lines;
  }
  lines.push(
    `- **Summary comment:** ${result.commented ? 'posted' : 'not posted'}`,
    `- **Closed:** ${result.closed ? 'yes' : 'no'}`
  );
  if (result.failures.length > 0) {
    lines.push('', 'Run by hand:', '', '```bash', ...result.failures.flatMap((f) => f.commands), '```');
  }
  lines.push('');
  return lines;
}

// "## Problem Statement" of the resume, or null.
function problemStatement(sessionDir) {
  try {
    const text = fs.readFileSync(path.join(sessionDir, '01-grill', 'resume.md'), 'utf-8');
    const section = splitSections(text).sections.find((s) => s.heading === 'Problem Statement');
    return section && section.body ? section.body : null;
  } catch (_err) {
    return null;
  }
}

function buildPrBody(projectRoot, sessionDir, config, tickets, bounded, shortcuts, specs) {
  const { branch, base_branch: base } = config.git;
  const commits = commitsBetween(projectRoot, base, branch);
  const lines = [
    '## Summary',
    '',
    problemStatement(sessionDir) || config.feature_name,
    '',
    ...(config.issue ? [`Closes #${config.issue.number}`, ''] : []),
    '## Tickets',
    '',
    ...(bounded
      ? ['Bounded session: no plan or tickets.']
      : tickets.map((t) => `- [x] ${t.num} ${t.slug}`)),
    '',
    ...(specs.length > 0 ? specSection(specs) : []),
    '## Commits',
    '',
    ...(commits.length > 0 ? commits.map((c) => `- ${c}`) : ['None.']),
    '',
    ...(shortcuts.length > 0 ? shortcutsSection(shortcuts) : []),
    `gps session: \`${config.session_id}\``,
    '',
    PR_ATTRIBUTION,
    '',
  ];
  return lines.join('\n');
}

// Pushes the session branch and opens its PR (GitHub sessions only).
// `prTitle`, when given, is the clean one-line summary Claude wrote for
// what the session ended up doing; it replaces the raw feature name.
function openSessionPr(projectRoot, sessionDir, config, tickets, bounded, prTitle, shortcuts, specs) {
  const title = `${branchType(config.git.branch)}: ${prTitle || config.feature_name}`;
  const body = buildPrBody(projectRoot, sessionDir, config, tickets, bounded, shortcuts, specs);
  return openPullRequest(projectRoot, config.git, { title, body });
}

function buildIssueComment(projectRoot, sessionDir, config) {
  const commits = readRecentCommits(projectRoot, config.created_at, 50);
  return [
    '## Session finished',
    '',
    problemStatement(sessionDir) || config.feature_name,
    '',
    '## Commits',
    '',
    ...(commits.length > 0 ? commits.map((c) => `- ${c}`) : ['None.']),
    '',
    `gps session: \`${config.session_id}\``,
    '',
    PR_ATTRIBUTION,
    '',
  ].join('\n');
}

// Bounded issue session: comments once and (on request) closes the issue.
// Persist intent before commenting and reconcile an ambiguous result using
// the session marker, then save each success before continuing.
// Returns { commented, closed, failures: [{ step, reason, commands }] }.
function wrapUpIssue(projectRoot, sessionDir, configPath, config, close, journal, journalPath) {
  const issue = config.issue;
  const result = { commented: Boolean(issue.commented), closed: Boolean(issue.closed), failures: [] };

  if (!result.commented) {
    let found = false;
    if (journal.commentPending) {
      const lookup = findIssueComment(projectRoot, issue.number, `gps session: \`${config.session_id}\``);
      if (!lookup.ok) throw new GpsError(`Cannot reconcile the previous issue comment: ${lookup.reason}.`, 'Retry /gps finish after GitHub lookup works; no comment was repeated.');
      found = lookup.found;
    }
    journal.commentPending = true;
    writeJsonAtomic(journalPath, journal);
    const commented = found ? { ok: true } : commentOnIssue(projectRoot, issue.number, buildIssueComment(projectRoot, sessionDir, config));
    if (commented.ok) {
      issue.commented = true;
      result.commented = true;
      writeJsonAtomic(configPath, config);
      recordEvent(configPath, config, sessionDir, { event: 'issue_commented', detail: { number: issue.number } });
    } else {
      result.failures.push({ step: 'comment', ...commented });
    }
  }
  if (close && !result.closed) {
    const closed = closeIssue(projectRoot, issue.number);
    if (closed.ok) {
      issue.closed = true;
      result.closed = true;
      writeJsonAtomic(configPath, config);
      recordEvent(configPath, config, sessionDir, { event: 'issue_closed', detail: { number: issue.number } });
    } else {
      result.failures.push({ step: 'close', ...closed });
    }
  }
  return result;
}

// What merging the session's spec delta into the living specs on this branch
// does (lib/spec.js planMerge); throws, changing nothing, when it no longer applies.
function planSpecMerge(projectRoot, deltas) {
  const plan = planMerge(readLivingSpecs(projectRoot), deltas);
  if (plan.errors.length > 0) {
    throw new GpsError(`The spec delta no longer applies to the living specs on this branch; nothing was changed:\n${plan.errors.map((e) => `  - ${e}`).join('\n')}`,
      'If the base branch changed the specs, fix the delta with spec.js amend <capability> --from <file>, then run /gps finish again.');
  }
  return plan;
}

// Merges the delta into .work/specs/ and records it. A retry that finds
// `spec_merged` does nothing; one that finds the specs already merged only records.
function mergeSpecs(projectRoot, sessionDir, configPath, config, deltas) {
  if (deltas.length === 0 || hasEvent(config, 'spec_merged')) return;
  for (const { capability, text } of planSpecMerge(projectRoot, deltas).writes) {
    const file = livingSpecPath(projectRoot, capability);
    if (text === null) {
      fs.rmSync(file, { force: true });
      try { fs.rmdirSync(path.dirname(file)); } catch { /* other files in it stay */ }
    } else {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      replaceFile(file, text);
    }
  }
  // An empty .work/specs/ is not tracked by git, and spec mode would be off in the next checkout.
  if (fs.readdirSync(specsDir(projectRoot)).length === 0) fs.writeFileSync(path.join(specsDir(projectRoot), '.gitkeep'), '');
  recordEvent(configPath, config, sessionDir, { event: 'spec_merged', detail: { capabilities: deltas.map((d) => d.capability) } });
}

// Refuses, changing nothing, unless the session can be finished.
function checkFinishable(projectRoot, sessionId, sessionDir, config, options, recovering = false) {
  if (isFinished(config) && !recovering) {
    throw new GpsError(`Session ${sessionId} is already finished; nothing was changed.`,
      'Run /gps status to pick another session, or /gps start <feature-name>.');
  }
  const writeTarget = resolveWriteTarget(sessionDir);
  if (writeTarget.target === 'grill') {
    throw new GpsError('The grill phase is not written yet; nothing was changed.', 'Run /gps write first.');
  }
  if (writeTarget.target === 'plan') {
    throw new GpsError('The plan and tickets are not written yet; nothing was changed.', 'Run /gps write, then /gps ship.');
  }
  const { tickets } = listTickets(sessionDir);
  const pending = tickets.filter((t) => !t.done);
  if (pending.length > 0) {
    throw new GpsError(
      `${pending.length} of ${tickets.length} ticket(s) not Done: ${pending.map((t) => `${t.num}-${t.slug}`).join(', ')}. Nothing was changed.`,
      'Run /gps ship to finish them.'
    );
  }
  if (config.git) {
    const onBranch = currentBranch(projectRoot);
    if (onBranch !== config.git.branch) {
      throw new GpsError(
        `The session's work is on branch ${config.git.branch}, but ${onBranch || 'a detached HEAD'} is checked out. Nothing was changed.`,
        `Run git switch ${config.git.branch}, then /gps finish again.`
      );
    }
  }
  if (config.issue && !config.git && !options['close-issue'] && !options['keep-issue']) {
    throw new GpsError(`Session ${sessionId} reports issue #${config.issue.number}; nothing was changed.`,
      `Ask the user "Close issue #${config.issue.number} as well?", then run finish.js --close-issue (yes) or --keep-issue (no).`);
  }
  const bounded = writeTarget.reason === 'plan-not-started';
  // Spec mode: the delta's scenarios are covered (a bounded session has no tickets to name them)
  // and it still applies. Once merged, the specs hold its result and it no longer applies to them.
  const deltas = isSpecMode(projectRoot) ? readSessionDeltas(sessionDir) : [];
  if (deltas.length > 0 && !hasEvent(config, 'spec_merged')) {
    const uncovered = bounded ? [] : deltaCoverage(sessionDir).uncovered;
    if (uncovered.length > 0) {
      throw new GpsError(`${uncovered.length} spec delta scenario(s) named by no Done ticket's Acceptance Criteria: ${uncovered.join(', ')}. Nothing was changed.`,
        'Name each as `<capability>/<scenario>` (in backticks, exact) in a ticket\'s Acceptance Criteria, or drop it from the delta with spec.js amend <capability> --from <file>, then run /gps finish again.');
    }
    planSpecMerge(projectRoot, deltas);
  }
  return { tickets, bounded, deltas };
}

function finishSession({ options, projectRoot, warn }) {
  if (options['close-issue'] && options['keep-issue']) throw new UsageError('Use --close-issue or --keep-issue, not both.');
  // Local transaction journal survives a missing pointer, a committed finished
  // record, and a process interruption. It is per worktree, never published.
  const journalPath = gitPrivatePath(projectRoot, 'gps-finish.json')
    || path.join(projectRoot, '.scratch', 'gps-finish.json');
  let journal = fs.existsSync(journalPath) ? readJson(journalPath, 'finish recovery journal') : null;
  let session;
  if (journal) {
    if (!isSafeSessionName(journal.sessionId) || typeof journal.finishedAt !== 'string') {
      throw new GpsError('Invalid finish recovery journal.', `Inspect ${journalPath}; no session was selected.`);
    }
    const selected = readCurrentPointer(sessionsDirOf(projectRoot));
    if (selected && selected !== journal.sessionId) {
      throw new GpsError(`Another session (${selected}) is selected; finish recovery for ${journal.sessionId} was not run.`,
        'Resolve the selected session first; the recovery journal and pointer were preserved.');
    }
    const onBranch = currentBranch(projectRoot);
    if (journal.recordPushed && journal.base && onBranch === journal.base) {
      fs.unlinkSync(journalPath);
      return { text: `✅ Session complete: ${journal.sessionId}\nBack on ${journal.base}.\nNext: /gps start <feature-name>.`,
        data: { sessionId: journal.sessionId, finishedAt: journal.finishedAt, recovered: true } };
    }
    if (journal.branch && onBranch !== journal.branch) {
      throw new GpsError(`Finish recovery belongs to branch ${journal.branch}; no changes made.`,
        `Switch to ${journal.branch}, then run /gps finish again.`);
    }
    const sessionsDir = sessionsDirOf(projectRoot);
    const sessionDir = path.join(sessionsDir, journal.sessionId);
    const configPath = path.join(sessionDir, '.session-config.json');
    const config = readJson(configPath);
    if (!config || typeof config !== 'object' || Array.isArray(config) || config.session_id !== journal.sessionId) {
      throw new GpsError('Finish journal does not match a valid session config object.');
    }
    session = { sessionsDir, sessionDir, configPath, config, sessionId: journal.sessionId };
    const previous = journal.options || {};
    options = {
      ...options,
      title: options.title === null ? previous.title : options.title,
      ...(!options['close-issue'] && !options['keep-issue'] && {
        'close-issue': Boolean(previous['close-issue']), 'keep-issue': Boolean(previous['keep-issue']),
      }),
    };
  } else {
    session = resolveSession(projectRoot);
  }
  const { sessionsDir, sessionId, sessionDir, configPath, config } = session;
  const { tickets, bounded, deltas } = checkFinishable(projectRoot, sessionId, sessionDir, config, options, Boolean(journal));
  const specs = deltas.map(({ capability, delta }) => ({ capability, ...deltaCounts(delta) }));
  const boundedIssue = Boolean(config.issue) && !config.git;
  if (!boundedIssue && (options['close-issue'] || options['keep-issue'])) {
    warn(`--${options['close-issue'] ? 'close' : 'keep'}-issue ignored: ${config.issue
      ? 'the pull request closes the issue when it is merged.'
      : 'this session has no GitHub issue.'}`);
  }

  // Before the push, so the leftovers are in the pull request.
  const leftover = commitRemainingChanges(projectRoot, `chore: commit remaining changes (gps finish ${sessionId})`);
  if (!leftover.ok) {
    throw new GpsError(`Remaining changes could not be committed (${leftover.reason}); the session remains open.`,
      'Review and commit only the intended files yourself, then run /gps finish again. Existing changes were preserved.');
  }

  // Before the switch back: the diff needs the session branch at HEAD.
  const shortcuts = collectShortcuts(projectRoot, config);

  if (!journal) {
    journal = { sessionId, branch: currentBranch(projectRoot), base: config.git && config.git.base_branch,
      finishedAt: new Date().toISOString(), options };
    fs.mkdirSync(path.dirname(journalPath), { recursive: true });
    writeJsonAtomic(journalPath, journal);
  } else {
    journal.options = options;
    writeJsonAtomic(journalPath, journal);
  }

  // A worktree session (start --worktree) has a branch on any project; only
  // a GitHub one is pushed and gets a pull request, the others print merge
  // steps. Its base branch is checked out elsewhere, so it never switches.
  const worktreePath = config.git && config.git.worktree_path;
  const deliver = Boolean(config.git) && (!worktreePath || githubEnabled(projectRoot));
  let pr = null;
  if (deliver) {
    pr = openSessionPr(projectRoot, sessionDir, config, tickets, bounded, options.title && options.title.trim(), shortcuts, specs);
    if (!pr.ok) throw new GpsError(`Delivery ${pr.step} failed: ${pr.reason}. The session remains recoverable.`, 'Run /gps finish again after fixing the cause.');
    if (pr.ok) {
      // Saved at once, so a finish interrupted after this point reuses the
      // PR on its next run instead of opening a second one.
      config.git.pr_url = pr.url;
      writeJsonAtomic(configPath, config);
      if (!hasEvent(config, 'pr_opened')) {
        recordEvent(configPath, config, sessionDir, { event: 'pr_opened', detail: { url: pr.url } });
      }
    }
  }

  const issueResult = boundedIssue ? wrapUpIssue(projectRoot, sessionDir, configPath, config, options['close-issue'], journal, journalPath) : null;
  if (issueResult && issueResult.failures.length) {
    throw new GpsError(`Issue delivery failed: ${issueResult.failures.map(f => `${f.step}: ${f.reason}`).join('; ')}.`,
      'The session remains open. Fix the cause, then run /gps finish again.');
  }

  mergeSpecs(projectRoot, sessionDir, configPath, config, deltas);
  // Before the .work/ commit, which then holds what AIDB wrote for it.
  if (deltas.length > 0) sendSpecs(projectRoot, warn, { sessionDir, config });

  const finishedAt = config.finished_at || journal.finishedAt;
  const events = [
    ...getHistory(config),
    ...(!hasEvent(config, 'session_finished') ? [{ at: finishedAt, event: 'session_finished', phase: 'finished', files: ['INDEX.md'] }] : []),
  ];
  const indexPath = path.join(sessionDir, 'INDEX.md');
  replaceFile(indexPath, buildIndex(config, finishedAt, tickets, bounded, pr, events, issueResult, leftover, shortcuts, specs));

  config.finished_at = finishedAt;
  writeJsonAtomic(configPath, config);
  if (!hasEvent(config, 'session_finished')) recordEvent(configPath, config, sessionDir, { event: 'session_finished', files: ['INDEX.md'], at: finishedAt });
  clearCurrentSession(sessionsDir);

  // Before the .work/ commit, so the scratch_cleaned event is in the record.
  const settings = scratchSettings(projectRoot);
  const scratch = cleanScratch(projectRoot, sessionId, { policy: settings.cleanupOnFinish, extraDirs: settings.extraDirs });
  if (scratch.removed.length > 0) {
    recordEvent(configPath, config, sessionDir, {
      event: 'scratch_cleaned',
      detail: { policy: scratch.policy, removed: scratch.removed, freedBytes: scratch.freedBytes },
    });
  }

  // The final record goes in its own commit, then to the pull request.
  const record = commitWorkDir(projectRoot, `chore(gps): finish ${sessionId}`);
  if (!record.ok) throw new GpsError(`Session record commit failed: ${record.reason}.`, 'The finish journal is retained. Fix the cause, then run /gps finish again.');
  let repushed = null;
  if (deliver) {
    repushed = pushBranch(projectRoot, config.git.branch);
    if (!repushed.ok) throw new GpsError(`Session record push failed: ${repushed.reason}.`, 'The finish journal is retained. Fix the cause, then run /gps finish again.');
  }
  journal.recordPushed = true;
  writeJsonAtomic(journalPath, journal);

  // Last, once every session file is committed. Not after a failed commit:
  // the changes it left would be carried over to (or block) the switch.
  let back = null;
  if (config.git && !worktreePath && leftover.ok && record.ok) {
    const base = config.git.base_branch;
    back = base
      ? { base, ...switchBranch(projectRoot, base) }
      : { base, ok: false, reason: 'no base branch was recorded', commands: [] };
  }
  if (back && !back.ok) throw new GpsError(`Session delivered, but switching to ${back.base} failed: ${back.reason}.`,
    'The finish journal is retained. Fix the cause, then run /gps finish again.');
  fs.unlinkSync(journalPath);

  const lines = [`✅ Session complete: ${sessionId}`, `Summary: ${indexPath}`];
  const byHand = (message, commands) => {
    warn(`${message}${commands.length > 0 ? ' Run by hand:' : ''}`);
    for (const command of commands) console.error(`   ${command}`);
  };
  if (leftover.sha) {
    lines.push(`📦 Committed ${leftover.files.length} remaining file(s) (${leftover.sha}): ${leftover.files.join(', ')}`);
  } else if (!leftover.ok) {
    byHand(`Remaining changes not committed (${leftover.reason}).`, leftover.commands);
  }
  if (leftover.untracked.length > 0) warn(`Untracked files left uncommitted: ${leftover.untracked.join(', ')}`);
  const recorded = describeWorkCommit(record);
  if (recorded.line) lines.push(recorded.line);
  if (recorded.warning) warn(recorded.warning);
  if (repushed && !repushed.ok) {
    byHand(`The session record was not pushed (${repushed.reason}).`, [`git push -u origin ${config.git.branch}`]);
  }
  if (scratch.removed.length > 0) {
    const what = scratch.policy === 'all' ? `removed ${scratch.removed[0]}` : `removed ${scratch.removed.length} build tree(s)`;
    lines.push(`🧹 Scratch: ${what}, freed ${formatBytes(scratch.freedBytes)} (policy ${scratch.policy})`);
  }
  for (const failure of scratch.failures) warn(`Scratch cleanup left ${failure.path} behind (${failure.reason}).`);
  if (specs.length > 0) lines.push(`📐 Spec merged into .work/specs/: ${specs.map((c) => `${c.capability} ${describeCounts(c)}`).join(', ')}`);
  if (config.changelog) {
    const { bump, bullets } = config.changelog;
    lines.push(`📝 Changelog: ${bump}${typeof bullets === 'number' ? ` (${bullets} bullet(s))` : ''}`);
  }
  if (pr && pr.ok) {
    lines.push(`🔀 Pull request ${describePullRequest(pr)}`, pr.url);
  } else if (pr) {
    byHand(`Pull request not opened (${pr.step === 'push' ? 'git push' : 'gh pr create'} failed: ${pr.reason}).`, pr.commands);
  }
  if (back && back.ok) {
    lines.push(`↩️  Back on ${back.base}: ${pr.ok ? 'merge the pull request' : 'open the pull request with the commands above, merge it'}, then git pull`);
  } else if (back) {
    byHand(`Still on ${config.git.branch}: switching to the base branch failed (${back.reason}).`, back.commands);
  } else if (worktreePath) {
    const { branch, base_branch: base } = config.git;
    if (!deliver) {
      lines.push(`🔀 Merge ${branch} into ${base} from the checkout that has ${base}: git switch ${base} && git merge --no-ff ${branch}`);
    }
    lines.push(`🌳 Worktree ${worktreePath} is no longer needed${deliver ? ' once the pull request is merged' : ' after the merge'}: `
      + `git worktree remove ${quoteArg(worktreePath)} (gps never removes it)`);
  } else if (config.git) {
    warn(`Still on ${config.git.branch}: commit the remaining changes, then git switch ${config.git.base_branch}.`);
  }
  if (issueResult) {
    const number = config.issue.number;
    if (issueResult.commented) lines.push(`💬 Summary posted on issue #${number}: ${config.issue.url}`);
    if (issueResult.closed) lines.push(`✅ Issue #${number} closed`);
    for (const failure of issueResult.failures) byHand(`Issue #${number}: ${failure.step} failed (${failure.reason}).`, failure.commands);
  }

  if (shortcuts.length > 0) {
    lines.push('', `🪢 Shortcuts (${shortcuts.length}):`, ...shortcuts.map((s) => `   ${describeShortcut(s)}`));
  }

  // With shortcuts the last line is the capture Next: line.
  const unfinished = listUnfinishedSessions(sessionsDir);
  lines.push('', unfinished.length > 0
    ? `Unfinished sessions: ${unfinished.map((s) => s.sessionId).join(', ')}. ${shortcuts.length > 0 ? 'Ask' : 'Next: ask'} the user whether to switch to one (${SET_CURRENT}).`
    : `No unfinished sessions.${shortcuts.length > 0 ? '' : ' Next: /gps start <feature-name>.'}`);
  if (shortcuts.length > 0) lines.push('Next: /idea capture <name> to keep the shortcuts above as Ideas (one each, or one listing them all).');

  return {
    text: lines.join('\n'),
    data: {
      sessionId, indexPath, finishedAt, leftover, record, pr, back, issue: issueResult, shortcuts,
      ...(specs.length > 0 && { spec: specs }),
      scratch: { policy: scratch.policy, removed: scratch.removed, freedBytes: scratch.freedBytes, failures: scratch.failures },
      unfinished: unfinished.map((s) => s.sessionId),
    },
  };
}

main({
  usage: 'finish.js [--close-issue | --keep-issue] [--title <title>] [--json]',
  options: { 'close-issue': 'boolean', 'keep-issue': 'boolean', title: 'string' },
  run: finishSession,
});
