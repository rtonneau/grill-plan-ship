# Ticket 03: report-page

**Status:** ✅ Done

## Local Test Result

`node tests/spec.test.js && npm test`: exit 0. `spec.test.js: all assertions passed`; `npm test`: 170 tests, 170 passed, 0 failed. Output in `.scratch/tests/2026-12-29__spec-report/evidence/03-verify.txt`.

Also run on their own: `node tests/lib/git.test.js`, `node tests/skill.test.js`, `node tests/lib/spec-store.test.js` (all pass).

Manual check: `.scratch/tests/2026-12-29__spec-report/03-fixture.sh <dir>` builds a fixture repo through the scripts (3 baselines, a `feat: ... (#12)` edit, a map with partial and unspecced rows, a `chore(gps): finish` edit after the map, traces, TRACE-GAPS.md, an open session with a delta) and runs `spec.js report` twice (written and committed, then unchanged). `03-browser-check.js` opens REPORT.html from `file://` in headless Chrome over CDP, with DNS mapped to nothing, and drives every view. The T3 preview browser refused `file:` URLs ("unsupported-protocol: file:"), so headless Chrome was used instead. Results in `evidence/03-browser-notes.txt`, screenshots `evidence/03-overview.png`, `03-chart-tooltip.png`, `03-detail-billing.png`, `03-detail-filter.png`, `03-table-view.png`, `03-dark.png`: no network request, no script error; header, figures, 3 tiles plus 1 dashed tile, partial and specced-after-the-map badges, step chart with hollow baselines, the map marker and a tooltip on hover; Tab then Enter on a tile opens its detail; `#billing` on load opens the detail (purpose with `</script><!--` shown as text, map gap, files, history with names added and removed, scenario steps, trace location and trace gap); the filter keeps one requirement and marks matches; the table link `#auth` opens auth; Close hides the detail; dark mode reads.

## Review Notes

Parent: base 48bb073f96e41246c5b9abdad49ef648d195f006, clean tree before implementation; mode delegate. Reference prototype from the grill (checked on grognon, its data shape predates ticket 02's): .scratch/tests/2026-12-29__spec-report/03-prototype-template.html and .scratch/tests/2026-12-29__spec-report/03-prototype-generator.js. Adapt it to ticket 02's real `report --json` shape; it is a reference, not a file to ship as is.

Each criterion against the code:
- Page: `skills/gps/assets/spec-report.html`, inline CSS and script, no external URL. It renders ticket 02's `report --json` shape (not the prototype's). Theme: CSS variables with fallbacks and a `prefers-color-scheme: dark` fallback set. The script is wrapped in an IIFE, so there is no global `top`. Tiles are `<button>`s; chart points are focusable and show the tooltip on focus. Every spec string goes through `esc`, and backticks become `<code>`. The chart is spaced by commit order.
- `spec.js report` writes `.work/specs/REPORT.html` (data injected with every `<` as `\u003c`, which covers `</` and `<!--`; template replacement through a function, so `$&` in a spec stays literal) and commits it alone through `commitFiles` as `chore(gps): spec report`. The text names the path and the short sha and ends with `Next: open .work/specs/REPORT.html in a browser.` `--json` returns the page data plus `path`, `unchanged`, `commit`.
- Same bytes as on disk: nothing is written or committed, and the run says "Report unchanged" (exit 0). A CRLF checkout of the same page (autocrlf) counts as unchanged too; otherwise the rewrite would hit commitFiles' "no changes to commit" and fail. The page holds no build time, HEAD or path (the test checks the temp dir name is absent).
- `tests/skill.test.js` allows `spec-report.html` and still requires a script to load it; the AGENTS.md layout line is updated.
- Tests (`tests/spec.test.js`, new "report page" block): committed alone while another file is staged; one `</script>` in the page; the inline script compiles with `new vm.Script`; the injected data round-trips (deep-equal to the second run's `--json` data); the second run exits 0, unchanged, with no commit and identical bytes; the CRLF case. `map.specCommitsSince` is asserted in the ticket 02 block.

Data added beyond ticket 02 (the map marker needs it): `map.specCommitsSince`, the number of history entries after the map commit. It comes from the new `firstParentCommitsSince` in `lib/git.js` (one `rev-list --count --first-parent`) through `specCommitsSince` in `lib/spec-store.js`, with a test in `tests/lib/git.test.js`. These two lib files are outside the ticket's Files to Touch.

Fixed after the manual check: the table view said "unspecced" for a capability specced after the map, and it printed the PR number twice when the label already holds it.

Left for ticket 04: `references/spec.md`, COMMANDS.md and WORK-DIR.md do not yet describe that `report` writes and commits REPORT.html.

Parent acceptance: diff inspected against the criteria; full `npm test` re-run (pass 170, fail 0; evidence/03-npm-test-parent.txt). Real-data check on grognon (scratch clone): `spec.js report` wrote and committed a 398 KB REPORT.html; a second run said "Report unchanged" with no commit; the page previewed with no console error. One parent fix: `unspecced` kept map rows that have a living spec since (grognon's ui-shell, "1 unspecced" in the text); now filtered, with a regression case in tests/spec.test.js (passes). The implementer's added `map.specCommitsSince` is needed by the chart's map marker and kept. Ticket review policy `risk`: no security, migration or public API change, verification seen passing; no independent reviewer. Accepted.

## Blockers / Challenges

The T3 preview browser cannot open `file:` URLs, so the manual check ran in headless Chrome over CDP (`.scratch/tests/2026-12-29__spec-report/03-browser-check.js`). The page was not opened in a browser shared with the user.

## Commits

- 78ca53e feat: /gps spec report writes and commits .work/specs/REPORT.html, a self-contained page of the living specs (ticket 03)

## Time Spent

14m (ticket-start.js to ticket-complete.js)
