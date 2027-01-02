# Reading a session's design and plan from another tool

`status.js --json` ([STATUS-JSON.md](STATUS-JSON.md)) tells where a session stands. This command gives its texts: the design, the spec changes, the plan and the tickets, also while they are a draft that waits for the user's approval. Run it with the project root, or the worktree of the session, as the working directory:

```
node <skill>/scripts/session-texts.js --json
```

`<skill>` is the `skills/gps` directory of the gps copy the agents run, as on the [status page](STATUS-JSON.md). The command changes nothing, on disk, in git or on GitHub. It prints one JSON object on stdout. A failure, such as an unreadable `.session-config.json`, exits 1 with `❌ …` on stderr. Don't read the files under `.work/` instead: where a draft is kept and how it is written is private to gps. This page and `tests/session-texts-doc.test.js` are checked against each other.

## Is the command there?

It was added after gps 4.4.0. **With an older gps the file `<skill>/scripts/session-texts.js` does not exist.** Check for the file, and tell the user to update gps when it is missing. Don't compare `gpsVersion`, and don't read the exit code of a run without the file.

## Versions

- `schemaVersion` (integer) is **1**. It is this command's own number: it does not follow the one of `status.js` and `help.js`.
- Renaming or removing a field, or changing what it means, bumps it. Adding a field does not, so readers must ignore fields they don't know.
- `gpsVersion` is the version of the running copy, or `null`. Use it for display only.

## Fields

| Field | Type | Meaning |
|---|---|---|
| `schemaVersion`, `gpsVersion` | integer, string or null | see *Versions* |
| `sessionId` | string or null | the current session; null when there is none |
| `currentProblem` | object or null | why there is no current session: `{ code, message, hint }`, with the codes of [STATUS-JSON.md](STATUS-JSON.md). The exit code is 0 and every `state` is `none` |
| `design` | object | `{ state, text }` |
| `specChanges` | object | `{ state, capabilities }`, each capability as below |
| `plan` | object | `{ state, text }` |
| `tickets` | object | `{ state, items }`, each item `{ num, slug, text }` in execution order |
| `draft` | object or null | the one draft there can be: `{ target, fingerprint, problems }` |
| `approval` | object or null | set when the draft needs the user's approval: `{ target, question, approve }` |

`state` is one of:

- `none`: nothing is written yet. `text` is null and the list is empty.
- `draft`: written by the agent, not saved.
- `saved`: part of the session.

`text` is Markdown with its title. The text of a draft without problems is exactly the text that gets saved. Placeholders that the agent still has to fill are left out.

`num` is a string (`"01"`). It is null for a drafted ticket whose name is not valid yet; `slug` is then the whole name.

### Spec changes

They have the state of the design. `capabilities` is empty when the session changes no living spec. Each capability has:

- `name`, and `purpose` (the new purpose, or null)
- `added` and `modified`: `{ name, text }` per requirement, the text with its scenarios. A modified requirement is given in full, not as a difference.
- `removed`: `{ name, reason }`
- `renamed`: `{ from, to }`

### Draft

- `target`: `design` or `plan`. The tickets belong to the plan.
- `fingerprint`: changes whenever anything in the draft changes, also something that no text shows. Compare it, don't compute it.
- `problems`: why gps would refuse to save the draft now, as sentences. Empty when it is ready. A draft with problems is shown, but it has no `approval`.

## Approving a draft

A design needs the user's approval, except in Small work. A plan needs it only for High-risk work. gps decides that: when `approval` is null, offer no approval. A Standard plan draft is saved by `/gps ship`.

`question` is the exact text that the agent asks with its question tool, and `approve` is the exact label of the answer that approves. The question names the session, so it is the same again after a change of the draft. Only a deliberate act of the user may approve.

1. Show the texts, and keep the `fingerprint` of what you showed.
2. When the user approves, run the command again. If `fingerprint` is not the one you kept, or `approval` is null, don't approve: show the new texts.
3. **A form is open:** find the agent's question whose text equals `question`, and answer it with `approve`. Leave any other question alone.
4. **No form is open**, for example after a stopped run: send a message to an agent thread in that directory. This text names gps, the session and the draft, so that gps refuses to save anything else:

   > I approve the design of `<sessionId>`, draft `<fingerprint>`. Use the gps skill: save exactly that draft, draft the plan, and stop before shipping.

   For a plan: "I approve the plan of `<sessionId>`, draft `<fingerprint>`. Use the gps skill: save exactly that draft, and stop before shipping."

**Changes:** answer the same question with the user's comment as free text. The agent treats every answer other than `approve` as a request for changes, changes the draft and asks again. Without an open form, send: "I don't approve the design of `<sessionId>` yet. Use the gps skill: change the draft as follows and ask me again." with the comment.

**After an approval** the agent saves the draft. A design goes on with the plan and stops before `/gps ship`; a High-risk plan is saved, and the agent stops. There is one exception: **when the user started `/gps auto`, the run goes on after the approval, into the implementation.** The output does not tell you that such a run is active, so don't promise that nothing will be implemented.

A gps command that saves the waiting draft also counts as the user's approval: `/gps plan`, `/gps write` and `/gps auto` for a design, `/gps write`, `/gps ship` and `/gps auto` for a plan. Don't queue one of these on a thread as a harmless step while `approval` is set.

Decision [0029](decisions/0029-draft-before-approval.md) records why.
