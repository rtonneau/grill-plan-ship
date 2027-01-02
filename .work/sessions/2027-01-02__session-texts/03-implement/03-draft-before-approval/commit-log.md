# Ticket 03: draft-before-approval

**Status:** ✅ Done

## Local Test Result

`skill`, `write-prepare`, `start`, `plan` and `write-apply` tests: each prints "all assertions passed". `check-skill-size.js --max 200`: gps 84 lines, idea 64. `claude plugin validate .`: "Validation passed".

Full suite on the final version: `# tests 179`, `# pass 179`, `# fail 0`.

## Review Notes

Base `41febfb0c76898fe77c45f965755efe43ab35f45`, clean tree. Written inline before `/gps auto --delegate` was typed, then given to a fresh reviewer.

- Three files more than planned: `scripts/write-apply.js` and `tests/write-apply.test.js`, for what `--check` prints, and `scripts/lib/phase.js`, for the text of `Next: /gps write`. `.work/GLOSSARY.md` was already committed with the plan.
- The live runs of ticket 4 were used here first. They showed that text written just before the question reached the output only as a one-line summary, so the user could not read the design. The form now carries the draft in the `Approve` option's preview, with the draft file in its description.

**Review 1** (fresh gps-reviewer, base above): 2 P2, 2 P3, no scope finding. All four accepted and fixed inline, correction pass 1 of 1:
1. P2 `write-apply.js`: the hint after a failed `--check` named a plain save. It now names `--check`.
2. P2 `plan.js`: two texts left out the approval. Both now name it.
3. P3 `lib/phase.js` (new file in this ticket): "agreed design" is now "drafted design".
4. P3: `tests/skill.test.js` has one assertion per rule, and `start`, `plan` and `write-apply` tests assert the printed texts.

Gaps it named: the output of the size check and the plugin validation is now saved in `evidence/03-validate.log`; the live record is ticket 4; the interactive preview, Codex, `/gps auto` at a gate, approval by a typed command and a resumed draft are not run live.

**Review 2** (fresh gps-reviewer, same base): the four corrections confirmed, no regression, 2 P3.
1. P3 `write-apply.js:134` and `:149`: after a refused branch, the hint leads from a changed payload to a plain save. Valid, but not changed here: the lines are older than this ticket, are not in its diff, and its one correction pass is used. Fixed in a follow-up commit before ticket 4, which the branch review covers.
2. P3: these scope notes were out of date. Corrected above.
It also asked whether `/gps auto` goes on after an approved High-risk plan, as `write.md` step 1 says "stop" when nothing is pending. Goes with the same follow-up, and is run live in ticket 4.

**Accepted:** every criterion is met, the suite is green after the last edit, and the approval was seen live in three scenarios. Requested model for both reviews: opus.

## Blockers / Challenges

The first two wordings of "show the draft in the chat" did not work on the host, see Review Notes. Settled by the preview.

## Commits

- 9f2669b feat: the design and a High-risk plan are drafted and checked before the user approves them (ticket 03)

## Time Spent

32m (ticket-start.js to ticket-complete.js)
