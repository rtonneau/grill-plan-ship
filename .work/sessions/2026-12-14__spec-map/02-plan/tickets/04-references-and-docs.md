# Ticket 04: references-and-docs

**Model:** medium
**Effort:** medium

**Acceptance Criteria:**
- [ ] `references/spec.md` documents `/gps spec map [direction]`: `spec.js map` for the signals; start from the living specs, then look for uncovered areas; split a large codebase with `dispatch-prompt.js --role spec-mapper --area`; write the rows and run `spec.js map --from <entries.json>`; relay its map. It states the row fields and the status rule (cohesive uncovered behavior becomes a new `unspecced` capability, otherwise `partial`). The file stays within 40 lines.
- [ ] The baseline steps in `references/spec.md` say to start from `.work/specs/MAP.md` when it exists and still check the code.
- [ ] The grill's spec-mode rule in `references/start.md` carries the nudge: when the request touches behavior no living spec covers, offer to baseline it first (host question rule).
- [ ] The SKILL.md command table shows `/gps spec [on|map|baseline]`; `lib/commands.js` lists `map` in the spec subcommand values and `tests/lib/commands.test.js` covers it; README's command table and spec section mention the map and the `spec-mapper` role where it lists roles.
- [ ] `docs/decisions/0024-spec-map-is-saved-and-dated.md` records: the map is a committed, dated `MAP.md` replaced on each run; `partial` is a judgment, with no `Files:` field in living specs; the spec mapper is independent of scout. AGENTS.md's decision list names 0024.
- [ ] `npm test`, `node tests/check-skill-size.js --max 200` and `claude plugin validate .` pass.

**Files to Touch:**
- `skills/gps/references/spec.md`
- `skills/gps/references/start.md`
- `skills/gps/SKILL.md`
- `skills/gps/scripts/lib/commands.js`
- `README.md`
- `AGENTS.md`
- `docs/decisions/0024-spec-map-is-saved-and-dated.md`
- `tests/lib/commands.test.js`
- `tests/skill.test.js`

**Verification Step:**

Run:
```bash
npm test && node tests/check-skill-size.js --max 200 && claude plugin validate .
```

Expected:
The whole suite passes, the size check reports SKILL.md under the limit, and the manifest validates.

**Notes:**

Follow the rules for references in AGENTS.md: fewest words that change what the agent does, no Claude-only tool, `<name>.js` for scripts. The reference must not tell the agent to relay the signals: they are input for the agent, the `--from` output is what the user reads. If `help.js --json` or `docs/STATUS-JSON.md` lists subcommand values, adding `map` adds a value and renames no field, so `schemaVersion` stays; update the doc and `tests/status-json-doc.test.js` if they enumerate the values.
