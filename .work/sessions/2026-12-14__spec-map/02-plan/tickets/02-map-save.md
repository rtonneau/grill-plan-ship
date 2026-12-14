# Ticket 02: map-save

**Model:** medium
**Effort:** medium

**Acceptance Criteria:**
- [ ] `spec.js map --from <entries.json>` reads `{ "direction": <text or null>, "rows": [...] }`; each row has `slug` (lowercase slug), `status` (`specced`, `partial`, `unspecced`), `strength` (`Strong`, `Worth exploring`, `Speculative`), `purpose`, `files` (non-empty list), `requirements` (non-negative integer), and for `partial` a non-empty `gap`.
- [ ] A malformed payload, a duplicate slug, a `specced` or `partial` row with no living spec of that slug, or an `unspecced` row whose slug already has one, fails with exit 1, lists every problem and writes nothing.
- [ ] The printed map is ordered by strength (Strong first) with `unspecced` and `partial` before `specced`, and each row carries its next command: `/gps spec baseline <slug> (<files>)` for `unspecced`, `/gps start <slug>` for `partial`, none for `specced`.
- [ ] With spec mode on it writes `.work/specs/MAP.md` (date, commit SHA, direction, the table) and commits only that file as `chore(gps): spec map`; a second run replaces the file.
- [ ] With spec mode off it prints the map, says it was not saved, creates no `.work/specs/` and ends with `Next: /gps spec on`.
- [ ] `spec.js` (list view) with a saved map adds one line with the map's date and the number of commits since its commit; `MAP.md` is not counted as a capability; with no capability the `Next:` line names `/gps spec map` instead of "describe the area already built".
- [ ] `docs/WORK-DIR.md` names `.work/specs/MAP.md`.

**Files to Touch:**
- `skills/gps/scripts/spec.js`
- `skills/gps/scripts/lib/spec-store.js`
- `skills/gps/scripts/lib/git.js`
- `docs/WORK-DIR.md`
- `tests/spec.test.js`
- `tests/lib/spec-store.test.js`

**Verification Step:**

Run:
```bash
node tests/spec.test.js && node tests/lib/spec-store.test.js && node tests/status-json-doc.test.js
```

Expected:
All three exit 0 with no assertion error.

**Notes:**

Commit with `commitFiles`, as `baseline` does, and report a failed commit the same way. The map is derived output, so replacing it on a re-run is intended; git keeps its history. Write the file with `replaceFile`. The map's commit is read back from the stamp in `MAP.md`; when that commit is unknown to the repository, the list view shows the date alone. No `recordEvent`: the map is saved outside any session, like a baseline.
