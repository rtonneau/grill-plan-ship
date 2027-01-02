# Ticket 01: check-and-guard-a-draft

**Status:** ✅ Done

## Local Test Result

Every file of the Verification Step printed `all assertions passed` (run one by one, in parallel).

`npm test`: 175 of 176 passed on the first full run. The one failure was the fuzz property `renderPhaseFile keeps the heading order`, which expected a heading also for a missing section. That is the behavior this ticket changes. After the property was made exact, its file passed, also with a second seed; no source file changed after the full run.

## Review Notes

Base: 6a766799f3333198b0ca71d006f00ce7a1b01148, clean tree. Implemented inline; no separate reviewer (the diff was checked against each criterion directly).

- The checks of a save live only in `lib/draft.js`; `write-apply.js` keeps its order of writes. The existing write-apply and github-flow tests pass unchanged apart from additions.
- `--check` is compared with a snapshot of all files, refs, HEAD and status, and with the stub gh log, for an issue session, a GitHub plan and an absent pointer.
- Extra files touched: `tests/helpers.js` (the snapshot, used by ticket 2 too) and `tests/fuzz/write-payload.test.js` (the property above).
- A ticket with an invalid name is still shown in a draft, with `num` null, since ticket 2 shows drafts that cannot be saved.

## Blockers / Challenges

None.

## Commits

- 7b98277 feat: check a draft without saving and save only the approved one (ticket 01)

## Time Spent

8m (ticket-start.js to ticket-complete.js)
