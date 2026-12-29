# Session: link aidb config option

**Date:** 2026-12-29T17:56:28.094Z
**Status:** Grill phase complete
**Size:** Standard

## Problem Statement

gps keeps each session's history in `.work/sessions/`, and AIDB keeps a project's memory (decisions, notes, gps steps) in a SQLite database that agents query. AIDB already has `aidb gps record` to store one gps step and `aidb recall` to look decisions up, but gps never calls them: steps reach AIDB only when someone runs `aidb gps import` by hand, and the grill never consults past decisions. gps needs an opt-in setting that links it to AIDB, the AIDB link.

## Context & Constraints

- **Current behavior:** `recordEvent` (`lib/history.js`) appends each event to `.session-config.json` and nothing else. `commitWorkDir` commits only `GPS_WORK_PATHS` (decision 0002). `/gps config` shows `.work/gps-config.json`; optional integrations today are GitHub (detected) and Jev (explicit consent).
- **Pain point:** the project memory misses gps steps and designs unless `aidb gps import` is run by hand, and with an AIDB repo database its event files in `.work/aidb/events/` are nobody's to commit during a gps session (`/gps release` refuses a dirty tree).
- **Dependencies:** AIDB 0.4.0 (`D:\DEV\RUST\AIDB`, https://github.com/rtonneau/AIDB): `aidb gps record` (schemaVersion 1 step on stdin, documented in its `docs/gps.md`), `aidb gps import`, `aidb recall`. AIDB is the layer between gps and the database: gps calls its commands and never touches the database. Keep: history never blocks a command; Node.js built-ins only; `execFileSync` with an argument array; gps works unchanged with the link off.
- **Tech stack:** Node.js CommonJS scripts under `skills/gps/scripts/`, tests under `tests/` running real scripts in throwaway directories, a stub program for the external command (as `GPS_GH_BIN` does for `gh`).

## Success Metrics

- With `aidb.enabled` absent or `false`, no gps command runs `aidb` and `chore(gps)` commits hold the same paths as today.
- `/gps config --enable-aidb` writes `aidb.enabled: true` only when `aidb` answers, and refuses with a hint when it does not; `/gps config` shows the key and whether `aidb` is found; an invalid `aidb.enabled` is refused like any other invalid key.
- With the link on, every event recorded in a session's history is piped to `aidb gps record` as a schemaVersion 1 step with the same `session`, `event`, `at`, `phase` and `detail`; the `grill_written` step also carries `size`, `design` and `spec`, and a `spec_amended` step the `spec` of its capability.
- A missing, failing or hanging `aidb` prints one `⚠️` line naming `aidb gps import` and the gps command still succeeds.
- With the link on and `.work/aidb/events/` present, the `chore(gps)` commits include its files, and the tree is clean after `/gps finish`.
- With the link on, `/gps start` prints the line that tells the agent to run `aidb recall` before asking, and `references/start.md` says to follow it.
- A live run in a throwaway repo with the real aidb 0.4.0 stores the steps and the design decision, and a later `aidb gps import` adds nothing.

## Architecture & Approach

- **Setting:** `aidb.enabled` (boolean, default off) in `.work/gps-config.json`, validated in `lib/project-config.js`. Set by hand, or by `config.js --enable-aidb`, which checks that `aidb` answers and then writes the key. `config.js` shows the key and whether `aidb` is found. Turned off by hand.
- **Command:** gps calls `aidb` by name on the PATH; `GPS_AIDB_BIN` overrides it for tests. All calls live in a new `lib/aidb.js`, `execFileSync` with an argument array and a 10 s limit.
- **Store:** `recordEvent` hands each event it has saved to `lib/aidb.js`, which, with the link on, pipes one step to `aidb gps record`: `{schemaVersion: 1, session, event, at, phase, detail}`. For `grill_written` it adds `size` (the resume's `**Size:**`), `design` (`title` from `# Session:`, `reason` from `## Architecture & Approach`) and `spec` (per capability, the names of added, modified, removed and renamed requirements from the session's deltas); for `spec_amended`, the `spec` of its capability. Unfilled values are left out.
- **Failure:** sending never throws. A missing, failing or slow `aidb` prints one `⚠️` line that names `aidb gps import` as the catch-up, and the command carries on.
- **Commit:** with the link on, `commitWorkDir` also takes `.work/aidb/events` when it exists, so the event files written during a session (gps steps, and decisions the agent recorded) travel with gps's record. With the link off or with AIDB's per-user database, nothing changes. Decision 0026 records it and amends 0002; `docs/WORK-DIR.md` names the path.
- **Retrieve:** with the link on, `start.js` prints a line telling the agent to run `aidb recall <main words>` (and `--path <file>`) before asking grill questions; `references/start.md` gets one line for it, and `Bash(aidb recall *)` joins the skill's `allowed-tools`.
- **Docs:** `docs/CONFIGURATION.md` (key and an AIDB section), `docs/SECURITY.md` (what is stored and when it is committed), `references/config.md`, `AGENTS.md` (decision line), and a "Turn it on in gps" paragraph in AIDB's `docs/gps.md` as its own small pull request there.

## Assumptions & Trade-offs

- gps builds the step and AIDB stores it (`record`), because AIDB is meant to be a command layer that knows nothing about gps's files. The cost: the resume and delta reading exists in both projects, and a failed send is caught up only by `aidb gps import`. Step identity (session, event, time, ticket) keeps a later import from duplicating what was sent.
- No consent flag as Jev has: nothing leaves the machine by itself. With a repo database the steps and the design are committed, but the resume they come from is already committed in `.work/sessions/`.
- gps committing `.work/aidb/events` breaks the "only its own paths" promise of decision 0002 for one path, on purpose and only with the link on: otherwise every gps command would leave uncommitted files.
- Not doing: installing aidb, choosing per-user or repo database, any query beyond `recall`, sending the steps of sessions that predate the link, any change to AIDB's code.

## Open Questions

None.

## Notes

- Checked during the grill with a scratch database: this repo's real events (all event kinds of the spec-report session) are accepted by `aidb gps record` as they are, and `aidb gps import` afterwards adds no duplicate (327 steps and 6 design decisions either way).
- `aidb` is not on the PATH of this machine and the built `target/release/aidb.exe` is 0.3.0 while AIDB's source is 0.4.0. The user approved `cargo install --path D:\DEV\RUST\AIDB` for the live check.
- `/gps finish` records all its events before its final `chore(gps): finish` commit, so the event files of a finish are in that commit.
- Glossary term added: AIDB link.
