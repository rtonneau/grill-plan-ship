# Ticket 02: finish-shortcuts

**Status:** ✅ Done

## Local Test Result

`npm test && node tests/check-skill-size.js --max 200`: full suite run once with 164 of 165 files passing; the one failure (github-flow.test.js) was my own CRLF-sensitive INDEX.md regex, fixed and re-run alone: passes. finish, start, github-flow and the new tests/lib/shortcuts.test.js pass; size check: SKILL.md 79 and idea SKILL.md 64 lines (max 200). The full `npm test` was not re-run end to end after that last test-only fix.

Parent re-run after the correction: `npm test` 165 tests, 165 pass, 0 fail (`.scratch/tests/2026-12-10__lean-implementer-brief/02-npm-test.txt`); size check OK (79/64 lines); finish.md is 20 lines.

## Review Notes

Checked each AC: start_commit recorded (HEAD sha, absent without a commit); lib/shortcuts.js plus git.js mergeBase/addedLinesSince (base = merge-base for a branch session, else start_commit; .work/ excluded; comment marker required before `shortcut:`); finish.js adds the `🪢 Shortcuts (N):` block, `shortcuts` in --json, INDEX.md and PR body sections, a closing `Next: /idea capture` line, computed before the switch back; finish.md steps 5 and 6 (20 lines). Tests cover branch session with stub gh (output, INDEX, PR body), branchless start_commit, backtick/.work mentions, none, and an older session. No review rounds yet.

**Parent review (delegated ticket; implementer stopped).** Base `9143f212173faad4f08241d29d37e3513e6f638d`; pre-existing changes: gps session files under `.work/` only. The diff meets every Acceptance Criterion. One finding, P2, accepted: `lib/shortcuts.js` matched `// shortcut:` inside string literals, so test fixtures (including this session's own tests) would be listed as shortcuts at finish. Minor wording: with shortcuts, the unfinished-sessions line began with a lowercase "ask". **Correction pass 1 of 1 (inline, parent):** skip a marker preceded by an odd count of one quote kind, with three new cases in `tests/lib/shortcuts.test.js`; the line now reads "Ask the user …", and the no-shortcut text is unchanged. After the fix, `collectShortcuts` on this branch returns `[]`. Ticket review policy `risk`: no security, migration or public API change, and the full Verification Step was seen passing after the correction, so no independent reviewer.

## Blockers / Challenges

With shortcuts, the unfinished-sessions line drops its own `Next:` so the capture Next: line is last. Output lists shortcuts in git diff order (alphabetical by file). INDEX.md is CRLF after checkout on Windows, so tests accept `?
`.

## Commits

- fcda9ad feat: finish lists the shortcut: comments a session added (ticket 02)

## Time Spent

20m (ticket-start.js to ticket-complete.js)
