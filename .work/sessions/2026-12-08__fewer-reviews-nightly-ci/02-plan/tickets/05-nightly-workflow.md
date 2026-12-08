# Ticket 05: nightly-workflow

**Model:** medium
**Effort:** medium

**Acceptance Criteria:**
- [ ] `.github/workflows/nightly.yml` runs on a daily `schedule` and `workflow_dispatch` (optional seed/runs inputs), on ubuntu with Node 22: syntax check, skill-size check, `npm test` with `GPS_FUZZ_SEED` set to a fresh random value (or the input) and a large `GPS_FUZZ_RUNS`; the seed is printed in the log and the job summary.
- [ ] A final step (`if: always()`, `permissions: issues: write`, `GITHUB_TOKEN`) uses `gh`: on failure, comments on the open issue labeled `nightly-failure` or opens one (creating the label if missing), with the seed, the replay command and the run link; on success, comments and closes any open `nightly-failure` issue.
- [ ] `workflow_dispatch` inputs reach shell only through `env:` and are validated as digits before use (no `${{ inputs.* }}` inside `run:`).
- [ ] The syntax-check loop in `test.yml` and in the nightly includes `tests/fuzz/*.js`.
- [ ] `tests/nightly-workflow.test.js` asserts text-level facts of `nightly.yml`: `schedule`, `workflow_dispatch`, `issues: write`, the `nightly-failure` label, `GPS_FUZZ_SEED`, `if: always()`, and no `${{ inputs.` inside a `run:` block.
- [ ] README and AGENTS.md's Testing section mention the nightly and how to replay a seed (`GPS_FUZZ_SEED=<n> npm test`).

**Files to Touch:**
- `.github/workflows/nightly.yml`
- `.github/workflows/test.yml`
- `tests/nightly-workflow.test.js`
- `README.md`
- `AGENTS.md`

**Verification Step:**

Run:
```bash
node tests/nightly-workflow.test.js && npm test && GPS_FUZZ_SEED=987654 GPS_FUZZ_RUNS=500 npm test
```

Expected:
All pass; the last run's fuzz diagnostics name seed 987654.

**Notes:**

Keep the issue logic in the workflow (shell + gh), not in a gps script: it is repo CI, not plugin behavior. After the PR merges, a manual `workflow_dispatch` run is the live check; note that in the PR.
