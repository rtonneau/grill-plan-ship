# grill-plan-ship

Shared workflow plugin for Claude Code and Codex. User docs: `README.md` (first contact and quick start only, about 100 lines) and the topic pages it links in `docs/`; details go in those pages. Design and audit: `docs/ARCHITECTURE.md`. Host evidence: `docs/COMPATIBILITY.md`.

## Principle

The agent does judgment: questioning, planning, implementing, reviewing, recovering. Whatever must be exact (session state, write transactions, templating, git and gh calls, changelog, release) is a script; the references call it in one line. Native host capabilities come first. A new script needs a reason beyond "it can be scripted": state integrity, a transaction, reproducibility or safety.

## Layout

```
plugin.json               portable manifest (Codex); version equals package.json
.claude-plugin/           plugin.json, marketplace.json; versions equal package.json
skills/gps/
├── SKILL.md              router: command table, script contract, autonomy and state rules (< 100 lines; CI fails > 200)
├── references/<cmd>.md   one short file per command: judgment steps + one-line script calls (≤ 40 lines)
├── scripts/<name>.js     one script per deterministic step; lib/ holds shared helpers, lib/cli.js the contract
└── assets/               markdown templates and the HTML report template (spec-report.html)
agents/gps-<role>.md      Claude plugin agent per role in ROLES (lib/host-dispatch.js): tool limits only, body points at the brief (decision 0019)
skills/idea/              Idea backlog skill, same shape, independent (decision 0009)
docs/decisions/NNNN-*.md  design decisions with their reasons
docs/WORK-DIR.md          contract for other skills sharing .work/ (names every GPS_WORK_PATHS entry)
docs/STATUS-JSON.md       versioned contract of status.js --json and help.js --json (renaming or removing a field bumps schemaVersion)
docs/SESSION-TEXTS.md     versioned contract of session-texts.js --json, with its own schemaVersion
tests/                    <script>.test.js per script, lib/<lib>.test.js per lib, e2e, adaptive-flow, github-flow, skill
```

The icon and the docs diagrams (`docs/gps-*.png`) are PNGs rendered from SVG sources on the `design-sources` branch; no SVG on main.

Decisions worth knowing before changing behavior: 0001 effort hints stop at xhigh; 0002 gps commits only its own `.work/` paths (except as in 0026 and 0028); 0003 changelog fragments, version set only by `/gps release`; 0004 Claude hints stay family-level; 0011 a full ship chains a finish that asks nothing; 0012 session state files are committed, only `.scratch/` is ignored; 0013 the size of the work sets the process; 0014 the parent commits and the host resolves models; 0016 shared implementer/reviewer briefs, the parent accepts; 0017 parallel sessions run one per git worktree; 0018 status.js and help.js --json are a versioned contract (docs/STATUS-JSON.md); 0019 role agent definitions add only tool limits, a new role needs its ROLES entry, assets/role-<role>.md and agents/gps-<role>.md; 0020 headless ship is opt-in, auth is never configuration, and the child's reported credential is checked; 0021 independent review follows `review.*` settings with a narrower default (supersedes part of 0016); 0022 lean implementation rules live in the shared briefs, Acceptance Criteria win, bloat is a P3 scope finding; 0023 living specs live in `.work/specs` and `spec.js` merges them at finish (no OpenSpec CLI); 0024 the spec map is a committed, dated `MAP.md`, `partial` is a judgment, the spec mapper is independent of scout; 0025 the spec report is a committed `REPORT.html` rebuilt only by `/gps spec report`, and trace gaps are a gps convention that only warns; 0026 with the AIDB link on, gps's commits also take `.work/aidb/events` and `.work/aidb/format`; 0027 the spec files are the original, AIDB holds a copy that gps sends in full; 0028 the `commit` step of `/gps config --enable-aidb` commits the files `aidb init --repo` wrote, except those the user had changed before; 0029 a draft is written and checked before the user approves it, the scripts word the approval question, `--draft` saves only the approved draft, and session-texts.js --json is a contract with its own version.

## Rules for scripts

- Entry point is `main({ usage, positionals, options, run })` from `lib/cli.js`; `run` returns `{ text, data }`. Never print to stdout yourself or call `process.exit`.
- One purpose per script, explicit args, no hidden state. Throw `UsageError` (exit 2) or `GpsError(message, hint)` (exit 1); warnings go through `warn()`.
- `text` is relayed as is; end it with a `Next:` line when there is an obvious next command. `--json` prints `data`.
- Check `lib/` before adding a helper. Git calls live in `lib/git.js`, gh calls in `lib/github.js`, always `execFileSync` with an argument array.
- Node.js built-ins only. Write JSON with `writeJsonAtomic`. Record each state change with `recordEvent` after the files are written.
- Scripts refuse or resume; they never overwrite work.
- CommonJS, two-space indentation, single quotes, semicolons, camelCase, kebab-case filenames.

## Rules for SKILL.md and references

- SKILL.md has no numbered steps; it routes to `references/<command>.md`.
- In references, `<name>.js` means the script in the skill's `scripts/`. `allowed-tools` pre-approves each script by name: a new script needs its own line (`tests/skill.test.js` checks this).
- State the behavior wanted, in the fewest words that change what the agent does. A line that restates the default gets deleted.
- Keep Codex in mind: no Claude-only tool in a reference, and translate `/gps` to `$gps` through the router's rule.
- A change to how hosts behave needs evidence in `docs/COMPATIBILITY.md`, labeled live, schema, docs or fixture.

## Testing

```powershell
npm test                                  # all tests/**/*.test.js
node tests/start.test.js                  # one file
node tests/check-skill-size.js --max 200  # the CI size check
claude plugin validate .                  # the manifest
GPS_FUZZ_SEED=<n> npm test                # replay a fuzz seed from a failure
```

The nightly workflow (`.github/workflows/nightly.yml`) runs the suite with a random `GPS_FUZZ_SEED` and a large `GPS_FUZZ_RUNS`, and keeps one open `nightly-failure` issue with the seed and replay command; fix the bug, then replay the seed locally.

Tests run real scripts in throwaway directories (`tests/helpers.js`) and drive sessions through the scripts, never by writing session state by hand, except to simulate state from an older version. Process spawns are what make the suite slow: when many cases share a start, build it once through the scripts and take copies with `copyFixture`. The GitHub flow uses a stub `gh` (`GPS_GH_BIN`) and a local bare repo. Passing tests don't prove host compatibility: when a host-facing change matters, run it live in a disposable repo.

## Session files

`.work/sessions/YYYY-MM-DD__<slug>/`: `01-grill/resume.md`, `02-plan/plan.md` + `tickets/NN-<slug>.md`, `03-implement/NN-<slug>/commit-log.md`, `HANDOFF.md`, `INDEX.md`, `.session-config.json` (history, current_phase, kind, git, issue, ship_mode). Project-wide: `.work/gps-config.json`, `.work/changelog/<session-id>.md`, and the glossary and ADRs located by `domain-doc.js`. `.work/` is committed by `commitWorkDir` in its own `chore(gps)` commits holding only `GPS_WORK_PATHS` (plus `.work/aidb/events` and `.work/aidb/format` with the AIDB link on, decision 0026); a new gps path goes in that constant and in `docs/WORK-DIR.md`. Only `.scratch/` is git-ignored (`LOCAL_ONLY` in `lib/setup.js`). When state changes shape, read the old form and cover it with a regression test.

## Commits and PRs

Conventional Commit prefixes (`refactor:`, `docs:`, `chore(gps):`); releases are `chore(release): <version>`. PR descriptions explain the behavior change and report validation. Record architectural decisions in `docs/decisions/`.

---

**Author:** rtonneau (Université de Namur) · **License:** MIT · **Repository:** github.com/rtonneau/grill-plan-ship
