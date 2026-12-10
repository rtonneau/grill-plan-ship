# Ticket 01: lean-briefs

**Model:** medium
**Effort:** medium

**Acceptance Criteria:**
- [ ] `skills/gps/assets/role-implementer.md` adds a "Smallest complete change" block after step 1 with the approved wording: the ladder (skip what no criterion asks for → reuse what the codebase has, the way surrounding code does → standard library or platform → installed dependency, never a new one for a few lines → minimum code); no abstraction, wrapper, option, config or "for later" code no criterion needs; keep the codebase's structure, deletion beats addition; fix every caller, test and fixture the change breaks, report anything else instead of fixing it, Acceptance Criteria win over conflicting guidance; new non-trivial logic gets one small test or self-check, trivial changes none; a deliberate shortcut gets `shortcut: <the limit>, <when to upgrade>`; never cut: validation at trust boundaries, error handling that prevents data loss, security, accessibility, the calibration real hardware needs, anything the ticket asks for. About 8 lines added.
- [ ] `role-reviewer.md` and `role-branch-reviewer.md` each gain one line: report at P3 code no Acceptance Criterion needs (a new dependency, a wrapper or abstraction with one caller, an option or config nothing uses, code that duplicates something the codebase already has), naming the item and the smaller form that meets the criteria; a scope finding, not a style finding. The existing "Avoid speculative or style-only findings" stays.
- [ ] `docs/decisions/0022-lean-rules-live-in-the-briefs.md` records: lean rules adapted from ponytail (MIT) live in the shared briefs because delegated and headless children inherit no session skill; Acceptance Criteria win over "fix every caller" (only what the change breaks); bloat is an actionable P3 scope finding; what was not adopted (band, board, review, audit, question-the-request, closing skipped-line) and why. AGENTS.md's decision list gains a 0022 entry.
- [ ] README credits ponytail (https://github.com/DietrichGebert/ponytail, MIT) for the adapted implementer rules, next to the mattpocock-skills credit.
- [ ] `skills/gps/references/scout.md` and the README show turning a saved audit (e.g. `/ponytail-audit` output) into seeds with `/gps scout --from <file>`; scout.md stays ≤ 40 lines.
- [ ] A test asserts the implementer brief holds the ladder, the Acceptance-Criteria-win rule, the `shortcut:` form and the never-cut list, and both reviewer briefs hold the P3 scope line (e.g. in `tests/lib/role-brief.test.js` via the built prompt).

**Files to Touch:**
- `skills/gps/assets/role-implementer.md`
- `skills/gps/assets/role-reviewer.md`
- `skills/gps/assets/role-branch-reviewer.md`
- `skills/gps/references/scout.md`
- `docs/decisions/0022-lean-rules-live-in-the-briefs.md`
- `AGENTS.md`
- `README.md`
- `tests/lib/role-brief.test.js`

**Verification Step:**

Run:
```bash
npm test && node tests/check-skill-size.js --max 200
```

Expected:
All test files pass and the size check reports no file over the limit.

**Notes:**

Source wording: ponytail `.openclaw/skills/ponytail/SKILL.md` (MIT), adapted to ticket language ("criterion", "ticket") and shortened. Approved implementer block:

> **Smallest complete change.** Take the first option that fully meets the criteria: skip what no criterion asks for; reuse what this codebase already has, the way the surrounding code uses it; then the standard library or a platform feature; then an installed dependency (never a new one for a few lines); otherwise the minimum code that works. No abstraction, wrapper, option, config or "for later" code that no criterion needs; keep the codebase's structure and conventions; deletion beats addition.
> - Fix every caller, test and fixture your change breaks. Anything else you notice is outside the ticket: report it, don't fix it. If other guidance conflicts, the Acceptance Criteria win.
> - New non-trivial logic (a branch, a loop, a parser, money or security, a new script) gets one small test or self-check. Trivial changes need none.
> - A deliberate shortcut with a known limit gets a comment: `shortcut: <the limit>, <when to upgrade>`.
> - Never cut: validation at trust boundaries, error handling that prevents data loss, security, accessibility, the calibration real hardware needs, anything the ticket asks for.

Approved reviewer line: "Report at P3 any code that no Acceptance Criterion needs: a new dependency, a wrapper or abstraction with one caller, an option or config nothing uses, or code that duplicates something the codebase already has. Name the item and the smaller form that meets the criteria. This is a scope finding, not a style finding." Briefs are shared by Claude and Codex: no host-specific tool names.
