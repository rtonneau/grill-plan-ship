#!/usr/bin/env node

/**
 * node tests/live/multi-dev-aidb.js [--scenario <n>]... [--dir <path>] [--json]
 *
 * Live check, run by hand (not a *.test.js file: npm test and CI skip it):
 * does a project that several developers drive with gps get merge conflicts
 * with the AIDB link on (repo database from `aidb init --repo`) that it does
 * not get with the link off?
 *
 * Scenarios 1-3 run twice, link off (the baseline) and on, each time in a new
 * project: a local bare remote, clones a and b (developers A and B) and, for
 * scenario 2, one extra worktree. Developers drive real gps sessions through
 * this checkout's scripts (start, grill, plan, a ticket with a code commit,
 * finish), add a distinct glossary term each (so the baseline exercises a
 * file gps shares), and, with the link on, record decisions with
 * `aidb record` in place of the agent's MCP records. Branches are merged into
 * main in a separate clone, a local stand-in for GitHub's buttons:
 *   1. two clones, merged one after the other with merge --no-ff, merge
 *      --squash + commit, and rebase then fast-forward;
 *   2. one developer, two parallel sessions (the clone's checkout and one
 *      start.js --worktree), both merged;
 *   3. A's session is merged; B pulls main, rebases the session branch onto
 *      it, records more and finishes; then B's is merged.
 * A conflict is resolved by taking the union of both sides (or the merge is
 * aborted), so the run carries on and reports. After each link-on merge, a
 * fresh clone of main checks that aidb reads the event files, that recall
 * finds every merged decision, and that each event counts once.
 *
 * Scenario 4 runs link-on only (purge and compact need aidb) and compares
 * what git does with AIDB's README ("Merge branches"):
 *   4a. two branches purge different events of one committed event file, once
 *       on neighbouring lines and once with a line between them;
 *   4b. two clones run `aidb compact` on main, once with most events in one
 *       file and once with event files of the same size.
 * After each, the checks above and one more gps session, whose chore(gps)
 * commit must take the new events.
 *
 * Everything is built under .scratch/tests/<session-id>/ (or --dir). Every
 * aidb call gets a scratch AIDB_PATH; GPS_*, GIT_*, AIDB_* and CLAUDE* of the
 * caller's environment are dropped, and git reads a scratch global config.
 * Exit 0: no new conflict, no aidb read or count failure and no scenario 4
 * finding (an outcome unlike the README, a failed check or gps commit); 1 otherwise;
 * 2 when it cannot run (aidb missing or older than 0.5.0, bad arguments).
 */

const fs = require('fs');
const path = require('path');
const { spawnSync, execFileSync } = require('child_process');

const REPO = path.resolve(__dirname, '..', '..');
const MIN_AIDB = [0, 5, 0];
const MODES = { merge: 'merge --no-ff', squash: 'merge --squash + commit', rebase: 'rebase, then fast-forward' };
const TITLES = {
  1: 'two clones, parallel sessions merged into main one after the other',
  2: 'one developer, two parallel sessions (checkout + start.js --worktree)',
  3: 'B pulls main after A\'s merge, rebases the session branch, records more, finishes',
  4: 'purge on two branches, compact in two clones (link on only, against AIDB\'s README)',
};

// Before helpers.js spawns anything: nothing of the caller's gps, git, aidb
// or Claude Code environment reaches the throwaway repos.
for (const key of Object.keys(process.env)) {
  if (/^(GPS_|GIT_|AIDB_|CLAUDE)/i.test(key)) delete process.env[key];
}
const h = require('../helpers');

function usage(message) {
  if (message) console.error(`❌ ${message}`);
  console.error('Usage: node tests/live/multi-dev-aidb.js [--scenario <1|2|3|4>]... [--dir <path>] [--json]');
  process.exit(2);
}

function parseArgs(argv) {
  const opts = { scenarios: [], dir: null, json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--json') opts.json = true;
    else if (arg === '--help' || arg === '-h') usage();
    else if (arg === '--scenario' || arg === '--dir') {
      const value = argv[i += 1];
      if (!value) usage(`${arg} needs a value.`);
      if (arg === '--dir') opts.dir = path.resolve(value);
      else opts.scenarios.push(...value.split(',').map(Number));
    } else usage(`Unknown argument ${arg}.`);
  }
  if (opts.scenarios.some((n) => !TITLES[n])) usage('--scenario takes 1, 2, 3 or 4.');
  if (opts.scenarios.length === 0) opts.scenarios = [1, 2, 3, 4];
  opts.scenarios = [...new Set(opts.scenarios)].sort();
  return opts;
}

const progress = (line) => process.stderr.write(`${line}\n`);

// ---------- processes ----------

// git in `cwd`: { code, out, err }; never throws.
function gitRun(cwd, args) {
  const res = spawnSync('git', args, { cwd, encoding: 'utf-8' });
  return { code: res.status, out: String(res.stdout || '').trim(), err: String(res.stderr || '').trim() };
}

function gitOk(cwd, args) {
  const res = gitRun(cwd, args);
  if (res.code !== 0) throw new Error(`git ${args.join(' ')} failed in ${cwd}: ${res.err || res.out}`);
  return res.out;
}

const gitBuffer = (cwd, args) => execFileSync('git', args, { cwd, stdio: ['ignore', 'pipe', 'ignore'] });

// aidb in `cwd` with the developer's scratch database: { code, out, err }.
function aidbRun(cwd, env, args) {
  if (!env.AIDB_PATH) throw new Error('aidb called without a scratch AIDB_PATH');
  const res = spawnSync('aidb', args, { cwd, encoding: 'utf-8', env: { ...process.env, ...env } });
  return { code: res.status, out: String(res.stdout || '').trim(), err: String(res.stderr || res.error || '').trim() };
}

function aidbJson(cwd, env, args) {
  const res = aidbRun(cwd, env, ['--json', ...args]);
  if (res.code !== 0) throw new Error(`aidb ${args.join(' ')} failed (exit ${res.code}): ${res.err}`);
  return JSON.parse(res.out);
}

// The aidb on PATH, 0.5.0 or newer, else the run stops (nothing is installed).
function requireAidb() {
  const res = spawnSync('aidb', ['--version'], { encoding: 'utf-8' });
  if (res.error || res.status !== 0) {
    console.error('❌ aidb is not on the PATH. Install aidb 0.5.0 or newer yourself (this script installs nothing), then re-run.');
    process.exit(2);
  }
  const version = String(res.stdout).trim();
  const match = /(\d+)\.(\d+)\.(\d+)/.exec(version);
  const parsed = match ? match.slice(1, 4).map(Number) : null;
  const older = !parsed || parsed.map((n, i) => n - MIN_AIDB[i]).find((d) => d !== 0) < 0;
  if (older) {
    console.error(`❌ ${version || 'aidb'} is older than ${MIN_AIDB.join('.')} (or unreadable). Install a newer aidb yourself, then re-run.`);
    process.exit(2);
  }
  return version;
}

const samePath = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();

// git and gps must act on the throwaway repo, not on grill-plan-ship.
function assertOwnRepo(cwd) {
  const top = gitOk(cwd, ['rev-parse', '--show-toplevel']);
  if (!samePath(top, cwd)) throw new Error(`${cwd} resolves to the repository ${top}; stopping.`);
}

// aidb must use the clone's own repo database.
function assertOwnAidb(cwd, env) {
  const where = aidbRun(cwd, env, ['path']);
  const inside = where.code === 0 && path.resolve(where.out).toLowerCase().startsWith(path.resolve(cwd).toLowerCase() + path.sep);
  if (!inside) throw new Error(`aidb in ${cwd} uses ${where.out || where.err}, not the clone's repo database; stopping.`);
}

// ---------- project setup ----------

function clone(from, to, name) {
  gitOk(path.dirname(to), ['clone', '-q', from, to]);
  assertOwnRepo(to);
  gitOk(to, ['config', 'user.name', name]);
  gitOk(to, ['config', 'user.email', `${name.toLowerCase().replace(/\W+/g, '-')}@example.com`]);
  return to;
}

// The remote and clone a with gps set up (and the link on), then clone b.
function setupProject(runDir, link) {
  fs.mkdirSync(path.join(runDir, 'aidb'), { recursive: true });
  const remote = path.join(runDir, 'remote.git');
  gitOk(runDir, ['init', '-q', '--bare', '-b', 'main', remote]);
  const envA = { AIDB_PATH: path.join(runDir, 'aidb', 'a.db') };
  const a = clone(remote, path.join(runDir, 'a'), 'Developer A');
  fs.writeFileSync(path.join(a, 'app.js'), 'console.log(1);\n');
  gitOk(a, ['add', 'app.js']);
  gitOk(a, ['commit', '-q', '-m', 'initial']);
  h.ok(a, 'init.js', ['--apply'], envA);
  // One glossary on main, which each developer then adds a term to.
  h.ok(a, 'domain-doc.js', ['glossary'], envA);
  gitOk(a, ['add', '.work/GLOSSARY.md']);
  gitOk(a, ['commit', '-q', '-m', 'docs: glossary']);
  if (link) {
    for (const step of ['link', 'init', 'sync', 'commit']) h.ok(a, 'config.js', ['--enable-aidb', '--step', step], envA);
    assertOwnAidb(a, envA);
  }
  gitOk(a, ['push', '-q', '-u', 'origin', 'main']);
  const b = clone(remote, path.join(runDir, 'b'), 'Developer B');
  return { runDir, remote, link, a, b, envA, envB: { AIDB_PATH: path.join(runDir, 'aidb', 'b.db') } };
}

// ---------- gps sessions ----------

// A session: { dev, feature, ticket, branch, cwd, env, worktreeOf? }.
function makeSession(dev, cwd, env, extra = {}) {
  const lower = dev.toLowerCase();
  return {
    dev, cwd, env, feature: `${lower} feature`, ticket: `${lower}-work`, branch: `feat/${lower}-feature`,
    sessionId: null, decisions: [], leftover: [], ...extra,
  };
}

function record(project, session, n) {
  if (!project.link) return;
  if (session.decisions.length === 0) assertOwnAidb(session.cwd, session.env);
  const token = `zx${session.dev.toLowerCase()}${n}k`;
  const out = aidbJson(session.cwd, session.env, ['record', 'decision', `Developer ${session.dev} decision ${token}`,
    '--reason', `Stands in for the agent's record ${n} of ${session.dev}.`, '--path', `${session.ticket}.js`,
    '--session', session.sessionId]);
  session.decisions.push({ id: out.id, token });
}

function addGlossaryTerm(session) {
  const file = path.join(session.cwd, '.work', 'GLOSSARY.md');
  fs.appendFileSync(file, `\n**Term ${session.dev}**:\nThe thing developer ${session.dev} named.\n_Avoid_: thing ${session.dev}\n`);
}

const STEPS = {
  start(project, s) {
    if (s.worktreeOf) {
      const data = h.json(s.worktreeOf, 'start.js', [s.feature, '--worktree', '--path', s.cwd, '--base', 'main'], s.env);
      assertOwnRepo(s.cwd);
      s.branch = data.worktree.branch;
      s.sessionId = data.sessionId;
    } else {
      gitOk(s.cwd, ['switch', '-q', '-c', s.branch, 'main']);
      s.sessionId = h.json(s.cwd, 'start.js', [s.feature], s.env).sessionId;
    }
  },
  grill(project, s) { h.writeGrill(s.cwd, {}, s.env); },
  plan(project, s) { h.writePlan(s.cwd, [s.ticket], {}, s.env); },
  decide(project, s) { record(project, s, s.decisions.length + 1); },
  ticket(project, s) { h.completeTicket(s.cwd, 1, s.ticket, s.env); },
  glossary(project, s) { addGlossaryTerm(s); },
  finish(project, s) {
    h.ok(s.cwd, 'finish.js', ['--title', `${s.dev} feature`], s.env);
    const left = gitRun(s.cwd, ['status', '--porcelain', '--untracked-files=all']).out;
    s.leftover = left ? left.split('\n').map((l) => l.trim()) : [];
  },
  push(project, s) { gitOk(s.cwd, ['push', '-q', '--force', 'origin', `${s.branch}:${s.branch}`]); },
};
const FULL = ['start', 'grill', 'plan', 'decide', 'ticket', 'glossary', 'decide', 'finish', 'push'];

// Runs `steps` on every session, one step at a time across them.
function interleave(project, sessions, steps) {
  for (const step of steps) for (const s of sessions) STEPS[step](project, s);
}

// ---------- merges and conflicts ----------

// Unmerged paths: [{ path, status }] from the index stages.
function conflicted(cwd) {
  const out = gitRun(cwd, ['ls-files', '-u', '-z']).out;
  const stages = new Map();
  for (const entry of out.split('\0').filter(Boolean)) {
    const [meta, file] = entry.split('\t');
    if (!stages.has(file)) stages.set(file, new Set());
    stages.get(file).add(Number(meta.split(' ')[2]));
  }
  return [...stages].map(([file, set]) => {
    let status = 'content';
    if (!set.has(1)) status = 'add/add';
    else if (!set.has(2) || !set.has(3)) status = 'modify/delete';
    return { path: file, status, stages: set };
  });
}

// Resolves every unmerged path with the union of both sides (a deleted side
// keeps the other). True on success.
function resolveUnion(cwd, conflicts, tmpDir) {
  try {
    for (const c of conflicts) {
      const target = path.join(cwd, c.path);
      const show = (n) => gitBuffer(cwd, ['show', `:${n}:${c.path}`]);
      if (c.stages.has(2) && c.stages.has(3)) {
        fs.mkdirSync(tmpDir, { recursive: true });
        const files = ['ours', 'base', 'theirs'].map((n) => path.join(tmpDir, n));
        fs.writeFileSync(files[0], show(2));
        fs.writeFileSync(files[1], c.stages.has(1) ? show(1) : '');
        fs.writeFileSync(files[2], show(3));
        const merged = spawnSync('git', ['merge-file', '-p', '--union', ...files], { cwd });
        if (merged.status !== 0) return false;
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, merged.stdout);
        gitOk(cwd, ['add', '--', c.path]);
      } else if (c.stages.has(2) || c.stages.has(3)) {
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, show(c.stages.has(2) ? 2 : 3));
        gitOk(cwd, ['add', '--', c.path]);
      } else {
        gitOk(cwd, ['rm', '-q', '--', c.path]);
      }
    }
    return true;
  } catch (_err) {
    return false;
  }
}

const strip = (list) => list.map(({ path: p, status }) => ({ path: p, status }));

function rebaseInProgress(cwd) {
  return ['rebase-merge', 'rebase-apply'].some((d) => fs.existsSync(path.resolve(cwd, gitOk(cwd, ['rev-parse', '--git-path', d]))));
}

// Rebases the checked-out branch onto `onto`: { conflicts, resolution }.
function rebaseOnto(cwd, onto, tmpDir) {
  const seen = [];
  let res = gitRun(cwd, ['rebase', '--autostash', onto]);
  for (let guard = 0; res.code !== 0 && rebaseInProgress(cwd); guard += 1) {
    const now = conflicted(cwd);
    if (guard > 100 || (now.length > 0 && !resolveUnion(cwd, now, tmpDir))) {
      seen.push(...strip(now));
      gitRun(cwd, ['rebase', '--abort']);
      return { conflicts: seen, resolution: 'aborted' };
    }
    seen.push(...strip(now));
    res = gitRun(cwd, ['rebase', '--continue']);
    // A commit the resolution left empty is dropped.
    if (res.code !== 0 && rebaseInProgress(cwd) && conflicted(cwd).length === 0) res = gitRun(cwd, ['rebase', '--skip']);
  }
  if (res.code !== 0) throw new Error(`git rebase ${onto} failed in ${cwd}: ${res.err || res.out}`);
  return { conflicts: seen, resolution: seen.length ? 'union' : 'clean' };
}

// Lands origin/<branch> on main in the merge clone with `mode`.
function land(cwd, branch, mode, tmpDir) {
  const ref = `origin/${branch}`;
  if (mode === 'rebase') {
    const temp = `land/${branch}`;
    gitOk(cwd, ['switch', '-q', '-c', temp, ref]);
    const result = rebaseOnto(cwd, 'main', tmpDir);
    gitOk(cwd, ['switch', '-q', 'main']);
    if (result.resolution !== 'aborted') gitOk(cwd, ['merge', '-q', '--ff-only', temp]);
    return result;
  }
  const args = mode === 'squash' ? ['merge', '--squash', ref] : ['merge', '--no-ff', '-m', `Merge ${branch}`, ref];
  const res = gitRun(cwd, args);
  const found = res.code === 0 ? [] : conflicted(cwd);
  if (res.code !== 0 && found.length === 0) throw new Error(`git ${args.join(' ')} failed: ${res.err || res.out}`);
  if (found.length > 0 && !resolveUnion(cwd, found, tmpDir)) {
    gitRun(cwd, mode === 'squash' ? ['reset', '-q', '--hard'] : ['merge', '--abort']);
    return { conflicts: strip(found), resolution: 'aborted' };
  }
  if (mode === 'squash') gitOk(cwd, ['commit', '-q', '-m', `${branch} (squashed)`]);
  else if (found.length > 0) gitOk(cwd, ['commit', '-q', '--no-edit']);
  return { conflicts: strip(found), resolution: found.length ? 'union' : 'clean' };
}

// ---------- aidb checks ----------

// Event lines in `files` ({ name, text }): ids, duplicates and unreadable lines.
function parseEvents(files) {
  const ids = [];
  const bad = [];
  for (const { name, text } of files) {
    text.split('\n').forEach((line, i) => {
      if (!line.trim()) return;
      try {
        ids.push(JSON.parse(line).id);
      } catch (_err) {
        bad.push(`${name}:${i + 1}`);
      }
    });
  }
  const unique = new Set(ids);
  return { ids: unique, lines: ids.length, duplicates: ids.length - unique.size, bad };
}

function eventsAt(cwd, ref) {
  const names = gitRun(cwd, ['ls-tree', '-r', '--name-only', ref, '--', '.work/aidb/events']).out.split('\n').filter(Boolean);
  return parseEvents(names.map((name) => ({ name, text: gitBuffer(cwd, ['show', `${ref}:${name}`]).toString('utf-8') })));
}

// From a fresh clone of the merge clone's main: aidb reads, recall finds the
// merged decisions, and the events count once. { after, ok, problems, count }.
function checkAidb(mergeClone, label, tag, expected) {
  const dir = clone(mergeClone, path.join(path.dirname(mergeClone), `chk-${tag}`), 'Checker');
  const env = { AIDB_PATH: path.join(path.dirname(mergeClone), 'aidb', `chk-${tag}.db`) };
  const problems = [];
  const eventsDir = path.join(dir, '.work', 'aidb', 'events');
  const files = fs.existsSync(eventsDir) ? fs.readdirSync(eventsDir).map((name) => ({
    name, text: fs.readFileSync(path.join(eventsDir, name), 'utf-8'),
  })) : [];
  const onMain = parseEvents(files);
  if (onMain.bad.length) problems.push(`unreadable event lines: ${onMain.bad.join(', ')}`);
  const lost = [...expected.fileIds].filter((id) => !onMain.ids.has(id));
  if (lost.length) problems.push(`events of the merged branches missing on main: ${lost.join(', ')}`);
  let count = null;
  try {
    assertOwnAidb(dir, env);
    aidbJson(dir, env, ['sync']);
    const overview = aidbJson(dir, env, ['overview']);
    const commits = Number(gitOk(dir, ['rev-list', '--count', 'HEAD']));
    count = { aidb: overview.events.count, fileEvents: onMain.ids.size, commits, duplicateLines: onMain.duplicates };
    if (count.aidb !== count.fileEvents + commits) {
      problems.push(`aidb counts ${count.aidb} events, expected ${count.fileEvents} in the files + ${commits} commits`);
    }
    const inForce = overview.decisionsInForce.map((d) => d.id);
    for (const d of expected.decisions) {
      const times = inForce.filter((id) => id === d.id).length;
      if (times !== 1) problems.push(`overview lists decision ${d.id} (${d.token}) ${times} times`);
      const found = aidbJson(dir, env, ['recall', d.token]).decisions.filter((r) => r.id === d.id).length;
      if (found !== 1) problems.push(`recall ${d.token} finds decision ${d.id} ${found} times`);
    }
  } catch (err) {
    problems.push(`aidb read failed: ${String(err.message).split('\n')[0]}`);
  }
  return { after: label, ok: problems.length === 0, problems, count };
}

// What the merged sessions expect on main: their decisions and the event ids
// at their branch tips (read in the merge clone).
function expectation(mergeClone, sessions) {
  const fileIds = new Set();
  for (const s of sessions) for (const id of eventsAt(mergeClone, `origin/${s.branch}`).ids) fileIds.add(id);
  return { decisions: sessions.flatMap((s) => s.decisions), fileIds };
}

// ---------- scenarios ----------

// A merge clone's record of what it landed: { conflicts, aidb, touched }.
// landOne(s, expected, tag) first notes the files s's branch brings to main
// (since their merge base), then lands it with `mode` and, with the link
// on, checks aidb against the `expected` sessions.
function merger(project, m, mode) {
  const out = { conflicts: [], aidb: [], touched: {} };
  out.landOne = (s, expected, tag) => {
    const ref = `origin/${s.branch}`;
    const base = gitOk(m, ['merge-base', 'HEAD', ref]);
    out.touched[s.branch] = gitOk(m, ['diff', '--name-only', base, ref]).split('\n').filter(Boolean);
    const result = land(m, s.branch, mode, path.join(project.runDir, 'tmp'));
    for (const c of result.conflicts) out.conflicts.push({ merge: `${s.dev} (${s.branch})`, ...c, resolution: result.resolution });
    if (project.link) out.aidb.push(checkAidb(m, `${s.dev} merged`, tag, expectation(m, expected)));
  };
  return out;
}

// Lands `sessions` one after the other with `mode` in a new merge clone.
function mergeAll(project, sessions, mode) {
  const out = merger(project, clone(project.remote, path.join(project.runDir, `m-${mode}`), 'Maintainer'), mode);
  sessions.forEach((s, i) => out.landOne(s, sessions.slice(0, i + 1), `${mode}-${i + 1}`));
  return out;
}

// The files that more than one landed branch brought.
function shared(touchedByBranch) {
  const all = Object.values(touchedByBranch).flat();
  return [...new Set(all.filter((f, i) => all.indexOf(f) !== i))].sort();
}

function scenario1(project) {
  const sessions = [makeSession('A', project.a, project.envA), makeSession('B', project.b, project.envB)];
  interleave(project, sessions, FULL);
  const modes = {};
  for (const mode of ['merge', 'squash', 'rebase']) modes[mode] = mergeAll(project, sessions, mode);
  return { sessions, modes };
}

function scenario2(project) {
  const sessions = [
    makeSession('A', project.a, project.envA),
    makeSession('A2', path.join(project.runDir, 'a-wt'), project.envA, { worktreeOf: project.a }),
  ];
  interleave(project, sessions, FULL);
  return { sessions, modes: { merge: mergeAll(project, sessions, 'merge') } };
}

function scenario3(project) {
  const [a, b] = [makeSession('A', project.a, project.envA), makeSession('B', project.b, project.envB)];
  interleave(project, [a, b], ['start', 'grill', 'plan', 'decide']);
  interleave(project, [a], ['ticket', 'glossary', 'decide', 'finish', 'push']);
  const m = clone(project.remote, path.join(project.runDir, 'm-merge'), 'Maintainer');
  const out = merger(project, m, 'merge');
  out.landOne(a, [a], 'merge-1');
  gitOk(m, ['push', '-q', 'origin', 'main']);
  // B pulls main mid-session and rebases the session branch onto it.
  gitOk(b.cwd, ['fetch', '-q', 'origin']);
  gitOk(b.cwd, ['switch', '-q', 'main']);
  gitOk(b.cwd, ['merge', '-q', '--ff-only', 'origin/main']);
  gitOk(b.cwd, ['switch', '-q', b.branch]);
  const rebased = rebaseOnto(b.cwd, 'main', path.join(project.runDir, 'tmp'));
  for (const c of rebased.conflicts) out.conflicts.push({ merge: `B rebases ${b.branch} onto main`, ...c, resolution: rebased.resolution });
  interleave(project, [b], ['decide', 'ticket', 'glossary', 'decide', 'finish', 'push']);
  gitOk(m, ['fetch', '-q', 'origin']);
  out.landOne(b, [a, b], 'merge-2');
  return { sessions: [a, b], modes: { merge: out } };
}

const SCENARIOS = { 1: scenario1, 2: scenario2, 3: scenario3 };

// ---------- scenario 4: purge and compact ----------

const EVENTS = '.work/aidb/events';

const eventFiles = (cwd) => fs.readdirSync(path.join(cwd, EVENTS)).sort().map((name) => ({
  name, text: fs.readFileSync(path.join(cwd, EVENTS, name), 'utf-8'),
}));

function commitEvents(cwd, message) {
  gitOk(cwd, ['add', '-A', '--', EVENTS]);
  gitOk(cwd, ['commit', '-q', '-m', message]);
}

// A link-on project whose main holds one committed event file per entry of
// `sizes`, with that many decisions. b is up to date.
function seedProject(runDir, sizes) {
  fs.mkdirSync(runDir, { recursive: true });
  const project = setupProject(runDir, true);
  const seed = makeSession('S', project.a, project.envA, { sessionId: 'seed' });
  for (const size of sizes) {
    for (let i = 0; i < size; i += 1) STEPS.decide(project, seed);
    commitEvents(project.a, 'chore: seed events');
  }
  gitOk(project.a, ['push', '-q', 'origin', 'main']);
  gitOk(project.b, ['pull', '-q', '--ff-only']);
  return { project, decisions: seed.decisions, fileIds: eventsAt(project.a, 'HEAD').ids };
}

// git merge `ref`: the CONFLICT lines git printed and the unmerged paths.
function mergeSeen(cwd, ref) {
  const res = gitRun(cwd, ['merge', '--no-ff', '-m', `Merge ${ref}`, ref]);
  const seen = `${res.out}\n${res.err}`.split('\n').filter((l) => l.startsWith('CONFLICT'));
  const unmerged = conflicted(cwd).map((c) => c.path);
  if (res.code !== 0 && unmerged.length === 0) throw new Error(`git merge ${ref} failed in ${cwd}: ${res.err || res.out}`);
  return { seen, unmerged };
}

// "Keep the purged version of each line and remove the conflict markers."
function keepPurged(file) {
  const lines = new Map();
  for (const line of fs.readFileSync(file, 'utf-8').split('\n')) {
    if (!line.startsWith('{')) continue;
    const event = JSON.parse(line);
    if (event.purged || !lines.has(event.id)) lines.set(event.id, line);
  }
  fs.writeFileSync(file, `${[...lines.values()].join('\n')}\n`);
}

// After the merge is committed in `cwd`: a developer there starts another gps
// session, records and saves the plan; gps's chore(gps) commit must take the
// new events and leave none behind.
function nextGpsCommit(project, cwd, env) {
  const name = 'gps\'s next chore(gps) commit takes the events';
  try {
    const before = gitOk(cwd, ['rev-parse', 'HEAD']);
    const s = makeSession('N', cwd, env);
    for (const step of ['start', 'grill', 'decide', 'plan']) STEPS[step](project, s);
    const committed = gitOk(cwd, ['log', '--format=', '--name-only', '--grep=^chore(gps)', `${before}..HEAD`, '--', EVENTS]);
    const left = gitOk(cwd, ['status', '--porcelain', '--untracked-files=all', '--', '.work/aidb']);
    const ok = committed !== '' && left === '';
    return { name, ok, detail: ok ? '' : `committed: ${committed || 'none'}; left: ${left || 'none'}` };
  } catch (err) {
    return { name, ok: false, detail: String(err.message).split('\n').slice(0, 2).join(' ') };
  }
}

function purgeCase(runDir, title, purged) {
  const { project, decisions, fileIds } = seedProject(runDir, [3]);
  const file = eventFiles(project.a).find((f) => f.text.includes(decisions[0].token));
  if (!decisions.every((d) => file.text.includes(d.id))) throw new Error('the seeded events are not in one file');
  const targets = purged.map((i) => decisions[i]);
  [[project.a, project.envA, 'purge-a'], [project.b, project.envB, 'purge-b']].forEach(([cwd, env, branch], i) => {
    gitOk(cwd, ['switch', '-q', '-c', branch, 'main']);
    assertOwnAidb(cwd, env);
    const res = aidbRun(cwd, env, ['purge', targets[i].id, '--yes']);
    if (res.code !== 0) throw new Error(`aidb purge ${targets[i].id} failed: ${res.err}`);
    commitEvents(cwd, `chore: ${branch}`);
    gitOk(cwd, ['push', '-q', 'origin', branch]);
  });
  const m = clone(project.remote, path.join(runDir, 'm'), 'Maintainer');
  const envM = { AIDB_PATH: path.join(runDir, 'aidb', 'm.db') };
  assertOwnAidb(m, envM);
  gitOk(m, ['merge', '-q', '--no-ff', '-m', 'Merge purge-a', 'origin/purge-a']);
  const { seen, unmerged } = mergeSeen(m, 'origin/purge-b');
  const target = `${EVENTS}/${file.name}`;
  const matches = unmerged.length === 1 && unmerged[0] === target && seen.some((l) => l.startsWith('CONFLICT (content)'));
  const checks = [];
  if (unmerged.length) {
    const read = aidbRun(m, envM, ['overview']);
    checks.push({
      name: 'aidb refuses to read the conflicted file and names the line',
      ok: read.code !== 0 && read.err.includes(file.name) && /line \d+/.test(read.err),
      detail: read.code === 0 ? 'aidb read it' : read.err.split('\n')[0],
    });
    if (unmerged.length !== 1 || unmerged[0] !== target) throw new Error(`unexpected conflicts: ${unmerged.join(', ')}`);
    keepPurged(path.join(m, target));
    gitOk(m, ['add', '--', target]);
    gitOk(m, ['commit', '-q', '--no-edit']);
  }
  const back = eventFiles(m).map((f) => f.text).join('');
  const kept = targets.filter((d) => back.includes(d.token));
  checks.push({ name: 'both purged texts are gone from the merged files', ok: kept.length === 0, detail: kept.map((d) => d.id).join(', ') });
  const aidb = checkAidb(m, 'the merge', 'purge', { decisions: decisions.filter((d) => !targets.includes(d)), fileIds });
  gitOk(m, ['push', '-q', 'origin', 'main']);
  gitOk(project.a, ['switch', '-q', 'main']);
  gitOk(project.a, ['pull', '-q', '--ff-only']);
  checks.push(nextGpsCommit(project, project.a, project.envA));
  return { case: title, readme: `a content conflict in ${target}`, seen, matches, checks, aidb };
}

function compactCase(runDir, title, sizes) {
  const { project, decisions, fileIds } = seedProject(runDir, sizes);
  for (const [cwd, env] of [[project.a, project.envA], [project.b, project.envB]]) {
    assertOwnAidb(cwd, env);
    const res = aidbRun(cwd, env, ['compact']);
    if (res.code !== 0) throw new Error(`aidb compact failed in ${cwd}: ${res.err}`);
    gitOk(cwd, ['commit', '-q', '-m', 'chore: compact the aidb event files']);
  }
  gitOk(project.a, ['push', '-q', 'origin', 'main']);
  gitOk(project.b, ['fetch', '-q', 'origin']);
  const { seen, unmerged } = mergeSeen(project.b, 'origin/main');
  const matches = seen.some((l) => l.startsWith('CONFLICT (rename/rename)'));
  if (unmerged.length) {
    const other = unmerged.filter((p) => !p.startsWith(`${EVENTS}/`));
    if (other.length) throw new Error(`unexpected conflicts: ${other.join(', ')}`);
    // "Keep both new files."
    commitEvents(project.b, 'Merge origin/main');
  }
  const files = eventFiles(project.b);
  const all = parseEvents(files);
  const checks = [{
    name: 'both compacted files are kept',
    ok: all.duplicates > 0 && files.length === 2,
    detail: `${files.length} event file(s), ${all.duplicates} duplicate line(s)`,
  }];
  const aidb = checkAidb(project.b, 'the merge', 'compact', { decisions, fileIds });
  checks.push(nextGpsCommit(project, project.b, project.envB));
  return { case: title, readme: 'a rename conflict', seen, matches, checks, aidb };
}

function scenario4(root) {
  const cases = [
    ['4a purge, neighbouring lines', purgeCase, [0, 1]],
    ['4a purge, a line between them', purgeCase, [0, 2]],
    ['4b compact, most events in one file (5 + 1)', compactCase, [5, 1]],
    ['4b compact, files of the same size (1 + 1 + 1)', compactCase, [1, 1, 1]],
  ];
  return cases.map(([title, run, arg], i) => {
    progress(`Scenario ${title}...`);
    const result = run(path.join(root, `s4-${i + 1}`), title, arg);
    result.ok = result.matches && result.checks.every((c) => c.ok) && result.aidb.ok;
    return result;
  });
}

function runScenario(n, root) {
  if (n === 4) return { scenario: n, title: TITLES[n], cases: scenario4(root), modes: [] };
  const runs = {};
  for (const link of [false, true]) {
    const label = link ? 'on' : 'off';
    progress(`Scenario ${n}, link ${label}: building the project and the sessions...`);
    const runDir = path.join(root, `s${n}-${label}`);
    fs.mkdirSync(runDir, { recursive: true });
    const project = setupProject(runDir, link);
    const result = SCENARIOS[n](project);
    const first = Object.values(result.modes)[0].touched;
    runs[label] = {
      dir: runDir,
      touched: { byBranch: first, shared: shared(first) },
      leftover: Object.fromEntries(result.sessions.map((s) => [s.dev, s.leftover])),
      decisions: Object.fromEntries(result.sessions.map((s) => [s.dev, s.decisions.map((d) => d.id)])),
      modes: Object.fromEntries(Object.entries(result.modes).map(([mode, r]) => [mode, { conflicts: r.conflicts, aidb: r.aidb }])),
    };
  }
  const modes = Object.keys(runs.on.modes).map((mode) => {
    const paths = (label) => [...new Set(runs[label].modes[mode].conflicts.map((c) => c.path))].sort();
    const off = paths('off');
    return {
      mode, off, on: paths('on'), newConflicts: paths('on').filter((p) => !off.includes(p)),
      details: { off: runs.off.modes[mode].conflicts, on: runs.on.modes[mode].conflicts },
      aidb: runs.on.modes[mode].aidb,
    };
  });
  return { scenario: n, title: TITLES[n], runs, modes };
}

// ---------- report ----------

const list = (paths) => (paths.length ? paths.join(', ') : 'none');

function aidbLine(a) {
  const count = a.count ? ` [${a.count.aidb} events = ${a.count.fileEvents} in files + ${a.count.commits} commits; `
    + `${a.count.duplicateLines} duplicate line(s)]` : '';
  return `aidb after ${a.after}: ${a.ok ? 'ok' : `FAIL: ${a.problems.join('; ')}`}${count}`;
}

function report(result) {
  const lines = [`Multi-developer gps + AIDB merge check (${result.aidbVersion}, node ${process.version})`, `Dir: ${result.dir}`];
  for (const s of result.scenarios) {
    lines.push('', `Scenario ${s.scenario}: ${s.title}`);
    if (s.cases) {
      for (const c of s.cases) {
        lines.push(`  ${c.case}:`, `    README: ${c.readme}`, `    git: ${c.seen.length ? c.seen.join(' | ') : 'merged without a conflict'}`,
          `    matches the README: ${c.matches ? 'yes' : 'NO'}`);
        for (const k of c.checks) lines.push(`    ${k.name}: ${k.ok ? 'ok' : 'FAIL'}${k.detail ? ` (${k.detail})` : ''}`);
        lines.push(`    ${aidbLine(c.aidb)}`);
      }
      continue;
    }
    for (const label of ['off', 'on']) {
      const run = s.runs[label];
      lines.push(`  Link ${label}: files more than one merged branch brought to main: ${list(run.touched.shared)}`);
      const left = Object.entries(run.leftover).filter(([, l]) => l.length);
      for (const [dev, l] of left) lines.push(`    left uncommitted after ${dev}'s finish: ${l.join('; ')}`);
    }
    for (const m of s.modes) {
      lines.push(`  ${MODES[m.mode]}:`);
      for (const label of ['off', 'on']) {
        const details = m.details[label].map((c) => `${c.path} (${c.status}, ${c.merge}, ${c.resolution})`);
        lines.push(`    link ${label}: ${list(details)}`);
      }
      lines.push(`    new with the link on: ${list(m.newConflicts)}`);
      for (const a of m.aidb) lines.push(`    ${aidbLine(a)}`);
    }
  }
  lines.push('', result.ok
    ? '✅ No new conflict with the link on, aidb read and counted every merge, and no scenario 4 finding.'
    : `❌ ${result.newConflicts} new conflict(s), ${result.aidbFailures} aidb read/count failure(s), `
      + `${result.findings} scenario 4 finding(s).`);
  return lines.join('\n');
}

function defaultDir() {
  const pointer = path.join(REPO, '.work', 'sessions', '.current-session');
  const session = fs.existsSync(pointer) ? fs.readFileSync(pointer, 'utf-8').trim() : '';
  return path.join(REPO, '.scratch', 'tests', session || 'multi-dev-aidb');
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  const aidbVersion = requireAidb();
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..*/, '');
  const root = path.join(opts.dir || defaultDir(), `multi-dev-aidb-${stamp}`);
  fs.mkdirSync(root, { recursive: true });
  // git reads this instead of the user's global and system config (no
  // signing, hooks or aliases of theirs); identities are set per clone.
  process.env.GIT_CONFIG_GLOBAL = path.join(root, 'gitconfig');
  process.env.GIT_CONFIG_NOSYSTEM = '1';
  process.env.GIT_TERMINAL_PROMPT = '0';
  process.env.GIT_EDITOR = 'true';
  // A fallback, should an aidb call ever miss its own.
  process.env.AIDB_PATH = path.join(root, 'default-aidb.db');
  fs.writeFileSync(process.env.GIT_CONFIG_GLOBAL, '[init]\n\tdefaultBranch = main\n[core]\n\tautocrlf = false\n');

  const scenarios = opts.scenarios.map((n) => runScenario(n, root));
  const newConflicts = scenarios.reduce((n, s) => n + s.modes.reduce((k, m) => k + m.newConflicts.length, 0), 0);
  const aidbFailures = scenarios.reduce((n, s) => n + s.modes.reduce((k, m) => k + m.aidb.filter((a) => !a.ok).length, 0), 0);
  const findings = scenarios.reduce((n, s) => n + (s.cases || []).filter((c) => !c.ok).length, 0);
  const result = {
    aidbVersion, node: process.version, dir: root, scenarios, newConflicts, aidbFailures, findings,
    ok: newConflicts === 0 && aidbFailures === 0 && findings === 0,
  };
  fs.writeFileSync(path.join(root, 'result.json'), `${JSON.stringify(result, null, 2)}\n`);
  console.log(opts.json ? JSON.stringify(result, null, 2) : report(result));
  process.exit(result.ok ? 0 : 1);
}

try {
  main();
} catch (err) {
  console.error(`❌ The check stopped: ${err.message}`);
  process.exit(2);
}
