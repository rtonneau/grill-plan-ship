@../AGENTS.md

<!-- aidb:start -->
## Project memory

AIDB keeps this project's history and decisions. A session starts with its overview. Use the `aidb` tools to keep it useful:

- Call `recall` before you make or change a design choice, and before you ask why something is the way it is.
- Call `recall` with a `path` before you change a file in a way that could go against a decision about it.
- Call `record` with kind `decision` as soon as a decision is made, with the reason and what else was considered. Give the files or folders that must follow it in `paths`. If it changes an earlier decision, give that number in `replaces`.
- Record a `problem` or `question` that stays open, and `correct` it with action `resolve` once it is settled.
- Record a `session_summary` when a piece of work is done: what changed and what is left.
- Never record passwords, keys or other secrets. Put anything else that must not be saved between `<private>` and `</private>`.
<!-- aidb:end -->
