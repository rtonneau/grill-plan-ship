// tests/skill.test.js
//
// The skill's structure: SKILL.md stays a short router, every command it
// lists has a references file, every script a reference names exists, and
// every script has its own test file.

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { SKILL_DIR, SCRIPTS } = require('./helpers');
const { check, DEFAULT_MAX } = require('./check-skill-size');

const skill = fs.readFileSync(path.join(SKILL_DIR, 'SKILL.md'), 'utf-8');
const refsDir = path.join(SKILL_DIR, 'references');
const refs = Object.fromEntries(fs.readdirSync(refsDir).map((f) => [f.replace(/\.md$/, ''), fs.readFileSync(path.join(refsDir, f), 'utf-8')]));
const scripts = fs.readdirSync(SCRIPTS).filter((f) => f.endsWith('.js'));

// Size: hard limit 200 lines (CI), target under 100.
for (const result of check()) assert.ok(result.lines <= DEFAULT_MAX, `${result.file} has ${result.lines} lines`);
assert.ok(skill.split('\n').length < 100, 'SKILL.md should stay under 100 lines');
for (const [name, text] of Object.entries(refs)) assert.ok(text.split('\n').length <= 40, `references/${name}.md must stay short`);

// The size check itself fails on an oversized SKILL.md.
const failing = spawnSync(process.execPath, [path.join(__dirname, 'check-skill-size.js'), '--max', '5'], { encoding: 'utf-8' });
assert.strictEqual(failing.status, 1);
assert.match(failing.stdout, /❌ skills\/gps\/SKILL\.md: \d+ lines \(max 5\)/);
assert.strictEqual(spawnSync(process.execPath, [path.join(__dirname, 'check-skill-size.js'), '--max'], { encoding: 'utf-8' }).status, 2);

// Router: the command table and the references files match one to one.
const listed = [...skill.matchAll(/^\| `\/gps (\w+)/gm)].map((m) => m[1]).sort();
assert.deepStrictEqual(Object.keys(refs).sort(), listed);
for (const command of listed) assert.ok(skill.includes(`\`references/${command}.md\``), `SKILL.md must route /gps ${command}`);
assert.match(skill, /in Claude Code `node \$\{CLAUDE_SKILL_DIR\}\/scripts\/<name>\.js`, in Codex the absolute path/);
assert.match(skill, /Remove `\/gps` or `\$gps` and the subcommand/);
assert.match(skill, /`\$gps config --rescan` runs `config\.js --rescan`/);
assert.match(refs.ship, /--host <claude\|codex>/);
assert.match(refs.ship, /only when the queue printed `Headless ship:`/);
assert.match(refs.ship, /Never fall back to another auth mode/);
// The review policy lines the scripts print are what the references key on (decision 0021).
assert.match(refs.ship, /`Ticket review:`/);
for (const value of ['risk', 'strict', 'off']) assert.match(refs.ship, new RegExp(`\`${value}\`:`), `ship.md names Ticket review ${value}`);
for (const category of ['security', 'migrations', 'public APIs', 'no automated Verification Step']) assert.ok(refs.ship.includes(category), `ship.md names the risk category ${category}`);
assert.match(refs.plan, /`Plan check:`/);
for (const value of ['auto', 'always', 'off']) assert.match(refs.plan, new RegExp(`\`${value}\``), `plan.md names Plan check ${value}`);
for (const name of ['finish', 'auto']) {
  assert.match(refs[name], /`Branch review:`/, `${name}.md names Branch review:`);
  for (const value of ['typed', 'risk', 'always']) assert.match(refs[name], new RegExp(`\`${value}\``), `${name}.md names Branch review ${value}`);
}
assert.match(refs.finish, /`review\.branch` from `config\.js`/);
assert.match(refs.start, /`\*\*Size:\*\*`/);
assert.match(refs.write, /`\*\*Size:\*\*`/);
assert.match(refs.config, /`review\.ticket`.*`review\.plan`.*`review\.branch`/);
// The scripts are pre-approved under the same path the router gives them.
// Pre-approved: exactly one rule per script (the directory's review asks for the
// exact commands, not a wildcard over scripts/), each matching it with or without arguments.
const approved = [...skill.split(/^---$/m)[1].matchAll(/^  - Bash\(node \$\{CLAUDE_SKILL_DIR\}\/scripts\/([a-z-]+\.js) \*\)$/gm)].map((m) => m[1]);
assert.deepStrictEqual(approved, [...scripts].sort(), 'allowed-tools lists every script once, in order, and nothing else');
assert.doesNotMatch(skill, /scripts\/\*\)/, 'no wildcard over scripts/');
// The one non-script rule: the grill's AIDB lookup.
const others = skill.split(/^---$/m)[1].split(/\r?\n/).filter((l) => /^  - /.test(l) && !l.includes('${CLAUDE_SKILL_DIR}/scripts/'));
assert.deepStrictEqual(others, ['  - Bash(aidb recall *)']);
assert.match(skill, /write-prepare\.js \*\)\r?\n  - Bash\(aidb recall \*\)/, 'after the script entries');
assert.match(refs.start, /`AIDB:` line.*before asking/);
// With the link on the memory is asked first, in every phase: the router's rule, and the plan reference.
assert.match(skill, /\*\*`AIDB:` lines\*\*.*`aidb recall`.*before reading session files or git history, and before asking the user/);
assert.match(refs.plan, /`plan\.js`\. An `AIDB:` line: run what it names before drafting/);
assert.match(skill, /^argument-hint: "<[a-z|]+> \[args\]"$/m);
// The description names every command, so an explicit request triggers it, and
// keeps ordinary coding requests out. Trigger control stays in the description:
// allow_implicit_invocation: false also made explicit $gps unreliable in codex exec.
const description = skill.match(/^description: "(.*)"$/m)[1];
for (const command of listed) assert.ok(new RegExp(`\\b${command}\\b`).test(description), `description must mention ${command}`);
assert.match(description, /gps or \$gps/);
assert.match(description, /ordinary coding requests/);
assert.ok(!fs.existsSync(path.join(SKILL_DIR, 'agents')), 'no Codex policy file (docs/COMPATIBILITY.md)');
// No procedures in the router: no numbered steps.
assert.doesNotMatch(skill, /^\d+\. /m, 'SKILL.md holds no step-by-step procedures');

// Every script a reference or SKILL.md names exists; every script is used by a reference.
const named = new Set();
for (const text of [skill, ...Object.values(refs)]) {
  for (const [, name] of text.matchAll(/`([a-z-]+\.js)\b/g)) named.add(name);
}
for (const name of named) {
  if (name !== '<name>.js') assert.ok(scripts.includes(name), `a reference names ${name}, which does not exist`);
}
for (const name of scripts) assert.ok(named.has(name), `no reference uses ${name}`);

// Each command's references file runs its own scripts.
const expected = {
  scout: ['scout-merge.js'], start: ['start.js', 'domain-doc.js'], status: ['status.js', 'set-current.js'], clean: ['clean.js'],
  config: ['config.js'], spec: ['spec.js'], write: ['write-prepare.js', 'write-apply.js'], plan: ['write-prepare.js', 'plan.js', 'jev-hints.js'],
  ship: ['write-prepare.js', 'ticket-queue.js', 'ticket-start.js', 'dispatch-prompt.js', 'headless-run.js', 'ticket-complete.js', 'ticket-block.js'],
  finish: ['changelog-prepare.js', 'changelog-apply.js', 'finish.js', 'set-current.js'], auto: ['auto-route.js'], handoff: ['handoff.js'],
  help: ['help.js', 'status.js'], init: ['init.js'], release: ['release.js'],
};
assert.deepStrictEqual(Object.keys(expected).sort(), listed);
for (const [command, names] of Object.entries(expected)) {
  for (const name of names) assert.ok(refs[command].includes(name), `${command}.md must run ${name}`);
}

// Behaviors the references must keep.
assert.match(refs.write, /fix those items in the payload and run it again/);
assert.match(refs.plan, /`references\/write\.md` steps 2–3/);
assert.match(refs.ship, /`references\/write\.md` steps 2–3/);
assert.match(refs.ship, /under `\/gps auto`: back to `references\/auto\.md`/i);
assert.match(refs.ship, /one writer live at a time/);
assert.match(refs.ship, /## Recovery/);
assert.match(refs.auto, /except its `Next:` line/);
assert.match(refs.auto, /`⚠️` lines included/);
assert.match(refs.finish, /--close-issue` \(yes\) or `--keep-issue` \(no\)/);
// Adaptive workflow: the size decides the process, and a small change skips the grill.
assert.match(refs.start, /\*\*Small:\*\*/);
assert.match(refs.start, /\*\*Standard:\*\*/);
assert.match(refs.start, /\*\*High-risk:\*\*/);
assert.match(refs.start, /## Small work/);
// Draft first, then ask (decision 0029): the wording of the gate is the scripts', the steps live once in write.md.
assert.match(refs.write, /`write-apply\.js --check` writes nothing[\s\S]*`write-apply\.js --draft <fingerprint>`/);
assert.match(refs.write, /`Question:` word for word, alone in one question-tool call, with exactly the two printed `Answers:`/);
assert.match(refs.write, /the whole draft as its preview when the question tool has one[^\n]*copied word for word/);
assert.match(refs.write, /\*\*Any other answer\*\* is a request for changes, free text included/);
assert.match(refs.write, /stop before `\/gps ship`/);
assert.match(refs.write, /approves nothing that is drafted after it was typed/);
assert.match(refs.write, /After a plan, stop with `Next: \/gps ship`\. Only a typed `\/gps auto` goes on/);
assert.match(refs.write, /a message that clearly approves the draft counts\. Save with the fingerprint it names/);
assert.match(refs.write, /`\/gps plan`, `\/gps write`, `\/gps auto` for a design; `\/gps write`, `\/gps ship`, `\/gps auto` for a plan/);
assert.match(refs.write, /`--draft` refuses a draft that changed: show the current one and ask again/);
assert.match(refs.auto, /approves a draft that already waits, and nothing drafted after it[\s\S]*pause for the \*Approval\*[^\n]*, then go on/);
assert.match(refs.write, /nothing is pending, relay it: this command is done, and a `\/gps auto` run goes on/);
assert.match(refs.start, /the draft is on disk before you ask/);
assert.match(refs.start, /a draft that waits there goes to `references\/write\.md` step 3/);
assert.match(refs.plan, /\*\*Draft:\*\* write the drafted plan to the payload path[\s\S]*\*\*Plan check\*\*/, 'the draft does not depend on the plan check');
for (const name of ['start', 'plan', 'auto']) assert.match(refs[name], /\*Approval\*/, `${name}.md points at the one approval`);
// The labels and the question are written only in the scripts: a reference that spells the question out could drift.
for (const [name, text] of Object.entries(refs)) assert.doesNotMatch(text, /Approve the (design|plan) of/, `${name}.md must not spell out the question`);
const { APPROVE, REQUEST_CHANGES } = require('../skills/gps/scripts/lib/draft');
for (const label of [APPROVE, REQUEST_CHANGES]) assert.ok(refs.write.includes(`\`${label}\``), `write.md handles the answer ${label}`);
// Native-first: no external skill is required, and retired gates stay gone.
for (const text of [skill, ...Object.values(refs)]) {
  assert.doesNotMatch(text, /writing-plans|unslop|brainstorming|dispatch-preflight|ticket-check|parent-effort|subagent\+inline/);
}
assert.match(skill, /Host question rule/);
for (const text of Object.values(refs)) assert.doesNotMatch(text, /AskUserQuestion/);
assert.match(refs.clean, /--dry-run/);
assert.match(refs.help, /Never run a command that changes state/);
for (const name of ['SKILL.md', ...Object.keys(refs)]) {
  const text = name === 'SKILL.md' ? skill : refs[name];
  assert.doesNotMatch(text, /\/gps (ticket|issue|resume)\b/, `${name} names a removed command`);
}

// One test file per script.
for (const name of scripts) {
  assert.ok(fs.existsSync(path.join(__dirname, name.replace(/\.js$/, '.test.js'))), `tests/${name.replace(/\.js$/, '.test.js')} is missing`);
}
const libs = fs.readdirSync(path.join(SCRIPTS, 'lib')).filter((f) => f.endsWith('.js'));
for (const name of libs) {
  assert.ok(fs.existsSync(path.join(__dirname, 'lib', name.replace(/\.js$/, '.test.js'))), `tests/lib/${name.replace(/\.js$/, '.test.js')} is missing`);
}

// Assets are markdown templates and the spec report's HTML template, and every one is used by a script.
const scriptSources = [...scripts.map((f) => path.join(SCRIPTS, f)), ...libs.map((f) => path.join(SCRIPTS, 'lib', f))]
  .map((f) => fs.readFileSync(f, 'utf-8')).join('\n');
// dispatch-prompt.js loads role-<role>.md for every role in ROLES.
const roleBriefs = Object.keys(require('../skills/gps/scripts/lib/host-dispatch').ROLES).map((r) => `role-${r}.md`);
for (const asset of fs.readdirSync(path.join(SKILL_DIR, 'assets'))) {
  assert.ok(asset.endsWith('.md') || asset === 'spec-report.html', `assets/${asset} is not a template`);
  assert.ok(scriptSources.includes(`'${asset}'`) || roleBriefs.includes(asset), `assets/${asset} is never loaded`);
}
for (const brief of roleBriefs) assert.ok(fs.existsSync(path.join(SKILL_DIR, 'assets', brief)), `assets/${brief} exists for its role`);

// The plugin manifests and package.json carry the same version.
const repo = path.join(__dirname, '..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(repo, rel), 'utf-8'));
const version = readJson('package.json').version;
assert.strictEqual(readJson('.claude-plugin/plugin.json').version, version);
assert.ok(readJson('.claude-plugin/marketplace.json').plugins.every((p) => p.version === version));
const codexManifest = readJson('plugin.json');
assert.strictEqual(codexManifest.version, version);
const releaseFiles = readJson('.work/gps-config.json').release.versionFiles;
assert.ok(releaseFiles.includes('plugin.json'), 'GPS releases update the portable manifest');
assert.ok(fs.existsSync(path.join(repo, 'skills', 'gps', 'SKILL.md')));
assert.ok(fs.existsSync(path.join(repo, 'skills', 'gps', 'references', 'config.md')));
assert.match(codexManifest.$schema, /^https:\/\/agent-plugins\.org\/schemas\//);
assert.match(skill, /`\$gps/);
assert.match(skill, /Translate `\/gps` shown in shared references or script output to `\$gps`/);
for (const file of fs.readdirSync(refsDir)) {
  const body = fs.readFileSync(path.join(refsDir, file), 'utf-8');
  for (const match of body.matchAll(/`([a-z-]+\.js)`/g)) {
    assert.ok(fs.existsSync(path.join(SCRIPTS, match[1])), `${file} references packaged script ${match[1]}`);
  }
}

// Ready for the Claude plugin directory (claude.com/docs/plugins/pre-submission-checklist):
// `claude plugin validate --strict` warns on a CLAUDE.md at the plugin root, the
// listing needs a README of 40+ words and a license, and the listing fields point
// at a bundled icon and https pages.
assert.ok(!fs.existsSync(path.join(repo, 'CLAUDE.md')), 'developer notes live in .claude/CLAUDE.md, not at the plugin root');
const manifest = readJson('.claude-plugin/plugin.json');
for (const field of ['displayName', 'description', 'author', 'homepage', 'repository', 'license']) assert.ok(manifest[field], `plugin.json sets ${field}`);
assert.ok(fs.existsSync(path.join(repo, manifest.icon)), `plugin.json icon ${manifest.icon} exists`);
for (const field of ['documentationUrl', 'supportUrl', 'privacyPolicyUrl']) assert.match(manifest[field], /^https:\/\//, `plugin.json ${field} is an https URL`);
for (const file of ['README.md', 'LICENSE', 'PRIVACY.md', 'CHANGELOG.md']) assert.ok(fs.existsSync(path.join(repo, file)), `${file} exists`);
const readmeWords = fs.readFileSync(path.join(repo, 'README.md'), 'utf-8').replace(/```[\s\S]*?```/g, '').split(/\s+/).filter(Boolean).length;
// No SVG in the plugin: the directory holds every SVG for review (an SVG can carry
// script); the sources live on the design-sources branch.
assert.deepStrictEqual(spawnSync('git', ['ls-files', '*.svg'], { cwd: repo, encoding: 'utf-8' }).stdout.trim(), '', 'no SVG files in the plugin');
// One Claude agent definition per role, adding only tool limits (decision 0019):
// model and effort stay per call (0014), the role text stays in the brief.
const { ROLES } = require('../skills/gps/scripts/lib/host-dispatch');
const agentFiles = fs.readdirSync(path.join(repo, 'agents')).sort();
assert.deepStrictEqual(agentFiles, Object.values(ROLES).map((r) => `${r.agent}.md`).sort(), 'agents/ holds one file per role in ROLES');
for (const [role, { agent, readOnly }] of Object.entries(ROLES)) {
  const text = fs.readFileSync(path.join(repo, 'agents', `${agent}.md`), 'utf-8');
  const front = (text.match(/^---\r?\n([\s\S]*?)\r?\n---/) || [])[1];
  assert.ok(front, `agents/${agent}.md has frontmatter`);
  assert.match(front, new RegExp(`^name: ${agent}$`, 'm'), `agents/${agent}.md is named ${agent}`);
  assert.match(front, /^description: .*Only for .*dispatch-prompt\.js/m, `agents/${agent}.md is limited to gps briefs`);
  assert.doesNotMatch(front, /^(model|effort):/m, `agents/${agent}.md leaves model and effort to the call`);
  const disallowed = ((front.match(/^disallowedTools: (.*)$/m) || [])[1] || '').split(/,\s*/);
  assert.ok(disallowed.includes('Agent'), `${role} cannot delegate further`);
  for (const tool of ['Edit', 'Write', 'NotebookEdit']) assert.strictEqual(disallowed.includes(tool), readOnly, `${role} ${readOnly ? 'cannot' : 'can'} use ${tool}`);
  assert.match(text.slice(text.indexOf('---', 3) + 3), /brief in your prompt/, `agents/${agent}.md points at the brief`);
}
// The shared .work/ contract names every path gps owns (docs/WORK-DIR.md).
const { GPS_WORK_PATHS, AIDB_EVENTS_PATH } = require('../skills/gps/scripts/lib/git');
const workDirDoc = fs.readFileSync(path.join(repo, 'docs', 'WORK-DIR.md'), 'utf-8');
for (const p of [...GPS_WORK_PATHS, AIDB_EVENTS_PATH]) assert.ok(workDirDoc.includes(`\`${p}`), `docs/WORK-DIR.md names ${p}`);
assert.ok(readmeWords >= 40, 'README has at least 40 words outside code blocks');
assert.match(fs.readFileSync(path.join(repo, 'CHANGELOG.md'), 'utf-8'), new RegExp(`^## ${version.replace(/\./g, '\\.')}( \\(\\d{4}-\\d{2}-\\d{2}\\))?$`, 'm'), 'CHANGELOG has an entry for the current version');

console.log('skill.test.js: all assertions passed');
