---
bump: minor
floor: minor
---
- **A session's texts for other tools.** `session-texts.js --json` gives the current session's design, spec changes, plan and tickets as text, each marked `none`, `draft` or `saved`. For a draft it adds a fingerprint, any problems, and the exact approval question and answer when your approval is needed. It changes nothing and has its own `schemaVersion` (1). `docs/SESSION-TEXTS.md` describes the fields, how to approve from another tool and how to recognize an older gps.
- **The draft comes first.** The agent now writes the design to disk and checks it before it asks for your approval, and saves exactly the text you approved. The question carries the draft as a preview (where the question tool supports one) and names the file, so you can read it in full before you answer.
- **High-risk plans work the same way:** one question, saved on `Approve`, then the agent stops before `/gps ship`. Anything other than `Approve` is a request for changes.
- **Other ways to approve:** a plain message that clearly approves, or a command that saves the waiting draft (`/gps plan`, `/gps write` or `/gps auto` for a design; `/gps write`, `/gps ship` or `/gps auto` for a plan, also a High-risk one). Nothing drafted after the command was typed is approved by it.
- `write-apply.js --check` checks a draft without saving it, and `--draft <fingerprint>` refuses to save a draft that changed since you saw it.
- `/gps start` on a session with a waiting design draft goes on from that draft.
