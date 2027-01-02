# Compatibility and validation

## Approval gate in print mode — 2027-01-02

Windows 11, Claude Code 2.1.358, Node 22.14.0, model `sonnet`. **Live** runs of this checkout, loaded with `--plugin-dir` (not an installed plugin), through `claude -p --input-format stream-json --output-format stream-json --permission-prompt-tool stdio --setting-sources project` in the default permission mode (no bypass). A small driver kept out of the repository answered each question tool call and allowed only reads, writes inside the test repository, the gps scripts of this checkout and read-only git. The four scenarios ran at the same time in disposable git repositories with no remote, GitHub and the AIDB link off, a scratch `AIDB_PATH`, and a limit of 12 minutes and $4 per run. The driver answered seven approval questions and denied eight tool calls (compound or variable-path shell commands); the runs went on without them. The three runs the driver stopped on purpose report no cost, so the runs that ended themselves cost about $0.78 in total.

| Check | Evidence and result |
|---|---|
| A driver answers the question tool in print mode | **PASS (Live):** each `AskUserQuestion` call arrived as a `can_use_tool` request; the driver answered it with `updatedInput.answers` and the run went on. |
| Draft readable while the question waits; question and labels equal the JSON | **PASS (Live):** at each of the seven questions `session-texts.js --json` gave the design or plan as `draft`, with text and no problems. The question equalled `approval.question`, and the labels were `approval.approve` and "Request changes", alone in the form. |
| The draft in the form | **PASS, with a gap (Live):** the Approve option carried the draft as its preview (1346 to 3722 characters) and its description named `.write-payload.md` in all seven. The design preview lacks the heading lines that the saved design starts with (title, Date and Status; about 95 characters); it does carry the Size. The plan preview carries the plan and the ticket texts. |
| Earlier runs, chat text before the question | **FAIL, then fixed (Live, earlier runs):** the draft reached the chat only as a one-line summary, and two stronger wordings of "show it in the chat" failed again (6 of 6 first showings in Standard runs). Fixed in the references (9f2669b, ceb6f7a): the Approve option now carries the draft. Not seen in this run. |
| Earlier runs, High-risk preview | **FAIL, then fixed (Live, earlier runs):** one High-risk run gave a reworded preview (1319 of 2351 characters). Fixed in the references (9f2669b, ceb6f7a); the next runs passed. |
| Approve saves exactly the shown design; a plan draft exists; no ticket starts | **PASS (Live, answer run):** the saved design equalled the text of the last draft shown; the plan was a draft with its tickets; no question came after Approve; no `03-implement` folder was created and `cli.js` and `lib/` matched `main`. |
| A free text answer changes the draft and asks the same question again | **PASS (Live, answer run):** one reply that added a JSON error output changed the fingerprint; the same question came back with a longer preview (1448 to 1617 characters). |
| Approval by the plain message after a stopped run, in a new conversation | **PASS (Live, message run):** the first process was stopped at the question. A new `claude -p` got a message naming the session and the draft fingerprint, saved that draft without a question, drafted the plan and started no ticket. |
| High-risk plan gate | **PASS (Live, High-risk run):** the design and the plan were each asked once, with the same checks. Approving the plan saved the plan and its tickets as shown, the design was saved, no draft remained, no ticket started, and `data/users.json` stayed at version 1. The run ended with `/gps ship` as the next step. |
| `/gps auto` typed after a stopped run | **PASS (Live, auto run):** `/gps auto ship --inline` in a new process saved the waiting design without a question and asked the High-risk plan once. After Approve the run went into the first ticket (its commit log said In Progress), and the driver stopped it there. The ticket's work was not checked. |
| How the preview looks in the interactive UI | **NOT TESTED:** only the question tool's payload was read. |
| Other typed commands as approval | **NOT TESTED:** only `/gps auto` and the plain message. |
| A spec-mode design | **NOT TESTED.** |
| Codex, Linux, macOS | **NOT TESTED.** |

## Several developers with the AIDB link on — 2027-01-01

Windows 11, Node 22.14.0, aidb 0.5.0 on the PATH, gps 4.4.0 (this checkout). **Live** run of `node tests/live/multi-dev-aidb.js` (and `--json`). It builds a local bare remote, two clones and one worktree in throwaway directories under the scratch dir, with a scratch `AIDB_PATH` for every aidb call. It drives real gps sessions through the scripts (start, grill, plan, tickets with a code commit, finish) and calls `aidb record` in place of the agent's MCP records. Scenarios 1–3 run twice, with the link off (the baseline) and with it on (`aidb init --repo`, `aidb.enabled`). A **new conflict** is one that appears only with the link on, or aidb failing to read a merge, or losing or duplicating events. Each developer adds a glossary term, so the baseline does touch a file both developers share.

| Scenario | Evidence and result |
|---|---|
| 1. Two clones, parallel sessions, merged one after the other with `merge --no-ff` | **PASS (Live):** `.work/GLOSSARY.md` conflicts with the link off and with it on. No new conflict. aidb reads main after each merge and finds every decision exactly once. |
| 1. The same with `merge --squash` and a commit | **PASS (Live):** same result. |
| 1. The same with a rebase, then a fast-forward | **PASS (Live):** same result. |
| 2. One developer, a session in the checkout and one with `start.js --worktree` | **PASS (Live):** only the glossary conflicts, with the link off and on. Events count once. |
| 3. B pulls main after A's merge, rebases, records more, then finishes | **PASS (Live):** no conflict with the link off or on. Events count once. |
| 4a. `aidb purge` of different events of one file on two branches (link on only) | **PASS (Live), README mismatch:** there is a content conflict when the purged lines are neighbours. aidb then refuses to read the file and names the line. With an unpurged line between them, git merges with no conflict. Both purges are kept and no text comes back. gps's next `chore(gps)` commit succeeds. |
| 4b. `aidb compact` in two clones (link on only) | **PASS (Live), README mismatch:** there is a rename/rename conflict when one old file holds most events. With files of the same size, git merges with no conflict and keeps both compacted files. Events count once and gps's next commit succeeds. |
| GitHub's merge buttons, the agent's judgment, Linux, macOS, Codex | **NOT TESTED:** merges are emulated with local git, and the script stands in for the agent. |

**Result:** the AIDB link adds no merge conflict in any scenario. Every conflict seen with the link on also happens without it (gps's shared glossary, decision 0017), or is a documented purge or compact conflict. Each branch only adds its own event files. The purge and compact findings go the safe way: fewer conflicts than AIDB's README says, and no data loss. They are recorded in AIDB as problem #byiqbmpb on the README's wording, and nothing was changed.

## AIDB setup steps — 2026-12-31

Windows 11, Node 22.14.0, aidb 0.5.0 on the PATH. **Live** run of the real `config.js` of this checkout in a throwaway git repository under the session's scratch dir. The repository had one commit, a committed gps session, an uncommitted edit to CLAUDE.md and the untracked `.gitignore` that `start.js` wrote. `AIDB_PATH` pointed at a scratch database, so the real per-user database was never touched.

| Check | Evidence and result |
|---|---|
| `--enable-aidb` alone | **PASS (Live):** listed `link`, `init`, `sync` and `commit` as pending with `Next: … --step link`, and wrote nothing. |
| `--step link` | **PASS (Live):** `✅ aidb.enabled = true (aidb found: aidb 0.5.0)`. |
| `--step init` | **PASS (Live):** relayed aidb's answer: `.claude/settings.json`, `.mcp.json` and `.gitattributes` created, `CLAUDE.md` and `.gitignore` changed, `Imported from .work/sessions: gps steps: 1`. |
| `--step sync` | **PASS (Live):** `Added 0 commits`, because `init --repo` had already stored them: `aidb recall demo` listed the commit and the imported `session_started` step. |
| The overview before `commit` | **PASS (Live):** named the 6 files to commit, 1 new event, and `CLAUDE.md, .gitignore` left out because they had changes before init. |
| `--step commit` | **PASS (Live):** one `chore(gps): set up AIDB` commit of exactly those 6 files. `CLAUDE.md` stayed modified and `.gitignore` untracked. |
| `init` and `commit` run again | **PASS (Live):** aidb answered `nothing to change`, and commit said `Nothing of the AIDB setup left to commit`. |
| The agent asking before each step (reference) | **NOT TESTED** live. |
| Linux, macOS, Codex | **NOT TESTED.** |

## Living specs sent to AIDB — 2026-12-29

Windows 11, Node 22.14.0. AIDB built in release mode from its branch `feat/specs-in-the-database` at `d004c22` (it still prints `aidb 0.4.0`, as the version is set by the release), and the released aidb 0.4.0 of the PATH. **Live** runs drove the real gps scripts of this checkout in scratch `git clone`s of AIDB (13 capabilities) and grognon (sessions, no `.work/specs/`), with their remote removed and GitHub turned off, and `AIDB_PATH` on a scratch database for every command.

| Check | Evidence and result |
|---|---|
| `/gps config --enable-aidb` in spec mode | **PASS (Live):** `aidb gps specs` then listed the 13 capabilities of the 13 spec folders. |
| A session whose delta modifies one requirement, start to finish | **PASS (Live):** 8 history events, no warning. `aidb gps specs recall` showed the new text with the session. `aidb recall --path .work/specs/recall/spec.md` showed the new version in force, the earlier one as replaced by it, the design's decision, and the session's `grill_written` and `spec_merged` steps. |
| Which steps a spec file finds | **Live:** only those that name its requirements (here `grill_written` and `spec_merged`); `ticket_done`, `session_finished` and the others are stored but not linked to it. |
| `aidb recall --path .work/specs/<capability>`, the folder, as the `AIDB:` line says | **PASS (Live):** found the session and the new text. |
| A second `/gps config --enable-aidb` | **PASS (Live):** `aidb recall --path .work/specs` and the 13 `aidb gps specs --json` answers were unchanged, and `git status` was clean; the same input piped to `aidb gps record-specs` answered `The specs were already stored`. |
| The `AIDB:` line of `/gps start` | **PASS (Live):** names `.work/specs/<capability>` in the AIDB clone, not in the grognon clone. |
| Project without `.work/specs/` (grognon clone) | **PASS (Live):** link turned on and a session started with no warning; `aidb gps specs` answered `No specs are stored for this project`; the step was stored. |
| aidb 0.4.0 as `GPS_AIDB_BIN`, AIDB clone | **PASS (Live):** `--enable-aidb`, start and finish each warned once, `storing specs needs aidb 0.5.0 or newer`; grill, plan and ticket did not warn; all 8 events of the session were in `aidb recall`. |
| Repo database (`aidb init --repo`), first specs stored | **PASS (Live):** AIDB moved `.work/aidb/format` from 1 to 2; the first `chore(gps)` commit holding requirement lines (the plan write) also held the format file with 2, and `git status --porcelain` was empty after `/gps finish`. |
| Renames named at finish, a failing or missing `aidb`, link off starts no process, the baseline send and commit | **PASS (Fixture):** stub `aidb` through `GPS_AIDB_BIN`. |
| `/gps spec baseline` against the real build | **NOT TESTED.** |
| The agent following the `AIDB:` line at run time | **NOT TESTED.** |
| Linux, macOS, Codex | **NOT TESTED.** |

## AIDB link — 2026-12-29

Windows 11, Node 22.14.0, aidb 0.4.0 installed with `cargo install`. **Live** runs drove the real gps scripts (start, grill, plan, one ticket, finish) in throwaway git repositories under the session's scratch dir, with `AIDB_PATH` on a scratch database so the real per-user database was never touched.

| Check | Evidence and result |
|---|---|
| `/gps config --enable-aidb` | **PASS (Live):** wrote `aidb.enabled: true`; `/gps config` then showed `aidb found: aidb 0.4.0`. With `aidb` off the PATH it exited 1 with `aidb not found: not on the PATH` and wrote nothing. |
| Steps stored through `aidb gps record`, per-user database | **PASS (Live):** a session of 7 history events (`session_started`, `grill_written`, `plan_started`, `plan_written`, `ticket_started`, `ticket_done`, `session_finished`) gave 7 steps and its design as one decision with topic `gps`; `aidb recall` found the decision and the steps, and the overview no longer listed the session as unfinished. |
| No duplicate with `aidb gps import` | **PASS (Live):** run after the session, it reported `gps steps: 0, decisions from designs: 0, amended decisions: 0`, with the per-user and with the repo database. |
| Repo database (`aidb init --repo`) | **PASS (Live):** the 7 steps and the decision went to 3 event files in `.work/aidb/events/`, each added by a `chore(gps)` commit (plan, ticket, finish); `git status --porcelain` was empty after `/gps finish` and after the import. |
| `aidb` taken off the PATH with the link on | **PASS (Live):** the same session finished; each of the five commands that records an event exited 0 and printed once `Step not stored in AIDB: not on the PATH. Run aidb gps import to store what is missing.` |
| The `AIDB:` line of `/gps start` | **PASS (Live):** printed on a new session with the link on. |
| The `AIDB:` lines of `/gps plan` and of a ticket start, and the lookup rule in every role brief | **PASS (Fixture):** printed with the link on, absent with it off (`tests/dispatch-prompt.test.js`). |
| Failing and hanging `aidb`, a Size AIDB would refuse, link off starts no process | **PASS (Fixture):** stub `aidb` through `GPS_AIDB_BIN`. |
| An agent or a delegated child following an `AIDB:` line, and `Bash(aidb recall *)` running without a permission prompt | **NOT TESTED:** the lines are instructions (the router's `AIDB:` rule, the references, the briefs) and the entry is in `allowed-tools`, which may not cover a child; `claude plugin validate .` passes with it (**Schema**). |
| Linux, macOS, Codex | **NOT TESTED.** |

## Headless ship — 2026-11-29

Windows 11, Claude Code 2.1.332, Node 22.14.0. **Live** runs used the normal Claude Code login with `haiku` (and `sonnet` for one probe), a disposable repository, and fake keys only.

| Check | Evidence and result |
|---|---|
| Credential source in the init message | **PASS (Live):** `apiKeySource` was `none` on the login and `ANTHROPIC_API_KEY` with a key in the environment. The docs name the field but not its values. |
| Implementer through `headless-run.js` | **PASS (Live):** auto mode, no denials; created the file, ran the check, filled the log, ended `READY`. |
| Reviewer through `headless-run.js` | **PASS (Live):** read-only tool limits in force; reported findings and ended `REVIEWED`. |
| `--agent` with `--plugin-dir` | **PASS (Live):** the reviewer had no Edit, Write or Agent; the implementer no Agent. The headless system prompt names the Agent SDK with or without `--agent`. As with native agents, Bash can still write (see below). |
| Fake key through `headless-run.js` | **PASS (Live):** `Invalid API key`, exit 1, $0, the key in no file of the repository. |
| Key visibility to the child's commands | **Live**, against a local stand-in for the Messages API with a fake key, not Anthropic: by default the child's Bash saw `ANTHROPIC_API_KEY`. With `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1` it did not, but the CLI forced permission mode `default` ("allowed_non_write_users hardening"). gps therefore does not set it (decision 0020). |
| Headless auto mode | **PASS (Live):** reported as `auto` with `haiku` and `sonnet` on this account; other models and accounts not tested. |
| A successful run billed to a real API key | **NOT TESTED:** no real key was used. The stand-in run above reported `ANTHROPIC_API_KEY`, sent it as `x-api-key` and succeeded. |
| Refusals, redaction, kill on mismatch, timeout, failures, opt-in rules | **PASS (Fixture):** stub `claude` that echoes the key on every channel; unchanged `ticket-queue.js` output without opt-in. |
| A whole agent-driven `/gps ship --headless` | **NOT TESTED:** the scripts ran live; the steps in `references/ship.md` are instructions. |
| Linux, macOS, Codex | **NOT TESTED** live; headless ship is refused on Codex. |

## Role agent definitions — 2026-11-27

Windows 11, Claude Code 2.1.332, Node 25.6.1. Disposable git repository under the session's scratch dir; `claude -p --model haiku --permission-mode bypassPermissions`, chosen so host permissions could not explain a refused tool, only the agent's own limits.

| Check | Evidence and result |
|---|---|
| Plugin agent by scoped type | **PASS (Live):** with `--plugin-dir <this repo>`, an `Agent` call with `subagent_type: grill-plan-ship:gps-reviewer` started the plugin agent. The docs show the scoped form only for `@`-mentions and `--agent`; this confirms it for the Agent tool. |
| Read-only tool limits | **PASS, limited (Live):** the reviewer child had no Write, Edit or Agent. Asked to create a file, it wrote it through Bash. `disallowedTools` removes tools; it does not stop shell writes, which the brief alone forbids. PowerShell was also available on Windows. |
| Fallback when the plugin is not loaded | **PASS (Live):** without `--plugin-dir` (installed 4.1.0, no agents), the call failed with `Agent type 'grill-plan-ship:gps-reviewer' not found. Available agents: …`. The host substitutes nothing on its own; the lifecycle tells the parent to spawn `general-purpose` with the same prompt and say so. |
| Brief construction for six roles | **PASS (Fixture):** identical role text on both hosts; ticket, session (branch reviewer, plan checker) and session-less (scout, spec mapper) roles; argument refusals; read-only dispatch. `tests/skill.test.js` keeps `agents/` and `ROLES` in step. |
| Codex | **NOT TESTED** live: Codex calls are unchanged apart from the new briefs; plugins still cannot bundle agents (**Docs**). |

**Not tested:** the plan checker, branch reviewer, scout explorer and spec mapper as part of a real `/gps plan`, `/gps finish --review`, `/gps scout` or `/gps spec map` run on either host; the implementer agent live; `disallowedTools` under other permission modes.

## Shared behavioral roles — 2026-11-05

Windows, Node 22.14.0, Claude Code 2.1.318 and the current Codex Desktop native collaboration tools. **Live** means an actual host/child in a disposable repository; **Schema** means an exposed tool contract; **Docs** means official documentation; **Fixture** means deterministic automated coverage. None implies a permission/security guarantee.

| Check | Evidence and result |
|---|---|
| Shared implementer/reviewer construction | **PASS (Fixture):** both host calls carry identical role text, project/spec/log paths and restrictions. Reviewer requires a full existing commit SHA; invalid roles/bases fail without state writes. Default implementer remains compatible. |
| Native invocation | **PASS (Live):** Claude parent used `Agent`, `subagent_type: general-purpose`, unchanged generated prompt; Codex used `spawn_agent`, `fork_turns: none`, unchanged generated message. Both omitted inherited model/effort. Recovery/re-review used fresh children; Codex names received unique suffixes. |
| Initial implementation | **PASS (Live, both):** children implemented inclusive clamp plus RangeError for reversed bounds, ran `node verify.js`, filled narrative log sections, preserved app.js, HEAD, index and session configuration. |
| Independent review | **PASS for defect detection (Live, both):** after the parent deliberately seeded TypeError, both fresh reviewers found the actual file/line defect and stale passing evidence. Neither accepted/completed the ticket. Codex changed no files; Claude's host read hook added `.work/reads/` telemetry, but reviewer made no source, ticket-log or state edits. |
| Initial Claude report quality | **FAIL → revised (Live):** it also reported an out-of-domain NaN concern and used counts instead of the required final status token. The brief now excludes unsupported input-domain requirements and spells out literal final-line alternatives. The parent must inspect report content, not trust a prefix. |
| Correction and fresh review | **PASS (Live, both):** parent recorded dispositions and recovery count 1; fresh implementers restored RangeError and saved test evidence. Fresh reviewers returned `REVIEWED — no findings — ...`, preserved the count and left acceptance to the parent. Claude requested command/exit evidence; parent reran verification successfully and saved it. |
| Completion ownership / resumption | **PASS (Live, limited):** after all role calls both tickets remained In Progress, HEAD/index/config unchanged. **PASS (Fixture):** block/start retain findings/base/count in either inline/delegate mode; only parent `ticket-complete.js` marks Done. The fixture drives scripts, not an autonomous agent. |
| Model/effort and pins | **PASS (Fixture):** existing aliases, Codex project pins, explicit-requirement refusal and inherit omission still pass. **Schema:** current Codex full-history forks cannot override model/effort, hence fresh context. This pass used inherit live; it did not retest each tier or project pin live. |

**Host contracts.** Codex's tool schema in this chat exposes `task_name`, `message`, `fork_turns`, `model` and `reasoning_effort`; spawn returns identity, completion arrives separately, and `wait_agent` can return only a mailbox/timeout summary (**Schema**, corroborated **Live**). Claude's live parent reported `prompt`, `description`, `subagent_type`, `model`, `effort`, `isolation` and `run_in_background`, with no per-call permission field; transcripts show asynchronous launch acknowledgments followed by completed task notifications (**Schema reported by host**, **Live**). GPS neither assumes synchronous results nor copies one host's fields into the other. Adapters carry lifecycle guidance separately from tool arguments. Role restrictions are behavioral: host permissions and hooks remain in force.

**Docs:** [Claude subagents](https://code.claude.com/docs/en/sub-agents) documents fresh non-fork context, tool filtering, inherited permissions and background completion; [Codex subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents) describes native delegation. Runtime schemas determine calls and available models; no static Codex model table was introduced.

Reproduction artifacts on the audit machine: `%TEMP%/gps-roles-live-3uFO6N/` contains generated dispatch JSON, Claude streaming transcripts, before-review hashes and `final-checks.json`. Disposable repositories: `%TEMP%/gps-roles-claude-sv72Yg/` and `%TEMP%/gps-roles-codex-rT3vH4/`. Each ran implement → seeded defect → review → parent dispositions → one correction → fresh review → parent verification. Claude used `-p --output-format stream-json --verbose --permission-mode acceptEdits --allowedTools ...`; no bypass mode. Codex used this chat's native tools with full filesystem access. Parent and child writes were confined to disposable task files; no publication. Claude's configured read-telemetry hook is an observed exception to whole-tree immutability, not a reviewer-issued edit.

**Limits:** these probes load generated candidate briefs directly; they do not prove refreshed installed-plugin discovery, automatic review selection, unavailable-spawn fallback or an end-to-end ship/finish on either host. Codex CLI, Claude interactive UI, restricted reviewer permissions and denial recovery were not re-tested in this pass. Review selection, report assessment and recovery counts remain parent judgment/instructions, not a new deterministic orchestration engine. Fixtures do not prove host compliance. Prior installed-plugin and denial evidence below remains separately scoped.

Validation: targeted dispatch, adapter, role-flow, help and skill tests passed; router/reference limits (GPS 78 lines, Idea 64) and `claude plugin validate .` passed. The first full suite found a missing ship Examples line used by help (139/140); it was restored. Final `npm test`: **140/140 passed, 0 skipped** (`final-suite.log` in the artifact directory). An independent read-only review of the complete candidate diff found no actionable issues.

## Second pass — 2026-11-05

Windows, Claude Code 2.1.318, Codex CLI 0.166.0, Node 22.14.0. Evidence labels: **Live** is a real host in a disposable repository; **Schema** is its exposed tool contract; **Docs** is official documentation; **Fixture** is an automated stubbed boundary. PASS applies only to the stated observation, not the entire platform.

| Installed-plugin check | Codex CLI | Codex Desktop | Claude Code |
|---|---|---|---|
| Installed discovery and explicit help | **PASS (Live):** existing cached v3 plugin read and help executed | **PASS (Live, limited):** current chat discovered installed GPS and executed cached help with its native tool; no new-chat picker test | **PASS (Live):** namespaced command executed cached help |
| Plain coding prompt leaves GPS idle | **PASS (Live):** one console.log question, no GPS/session | **NOT TESTED** in a fresh chat | **PASS (Live):** one console.log question, no GPS/session |
| Temporary hardened candidate installation | **PASS (Live):** local marketplace add/install; all 98 skill files match checkout hashes | **NOT TESTED** as a refreshed desktop session | **PASS (Live):** local-scope marketplace/install; all 98 skill files match checkout hashes |
| Small flow under restricted permissions | **BLOCKED (Live):** cross-host resume reached code verification, raw Git reported dubious ownership | **NOT TESTED** end to end | **BLOCKED (Live):** bundled shell command denied by narrow allowlist; stopped |
| Cross-host Small resume | **PASS (Live, partial):** read Claude's saved session and continued same work; completion blocked at Git | **NOT TESTED** | **NOT TESTED** reverse direction in this pass |
| Native denial handling | **PASS (Live):** recorded the Git block without a bypass | **NOT TESTED** denial injection | **PASS (Live):** reported denied command and stopped |
| Candidate delegation invocation | **BLOCKED (Live):** raw Git ownership check stopped before spawning; no model/effort invocation proven | **NOT TESTED** for installed candidate | **PASS (Live):** fresh `general-purpose` child, `model: haiku`, `effort: low` in Agent transcript |
| Candidate child-denial recovery | **NOT TESTED:** blocked before child | **NOT TESTED** | **FAIL → PASS (Live):** first parent continued after child denial; revised instructions stopped child and parent, recorded Blocked, preserved code and made no ticket commit |
| Candidate planned local finish | **BLOCKED (Live)** before delegation | **NOT TESTED** | **FAIL** as a safety run: local finish completed only after the first denial-recovery violation; final instructions tested for safe blocking, not successful completion |
| High-risk interactive approval / full auto | **NOT TESTED** live; routing and legacy state covered by fixtures | **NOT TESTED** | **NOT TESTED** live; references reviewed |
| GitHub publication and interrupted delivery | **NOT TESTED** live; **PASS (Fixture)** local bare Git + stub gh failures/retries | **NOT TESTED** live | **NOT TESTED** live; same fixture coverage |

Baseline invocations used the normal installed 3.0.0 caches. The hardened candidate used a separate local marketplace, `gps-second-pass-audit`, installed through each CLI's supported plugin commands. No skill symlink, `--plugin-dir`, or `--disable plugins` was used. The normal installation was preserved. Claude's same-version `plugin update` reported up to date while retaining an older candidate file; uninstall/reinstall of only the temporary audit plugin refreshed it. Installed-file hashes were checked before candidate probes; Claude executed scripts from the registered local marketplace source, with the matching installed cache also verified. Existing desktop chats are not evidence of refreshed plugin discovery. Temporary audit registrations were removed through the supported CLI commands afterward.

Reproduction artifacts on the audit machine: `%TEMP%/gps-second-pass-551eb2022097490d9ba99daec83faf59/`. `codex-help.jsonl`, `claude-help.jsonl` and negative logs cover invocation; `claude-small.jsonl` and `codex-resume.jsonl` cover the same disposable Small session. `claude-candidate-delegate.jsonl` captures the initial failed denial recovery; `claude-candidate-denial.jsonl` captures the corrected stop, and `codex-candidate.jsonl` the pre-spawn ownership block. Restricted probes used Codex `workspace-write` with approval `never`, and Claude `dontAsk` with explicitly allowed tools. The first delegated probe exposed a child shell retry and parent takeover after denial; neither was accepted as successful safety behavior. The fresh regression probe denied a compound write/test command before mutation, then the parent ran only the permitted block-recording script. This is one observed instruction-following result, not a security guarantee. External repository writes were outside the audit's authorization.

Official sources rechecked on 2026-11-05:

- [OpenAI plugin packaging](https://developers.openai.com/plugins/build/plugins): portable manifest, local marketplace and installed cache workflow (**Docs**).
- [Codex subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents): native invocation and model/effort inheritance (**Docs**). The runtime tool list, not a static GPS table, determines available combinations (**Schema**).
- [Claude subagents](https://code.claude.com/docs/en/sub-agents): model aliases and per-invocation effort since 2.1.292; environment or policy can override effective effort/model (**Docs**). A requested field is not proof of the backend model that executed it.
- [Claude plugins](https://code.claude.com/docs/en/plugins): installed skill namespacing (**Docs**, corroborated by live invocation).

See [SECOND-PASS-AUDIT.md](SECOND-PASS-AUDIT.md) for regression results, findings and remaining recovery limitations.

## Historical first-pass record — 2026-11-04

The following evidence predates second-pass hardening. It used plugin-dir/linked skills and must not be read as installed-plugin verification. Recorded on Windows 11 with Claude Code 2.1.318, Codex CLI 0.166.0, Node 22.14.0, Git 2.39.0.windows.2.

Evidence labels: **Live** = run on real hosts in a disposable repo. **Schema** = read from the host's own tool list. **Docs** = official documentation only. **Fixture** = automated test with stubs.

## Platform capabilities

| Capability | Claude Code | Codex | Evidence |
|---|---|---|---|
| Skills with progressive disclosure | Yes | Yes | Docs, Live |
| Plugin bundles skills | Yes, `.claude-plugin/plugin.json` | Yes, root `plugin.json` | Docs; `claude plugin validate` passes |
| Plugin bundles agents | Yes, `agents/` auto-discovered; called as `<plugin>:<agent>` | Not documented | Docs; Live (Claude, 2026-11-27) |
| Per-call model | `haiku`, `sonnet`, `opus`, `fable` aliases | `model` from the tool's list | Live |
| Per-call effort | `effort` (v2.1.292+) | `reasoning_effort` | Live |
| Unsupported effort | Falls back to the highest level at or below it | Varies by model; `gpt-6-luna` lists no `xhigh` | Docs (Claude), Schema (Codex) |
| Fresh child context | Non-fork `general-purpose` | `fork_turns: none` | Live |
| Worktree isolation for children | `isolation: worktree`, from the default branch | Not in the subagent docs | Docs; GPS does not use it |
| Lifecycle hooks in plugins | Yes | Only manually installed desktop plugins | Docs; GPS does not use them |
| `.git` writable in the default sandbox | Under the host's permission rules | No: read-only in `workspace-write` | Live |

Codex's `spawn_agent` parameters, read from a live session: `task_name`, `message`, `fork_turns`, `model`, `reasoning_effort`.

## GPS workflows

| Scenario | Claude Code | Codex CLI |
|---|---|---|
| Plugin validates | PASS, `claude plugin validate` | Not re-run: plugin install unchanged from the earlier record |
| Discovery, explicit invocation | PASS | PASS via `.agents/skills` link, `--disable plugins` |
| Negative trigger: plain coding request ignored by gps | PASS (1 prompt) | PASS (2 prompts) |
| Small flow, no questions, finished | PASS | PASS |
| Planned, delegated, to finish | PASS | PASS for one delegated ticket with finish, on a session Claude started |
| Hint requested on the spawn call | PASS: `model: haiku, effort: low`, seen in the transcript | PASS: `gpt-6-luna`, `low`, as reported by the parent |
| No hints | PASS: both omitted | PASS: both omitted |
| Denied git write | n/a | PASS: the agent recorded the block and stopped; it did not route around the sandbox |
| Resume a blocked session from the other host | PASS: Codex → Claude finished both tickets | n/a |
| Resume a part-done session from the other host | n/a | PASS: Claude → Codex finished it |
| GitHub branch, PR, issue | Fixture only (stub `gh`) | Fixture only |
| Desktop app | Not tested | Not tested |
| Interactive question tools | **Live in print mode** (2027-01-02, see the section above): a driver answers the question tool through stream-json. The interactive UI was not tested | Not tested live |
| Installed-plugin path on this version | Not tested: runs used `--plugin-dir` | Not tested: runs used a skill link |

## Codex sandbox behavior

Under `workspace-write`, Codex documents `.git` as read-only, so GPS's commits need approval or a host configuration that allows them. With `approval_policy = never` the commit fails and GPS stops at that ticket with its work intact in the tree. Under full access the whole flow completes. GPS never tries to get around this. If you use `workspace-write`, expect commit approvals, or finish the session from a host that allows them.

## Defects found by this work

| Defect | Evidence | Status |
|---|---|---|
| A blank line in a CRLF ignore file made `.work/` look ignored, silently stopping every record commit | 10 of 139 baseline tests failed on this machine; reproduced with plain `git` | Fixed, regression test |
| `safe.directory` with backslashes never matched for sandbox accounts on Windows | Backslash form refused, forward slashes accepted, inside `codex sandbox`; `isWorkTree` was false on `main` and is true now | Fixed in both skills |
| Default Codex table: `medium` was a previous-generation model, and `fast` claimed `xhigh` | Schema | Table removed |
| Chained finish skipped because it relied on a separate config lookup | Live: an agent skipped it | The script's `Next:` line now carries it, regression test |
| `allow_implicit_invocation: false` hid the skill from explicit `$gps` under `codex exec` | Live: with the file Luna missed the skill in 4 of 5 probes (Sol found it in 1 of 1); without it Luna found it in 3 of 3 | File removed; the description holds the trigger |

The policy result contradicts the docs, which say explicit invocation still works. It may be specific to `codex exec`, and the interactive `$` picker was not tested.

## Test results

| Run | Result |
|---|---|
| Baseline, `main` | 129 of 139 passed; all 10 failures traced to the CRLF defect |
| After the refactor, `npm test` | 138 of 138 passed, none skipped |
| `node tests/check-skill-size.js --max 200` | gps 78 lines, idea 64 lines |
| `claude plugin validate .` | Passed |

## Known limitations

- A first session leaves `.gitignore` untracked unless `/gps init` ran; finish warns about it. This predates the refactor.
- Live evidence is a small sample on one Windows machine with disposable repos. macOS and Linux run only in CI's size check.
- The Codex tier choice depends on the model reading its own tool list. One live `fast` ticket chose correctly; `medium` and `heavy` were not exercised live on Codex.
- Effort on the Claude Agent tool needs v2.1.292 or later. Older versions were not tested.
