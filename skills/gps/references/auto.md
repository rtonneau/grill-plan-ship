# /gps auto [--delegate|--inline] [--headless] [--auth <subscription|api-key>] [--review] [plan|ship|finish]

**When:** you trust the direction and want the session to run from its current phase to the target (default `finish`) without stopping.

1. `auto-route.js [plan|ship|finish] [--delegate|--inline] [--headless] [--auth <mode>] [--review]` prints the steps.
2. A first step `write:grill` needs a waiting design draft or a design settled in this conversation, and `write:plan` a waiting plan draft or tickets drafted in it. If that content isn't here, stop and say so.
   Typing auto approves a draft that already waits, and nothing drafted after it: when `write-apply.js --check` prints a `Question:` for a draft written during the run, pause for the *Approval* of `references/write.md`, then go on.
3. Run each step through its references file (`write:*` → `write.md`, `plan` → `plan.md`, `ship` → `ship.md`, `finish` → `finish.md`), with these differences:
   - `plan`: ordinary tickets are covered by design approval; a High-risk plan drafted in the run keeps the approval above.
   - `ship`: a preset mode and any headless flags the route printed hold for the run.
   - `finish`: run it as a chained finish (`finish.md`), with its branch review per the route's `Branch review:` line: `requested` (typed `--review`) or `always` (a planned session) runs it, `risk` runs it for High-risk work (the resume's Size), `typed` does not. Target `ship` lists `finish` when `ship.autoFinish` is on.
4. Relay each step's output, `⚠️` lines included, except its `Next:` line, and repeat every `⚠️` in the final report. Recover per the script contract and `ship.md`; a blocked ticket or an unfixable `❌` ends the run, and you report which step stopped it. Finish runs only after a complete ship.

**Examples:** `/gps auto` · `/gps auto plan` · `/gps auto --delegate`
