# Ticket 01: map-signals

**Model:** medium
**Effort:** medium

**Acceptance Criteria:**
- [ ] `spec.js map` prints, and returns under `--json`: the existing capabilities with their Purpose and requirement count; one entry per directory holding tracked files (up to two levels deep, `.work/` excluded; `a/b/c/x.js` counts under `a/b`, files at the repository root under `.`) with tracked file count, test file count and commits in the last 180 days; pending seed slugs (the keys of the seeds object); the names of Ideas that are neither promoted nor dropped (`*.md` directly in `.work/idea/`, `global/` ignored).
- [ ] It writes nothing and works with spec mode off (no capabilities listed, no error) and outside any session.
- [ ] A project with no seeds file and no `.work/idea/` gets empty lists, not an error; so does a seeds file that is not a JSON object, which is left untouched.
- [ ] The seeds and Ideas reader imports nothing from `lib/seeds-store.js`, `lib/scout-ingest.js` or `scout-merge.js`; the churn git call lives in `lib/git.js` as an `execFileSync` argument array.
- [ ] `spec.js map <extra>` and `--session` with `map` are usage errors (exit 2); the usage string and header comment list `map`.

**Files to Touch:**
- `skills/gps/scripts/spec.js`
- `skills/gps/scripts/lib/spec-store.js`
- `skills/gps/scripts/lib/git.js`
- `tests/spec.test.js`
- `tests/lib/spec-store.test.js`
- `tests/lib/git.test.js`

**Verification Step:**

Run:
```bash
node tests/spec.test.js && node tests/lib/spec-store.test.js && node tests/lib/git.test.js
```

Expected:
All three exit 0 with no assertion error.

**Notes:**

Read-only: no `recordEvent`, no commit. A test file is one whose path matches the usual patterns (`tests/`, `test/`, `__tests__/`, `*.test.*`, `*.spec.*`, `*_test.*`); keep the rule in one small function. A directory is listed when it holds at least one tracked file, whatever its churn. An Idea's status is the `status:` line of its frontmatter. Build fixtures with `tests/helpers.js` and `copyFixture` rather than a new spawn per case. The text ends with a `Next:` line telling the agent to explore, then run `spec.js map --from <entries.json>` (that path arrives in ticket 2; until then `--from` with `map` stays a usage error).
