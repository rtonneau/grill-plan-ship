# /gps finish [--review]

**When:** every ticket is Done (small work: the resume is saved and the change committed).

**Branch review** (run it when `--review` is typed or passed by `/gps auto`, or when the `Branch review:` value is `always` (a planned session), or `risk` with the resume's `**Size:**` High-risk, judged when the resume has none; `typed` means only on request. With no `Branch review:` line printed this run (a typed finish, small work), read `review.branch` from `config.js`): before step 1, with every writer stopped, `dispatch-prompt.js --role branch-reviewer --base <full SHA of git merge-base HEAD with the session's base branch> --host <claude|codex> --json`, then spawn its `call` following `notes` and `lifecycle` as in `ship.md`. Assess the findings yourself; reject one only with evidence. Fix actionable ones in one follow-up commit, re-verify, and run a fresh branch review. Findings still unresolved, or a failed review twice, stop before `finish.js`: report them.

1. `changelog-prepare.js`. If enabled: draft user-facing bullets (what a user notices; not refactors or gps bookkeeping) in the file's format and pick the bump (≥ its floor; `--reason` when higher), write them to its `payloadPath`, then `changelog-apply.js --bump <level> [--reason "…"]`. Ask nothing. A `❌` stops the finish.
2. Write the PR title's descriptive part: a short, clean one-line summary of what the session ended up doing (its resume's Problem Statement and finished tickets, not the raw text typed into `/gps start`, which may have drifted). Ask nothing.
3. `finish.js --title "<title>"`. If it stops on an issue question, ask the user "Close issue #N as well?" using the host question rule and run it again with `--close-issue` (yes) or `--keep-issue` (no), keeping `--title`.
4. Relay its output, `🧹` and `⚠️` lines included. The `🧹 Scratch:` line reports what `scratch.cleanupOnFinish` removed; each `⚠️` names a path left behind. When it lists commands to run by hand, relay them; don't run or retry them yourself.
5. If it lists `🪢 Shortcuts`, a typed finish asks once (host question rule): one Idea each, one Idea listing them all, or skip. Capture per the idea skill's `capture` reference, in the Project backlog, from the base branch checkout, not the session branch.
6. If it lists unfinished sessions, ask using the host question rule whether to switch to one; only on yes, `set-current.js <session-id> --confirmed`.

**Chained finish** (run by a full `/gps ship` or by `/gps auto`, not typed): ask nothing. If step 3 stops on the issue question, run it again with `--keep-issue` without asking; steps 5 and 6 are skipped, the shortcut list only relayed. A typed `/gps finish` asks each.

It refuses tracked leftovers without staging them: review their ownership and commit only the session's intended files. It then pushes the branch and opens (or reuses) the pull request for a GitHub session, writes INDEX.md, commits and pushes `.work/`, then switches back to the base branch. Running `/gps finish` is the go-ahead for delivery; retain any narrower user restriction on publication.

Failed delivery retains a local finish journal; fix the cause and rerun `finish.js` even if the session pointer was already cleared. Follow a reported `--commit` recovery after interrupted ticket completion. An unexpected hook commit blocks GPS pushes until the user reviews it and explicitly removes the named publication marker. Preserve user edits and native permission boundaries.

**Spec mode** (`.work/specs/` exists): before anything is committed it refuses a delta scenario that no Done ticket's Acceptance Criteria name (planned sessions) and a delta that no longer applies to the branch's living specs (a newer base was merged in). Follow the hint: name the scenario in a ticket, or `spec.js amend <capability> --from <file>` (a change to agreed behavior is one user question; a chained finish stops and reports it). Finish then merges the delta into `.work/specs/`, commits it with the `.work/` record, and INDEX.md and the PR body list the capabilities as `+A ~M -R →N`.

**Example:** `/gps finish`
