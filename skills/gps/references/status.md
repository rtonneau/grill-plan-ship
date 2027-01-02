# /gps status

**When:** reorienting: back on a project, after a break or lost context, after `/gps scout`. Read-only.

1. `status.js`. Relay the report as is, ending with its `Next:` line; don't work out the next command yourself.
2. If it says the current session can't be resolved, ask the user which session to use using the host question rule (one option per session), then `set-current.js <session-id> --confirmed`.
3. A saved handoff is part of the report: use its narrative (where work stopped, next step, settled decisions) to pick the work back up.
4. "Is anything waiting for my approval?": `session-texts.js` says which draft waits and the question.

**Example:** `/gps status`
