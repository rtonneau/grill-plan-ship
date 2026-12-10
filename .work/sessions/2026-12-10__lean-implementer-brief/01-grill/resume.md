# Session: lean-implementer-brief

**Date:** 2026-12-10T09:01:18.708Z
**Status:** Grill phase complete
**Size:** Standard

## Problem Statement

GPS has no rule against bloat. The implementer brief says only to implement the ticket so every Acceptance Criterion holds and to stay in scope; nothing tells it to reuse existing code, avoid new abstractions or dependencies, or keep the diff small. The reviewer checks regressions and acceptance coverage and is told to skip "speculative or style-only findings", so bloat passes both. Deliberate shortcuts have no marker and no route to the backlog, and an existing audit (such as `/ponytail-audit`) has no documented route into seeds.

## Context & Constraints

- **Current behavior:** `assets/role-implementer.md` has four steps (implement within scope, recover, verify, fill the commit log) and no simplicity rules. `assets/role-reviewer.md` and `assets/role-branch-reviewer.md` grade findings P0–P3 and say "Avoid speculative or style-only findings". `/gps finish` (`finish.js`) commits leftovers, opens the PR, writes INDEX.md and switches back to the base branch; it knows nothing about `shortcut:` comments. `/gps scout --from <review-file>` already turns any review file into seeds.
- **Pain point:** delegated and headless children are fresh agents that inherit no session skill (such as ponytail), so lean rules must live in the shared brief to reach them, on Claude Code and Codex alike. Ship accepts a ticket only when no actionable findings remain, so the reviewer is the only enforcement point.
- **Dependencies:** briefs are shared by both hosts (decision 0016); role definitions add only tool limits (0019); review policy (0021) is unchanged. A chained finish asks nothing (0011). `/idea capture` and its save checks are the existing backlog entry point (0009). Ponytail's rules are MIT-licensed (DietrichGebert/ponytail); the README credits adapted skills, as it does mattpocock-skills.
- **Tech stack:** Node.js built-ins, CommonJS scripts through `lib/cli.js`, git via `lib/git.js`, markdown briefs and references, tests under `tests/` run by `npm test`.

## Success Metrics

- `role-implementer.md` carries, in about 8 lines: the smallest-complete-change ladder (skip what no criterion asks for → reuse the codebase → standard library/platform → installed dependency, never a new one for a few lines → minimum code), no unrequested abstraction/wrapper/option/config, fix every caller/test/fixture the change breaks but report anything else instead of fixing it, Acceptance Criteria win over other guidance, the test rule for non-trivial logic, the `shortcut: <the limit>, <when to upgrade>` comment form, and the never-cut list.
- `role-reviewer.md` and `role-branch-reviewer.md` each report, as an actionable P3 scope finding (explicitly not a style finding), code no Acceptance Criterion needs: a new dependency, a wrapper or abstraction with one caller, an unused option or config, or a reimplementation of something the codebase already has, naming the item and the smaller form.
- `/gps finish` lists the `shortcut:` lines added by the session (merge-base with the base branch on a session branch; a start commit recorded by `start.js` for a session without a branch; nothing for older sessions without either) in its output, an INDEX.md "Shortcuts" section and the PR body. A typed finish then asks once, on the base branch: one Idea each, one Idea listing all, or skip, captured in the Project backlog through `/idea capture`'s save checks. A chained finish lists them and prints a `Next: /idea capture` line, capturing nothing.
- `scout.md` and the README show saving an audit's output to a file and running `/gps scout --from <file>`.
- Decision 0022, the glossary term **Shortcut**, a README credit to ponytail, tests for shortcut collection (branch, branchless, none, older session) and for the brief text; `npm test` and the skill size check pass.

## Architecture & Approach

1. **Implementer brief:** add a "Smallest complete change" block after step 1 with the agreed wording (ladder; callers/tests/fixtures your change breaks, other findings reported not fixed, Acceptance Criteria win; test rule; `shortcut:` comment form; never-cut list: validation at trust boundaries, error handling that prevents data loss, security, accessibility, the calibration real hardware needs, anything the ticket asks for).
2. **Reviewer briefs:** one line each in the ticket and branch reviewer briefs: "Report at P3 any code that no Acceptance Criterion needs: a new dependency, a wrapper or abstraction with one caller, an option or config nothing uses, or code that duplicates something the codebase already has. Name the item and the smaller form that meets the criteria. This is a scope finding, not a style finding."
3. **Shortcut collection:** `start.js` records the starting commit in `.session-config.json`; finish computes the base (merge-base with `git.base_branch` when the session has a branch, else the recorded start commit), collects added lines matching `shortcut:` from the diff with file and line, and reports them (text, `--json` data, INDEX.md section, PR body). `finish.md` gains the typed-finish question and the chained-finish rule; capture runs after `finish.js` has switched back to the base branch.
4. **Audit into scout:** an example line in `scout.md` and the README; no code.
5. **Records:** decision 0022, glossary term **Shortcut**, README credit, changelog fragment at finish.

## Assumptions & Trade-offs

- Not adopting ponytail's band, board, review or audit (GPS has cost reporting and `finish --review`), its "question the request" mode (the grill covers it), or its closing "what I skipped" line (READY/BLOCKED covers it).
- Ponytail's "also fix every caller and test" is narrowed: only what the change breaks; everything else is reported, and Acceptance Criteria win.
- Bloat is an actionable P3, so it can consume the ticket's one correction pass; the parent may reject it with evidence.
- Only shortcuts added by the session are collected; older repository debt is not offered. Sessions started before this change get no collection.
- Ideas from shortcuts go to the Project backlog only.

## Open Questions

None.

## Notes

- Source of the adapted rules: https://github.com/DietrichGebert/ponytail (`.openclaw/skills/ponytail/SKILL.md`, MIT).
- Grill answers: scope all four items; bloat is an actionable P3; the branch reviewer gets the same check; adopt the `shortcut:` comment form; collect only session-added shortcuts; typed finish asks once with three choices; chained finish lists only.
