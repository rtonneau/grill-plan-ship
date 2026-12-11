# Ticket 02: spec-command

**Model:** medium
**Effort:** medium

**Acceptance Criteria:**
- [ ] `skills/gps/scripts/spec.js` (lib/cli.js contract) supports `list` (default), `on`, `validate` and `baseline --from <payload>`; each has `--json`.
- [ ] `list` prints each capability with its requirement and scenario counts and, per scenario, whether a tracked file contains `scenario: <capability>/<scenario name>` (traced/untraced); without `.work/specs/` it says spec mode is off and prints `Next: /gps spec on`.
- [ ] `on` creates `.work/specs/` (with a `.gitkeep` so it commits) and is a no-op with a message when it exists.
- [ ] `validate` checks every living spec with lib/spec.js and exits 1 with the list of errors; `validate --session` also checks the current session's delta against the living specs.
- [ ] `coverage` lists the current session's delta scenarios and the Done/pending tickets whose Acceptance Criteria name each (`<capability>/<scenario>`), exiting 1 when a scenario is named by no ticket; finish (ticket 5) reuses the same lib function. Until ticket 3 lands it reports no delta.
- [ ] `baseline --from <payload>` reads `--- spec: <capability> ---` blocks written in living-spec syntax (`## Purpose`, `## Requirements`; not delta syntax), validates each with `validateSpec`, refuses a capability that already has a living spec (nothing written), writes the new spec files, records nothing in a session, and commits only those files through `commitFiles` (lib/git.js) as `chore(gps): spec baseline <capabilities>`; other `.work/` changes stay out of the commit (tested).
- [ ] `.work/specs` is in `GPS_WORK_PATHS` (lib/git.js) and documented in `docs/WORK-DIR.md`; `spec` is in lib/commands.js (not sendable, listed in `docs/STATUS-JSON.md`'s not-sendable commands), the SKILL.md command table and `allowed-tools`; `tests/lib/git.test.js`'s `GPS_WORK_PATHS` assertion is updated.
- [ ] `skills/gps/references/spec.md` (≤ 40 lines) covers `/gps spec`, `on`, and the baseline judgment: explore the area read-only, draft capabilities in OpenSpec syntax, show a one-screen summary, ask once (host question rule), then `spec.js baseline --from`; an existing capability is changed through a session's spec delta, not baseline.
- [ ] `tests/spec.test.js` covers list (on/off, traced/untraced), on, validate failure, coverage, baseline refuse-existing, delta-syntax refusal and the commit holding only baseline files.

**Files to Touch:**
- `skills/gps/scripts/spec.js`
- `skills/gps/scripts/lib/git.js`
- `skills/gps/scripts/lib/commands.js`
- `skills/gps/SKILL.md`
- `skills/gps/references/spec.md`
- `docs/WORK-DIR.md`
- `docs/STATUS-JSON.md`
- `tests/spec.test.js`
- `tests/lib/git.test.js`
- `tests/lib/commands.test.js`
- `tests/help.test.js`

**Verification Step:**

Run:
```bash
node tests/spec.test.js && node tests/lib/git.test.js && node tests/lib/commands.test.js && node tests/skill.test.js && node tests/help.test.js && node tests/check-skill-size.js --max 200 && npm test
```

Expected:
All pass; SKILL.md stays under 100 lines.

**Notes:**

Use `git ls-files` through lib/git.js (add a helper there if none exists) to search tracked files for traces; never shell out from spec.js directly. The baseline payload path is `.scratch/` or the session-less payload location the reference names; pick one and say it in spec.md.
