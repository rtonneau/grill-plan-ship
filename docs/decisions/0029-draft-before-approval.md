# 0029: The draft is on disk before the user approves it, and other tools can read it

_Recorded 2027-01-02. Amends [0013](0013-work-size-sets-the-process.md): the gates stay, what counts as approval is settled here._

## Context

A design existed only in the conversation until the user approved it; the payload was written afterwards. A tool that shows a session had nothing to show while the design waited, could not tell the approval question from any other, and `status.js --json` has no texts. What was saved was also a transcription made after the approval, so nothing tied it to what the user had read.

## Decision

- **Draft first.** The agent writes the payload, runs `write-apply.js --check` (every check of a save, nothing written), and then asks. A plan draft is always written, also when the plan check is off.
- **One exact question.** `lib/draft.js` decides whether a draft needs approval (a design except in Small work, a plan for High-risk work, and any draft whose size cannot be read) and words the question and its two answers. `--check` prints them and the agent copies them, so a tool finds the form by comparing text. The question names the session, which makes it unique without a code in every question.
- **The question carries the draft.** In live Claude Code runs, text written just before a tool call reached the output stream only as a one-line summary, so "show the design, then ask" showed nothing. The `Approve` option therefore has the whole draft as its preview, where the question tool has one, and the draft file in its description. The question and the labels stay as printed.
- **Save what was approved.** Each draft has a fingerprint over all its bytes, its session and its phase. `write-apply.js --draft <fingerprint>` writes nothing when the draft is another one.
- **A contract for the texts.** `session-texts.js --json` gives the design, spec changes, plan and tickets as none, draft or saved, with the fingerprint and the approval ([SESSION-TEXTS.md](../SESSION-TEXTS.md)). It has its own `schemaVersion`, starting at 1, and writes nothing. A draft that cannot be saved is shown with its problems and without an approval.
- **Three ways to approve:** the answer `Approve`, a plain message that clearly approves, and a typed command that saves the waiting draft. The last one also holds for a High-risk plan. None approves something that is drafted later.
- **An approval stops before `/gps ship`**, except in a run the user started with `/gps auto`, which goes on.

## Alternatives rejected

- **Let tools read `.write-payload.md`:** its separators and place are private, and every reader would copy the rules of the gates.
- **Add the texts to `status.js --json`:** every poll for the status would carry all the texts, and an older gps could not be told apart by a missing command.
- **Share the schema number of `status.js`:** a breaking change in one command would stop strict readers of the other.
- **Put the fingerprint in the question:** it ties the form to one draft, but the user would read a code in every question. The comparison before approving and `--draft` do the same work.
- **Ask again after a typed command:** stricter for High-risk plans, but the user who types `/gps ship` while the plan waits has said what they want.
- **A script that approves for another tool:** a second channel next to the agent's own question, and the agent would not know about it.

## Consequences

- An agent that words the question in its own way breaks the match; tools then fall back to a message. Tests cover what the scripts print and what the references say, not what an agent does; `docs/COMPATIBILITY.md` records the live runs.
- A tool that queues `/gps ship` or `/gps auto` while a draft waits approves it.
- The wording of the question and the labels is part of the contract: tools read them from the JSON, never hard-code them.
- A draft can sit on disk, and be committed with `.work/`, before anyone approved it. `session-texts.js` marks it as a draft.
