# Ticket 01: lean-briefs

**Status:** ✅ Done

## Local Test Result

`npm test` (output: `.scratch/tests/2026-12-10__lean-implementer-brief/01-npm-test.txt`): 164 tests, 164 pass, 0 fail. `node tests/check-skill-size.js --max 200`: skills/gps/SKILL.md 79 lines, skills/idea/SKILL.md 64 lines, both OK. `references/scout.md` is 18 lines (≤ 40).

## Review Notes

Inline ticket. Base: `4978f216abfad7503a31593ae5c8d772d150fd29`; the only pre-existing changes were gps session files under `.work/`. Checked the diff against each criterion: the implementer brief holds the approved "Smallest complete change" block (ladder, no unrequested abstraction, fix only what the change breaks, Acceptance Criteria win, test rule, `shortcut:` form, never-cut list), 6 lines inside step 1; both reviewer briefs carry the approved P3 scope line and keep "Avoid speculative or style-only findings"; decision 0022 and its AGENTS.md entry are added; the README credits ponytail (MIT) next to mattpocock-skills and shows `/gps scout --from audit.md`; scout.md names saved audits and adds the example. `tests/lib/role-brief.test.js` asserts the rules in the built implementer prompt and the scope line in both reviewer briefs. Ticket review policy `risk`: no security, migration or public API change, and the Verification Step was seen passing, so no independent reviewer.

## Blockers / Challenges

None

## Commits

- f81a59d feat: lean implementer rules and a P3 scope check for reviewers (ticket 01)

## Time Spent

4m (ticket-start.js to ticket-complete.js)
