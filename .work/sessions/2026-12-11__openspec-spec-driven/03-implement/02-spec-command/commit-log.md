# Ticket 02: spec-command

**Status:** ✅ Done

## Local Test Result

Ran: node tests/spec.test.js, tests/lib/spec-store.test.js, tests/lib/git.test.js, tests/lib/commands.test.js, tests/skill.test.js, tests/help.test.js, tests/check-skill-size.js --max 200 (SKILL.md 81 lines): all pass. Full `npm test`: 170 pass, 0 fail.

## Review Notes

Parent: base 647cb18e2aead2354da2a403932d154a722889bc; working tree clean before implementation; delegated implementer.

Implemented spec.js (list default, on, validate [--session], coverage, baseline --from) with lib/spec-store.js (paths, traces via git.trackedFiles, deltaCoverage reused by finish). Session delta location assumed as <session>/01-grill/spec/<capability>.md (matches ticket 3). Baseline payload path named in references/spec.md: .scratch/spec-baseline.md. Added git.trackedFiles, .work/specs to GPS_WORK_PATHS, WORK-DIR.md, STATUS-JSON.md, commands.js (enum on|baseline so usage matches the table), SKILL.md row and allowed-tools, tests/skill.test.js expected map (spec: spec.js). Trace match: name must end the line or be followed by a non-word closer, so a longer scenario name does not trace a shorter one. Coverage test writes the delta file by hand because ticket 3 does not exist yet.
Parent review: Ticket review is risk and this ticket adds a public command and a git-writing path (baseline commit), so an independent reviewer (sonnet, medium) reviewed base 647cb18 on the frozen diff: REVIEWED, no findings, no verification gaps. Parent re-ran spec, spec-store, skill, git and help tests (all exit 0) and the size check (SKILL.md 81 lines). Extra files lib/spec-store.js (+test) and tests/skill.test.js are needed by the criteria (shared coverage function, per-command script map). Accepted. Model: sonnet (requested medium), effort medium.

## Blockers / Challenges

None

## Commits

- 5d3a922 feat: /gps spec command with list, on, validate, coverage and baseline (ticket 02)

## Time Spent

18m (ticket-start.js to ticket-complete.js)
