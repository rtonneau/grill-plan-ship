# /gps write

**When:** a design or plan is drafted in this conversation, or its draft waits on disk. `/gps plan`, `/gps ship` and `/gps auto` run these steps first when their phase is pending.

The draft is the write payload: written first, approved when it needs to be, then saved unchanged. Put in it what was settled with the user, nothing new.

1. `write-prepare.js`. If it says nothing is pending, relay it: this command is done, and a `/gps auto` run goes on with its next step.
2. Fill its skeleton (`**Size:**` is the size stated at start) and write it to the payload path it prints; leave a draft that already waits there as it is, unless it needs a change. In spec mode the grill skeleton also has the `--- spec: <capability> ---` delta block(s) (or `**Spec:** No spec change: <reason>`, with the block deleted). On the plan phase of a GitHub project, name the `**Branch:**` after the plan yourself (e.g. `feat/dark-mode-toggle`); a worktree session's provisional branch is renamed to it unless already pushed.
3. `write-apply.js --check` writes nothing. A `❌` with a list: fix those items in the payload and run it again. When it prints a `Question:`, get the *Approval* first. Then save with `write-apply.js --draft <fingerprint>`, and relay its `✅`, `🌿` (session branch), `🗂️` (session record committed, plan phase) and `📌` (GitHub issue) lines.

## Approval

Other tools show the draft and answer this question, and find it by its text (decision 0029).

- **Ask:** the printed `Question:` word for word, alone in one question-tool call, with exactly the two printed `Answers:` as labels. Add nothing to them, not even "(Recommended)".
- **Show the draft in the question:** a host may shorten chat text written before a tool call, so the user reads the draft there. Give `Approve` the whole draft as its preview when the question tool has one (the design with its spec changes, or the plan with its tickets; copied word for word, however long, since that text is what gets saved), and in its description what the draft does, and the printed `Draft file:`. Without a preview, write the draft in the chat as well.
- **`Approve`:** save with the fingerprint of the draft you showed. After a design, go on with `references/plan.md` and stop before `/gps ship`. After a plan, stop with `Next: /gps ship`. Only a typed `/gps auto` goes on.
- **Any other answer** is a request for changes, free text included; `Request changes` alone: ask what to change. Change the payload, check it, and ask the new `Question:` with what changed in the description.
- **No open question** (e.g. after a stopped run): a message that clearly approves the draft counts. Save with the fingerprint it names, else with the one `--check` prints now.
- **A typed command** that saves a draft already waiting is its approval: `/gps plan`, `/gps write`, `/gps auto` for a design; `/gps write`, `/gps ship`, `/gps auto` for a plan. It approves nothing that is drafted after it was typed.
- `--draft` refuses a draft that changed: show the current one and ask again.

A GitHub plan in a detached linked worktree works when GPS can identify one local branch at HEAD; it records that branch as the PR base. An ambiguous Git state is refused without consuming the payload.

**Example:** `/gps write`
