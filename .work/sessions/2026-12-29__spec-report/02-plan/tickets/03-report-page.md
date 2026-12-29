# Ticket 03: report-page

**Model:** heavy
**Effort:** high

**Acceptance Criteria:**
- [ ] `skills/gps/assets/spec-report.html` is a self-contained page (inline CSS and script, no network) that renders ticket 2's data: header with the spec commit and map age; figures (capabilities, requirements, scenarios, traced %); one tile per capability sized by requirements with traced bar, sparkline and map status (partial, specced after the map, not in the map), dashed tiles for unspecced map rows; the evolution step chart (one step per history entry, hollow dots for baselines, a marker at the map commit, hover tooltips); the detail view on click or `#<capability>` (purpose, map gap and files, history with names added and removed, requirements with statements, scenarios with steps, trace location or trace gap, filter); in-flight sessions; a table view.
- [ ] `spec.js report` writes `.work/specs/REPORT.html` with the data injected as JSON (`</` and `<!--` escaped) and commits only that file as `chore(gps): spec report`; text output names the path and the commit, ending with a `Next:` line.
- [ ] The script compares the new bytes with the file on disk and, when they match, writes nothing, commits nothing and reports the report as unchanged (exit 0), never as a failed commit. A second run right after the first one's commit is unchanged; the page holds no build time, no HEAD and no absolute path.
- [ ] `tests/skill.test.js` allows `spec-report.html` in `assets/` (still requiring a script to load it); the AGENTS.md layout line says `assets/` holds markdown templates and the HTML report template.
- [ ] Tests: the file is written and committed alone, the injected data round-trips, a spec containing `</script>` stays inside the data, the second run exits 0 with an unchanged message and no commit, and the page's inline script compiles (`new vm.Script`) after injection.
- [ ] Manual check: a report generated from a fixture repo opens from disk with no network and shows every view, including a `#<capability>` link and the filter; evidence (screenshot or notes) saved under the scratch dir's `evidence/`.

**Files to Touch:**
- `skills/gps/assets/spec-report.html`
- `skills/gps/scripts/spec.js`
- `tests/spec.test.js`
- `tests/skill.test.js`
- `AGENTS.md`

**Verification Step:**

Run:
```bash
node tests/spec.test.js && npm test
```

Expected:
All tests pass.

**Notes:**

The page follows the grognon prototype checked during the grill. Theme: CSS variables with fallbacks (`var(--foreground, #1b1b1f)` and so on) so it reads in light and dark. Avoid a global `const top` (it clashes with `window.top`). Space the evolution chart by commit order, not date. Escape every spec string before inserting it as HTML; render backticks as `<code>`. Interaction must stay keyboard-usable (tiles are buttons).
