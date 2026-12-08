# Ticket 03: references-and-decision

**Status:** ✅ Done

## Local Test Result

`node tests/skill.test.js && npm test && node tests/check-skill-size.js --max 200`: skill.test.js all assertions passed; npm test 148 tests, 148 pass, 0 fail; size check passes (SKILL.md 79 lines, idea SKILL.md 64, max 200).

## Review Notes

Parent: base b180142340fd680642d83beec151d8d064ca0b33; pre-existing changes: only this session's .work/ files (gps-owned). Recovery count 0.

Implementer check against the Acceptance Criteria: ship.md keys the independent ticket review on `Ticket review:` (`risk`/`strict`/`off`, risk categories, user requirement wins); plan.md keys the plan check on `Plan check:`; finish.md and auto.md run the branch review on `Branch review:` (`typed`/`risk`/`always`), finish.md reads `review.branch` from `config.js` when no line was printed, resumes without Size fall back to judgment; start.md/write.md say the resume's `**Size:**` carries the size stated at start; config.md documents the review keys. Added docs/decisions/0021-review-policy.md, a superseded-in-part note in 0016, AGENTS.md decision list entry and README settings rows. tests/skill.test.js gained assertions for all of it. No review rounds; recovery and acceptance rules in ship.md untouched. Reworded auto.md once after the first test run (the test needed `Branch review:` as its own backticked name).

Parent review: no independent reviewer (docs/references only; the parent holds the design and inspected the full diff). Parent fixed inline: review.branch always = every planned session (finish.md, auto.md, 0021), removed an unverified claim from 0021 Context, dropped a redundant clause in plan.md. Re-ran node tests/skill.test.js and the size check: pass. Accepted: all Acceptance Criteria met.

## Blockers / Challenges

None

## Commits

- 1c7ba40 docs: references and decision 0021 follow the printed review policy (ticket 03)

## Time Spent

4m (ticket-start.js to ticket-complete.js)
