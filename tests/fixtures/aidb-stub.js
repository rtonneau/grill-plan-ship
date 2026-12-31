// A stand-in for `aidb`, used through GPS_AIDB_BIN.
//   AIDB_STUB_LOG   file that gets one JSON line per call: { args, cwd, stdin }
//   AIDB_STUB_FAIL  exit 1 with a message on stderr: 1 for every call, else only
//                   for that command (e.g. sync)
//   AIDB_STUB_HANG  do not answer (the caller's timeout ends it)
//   AIDB_STUB_EVENTS  each `gps record` and `gps record-specs` writes a new file
//                   under .work/aidb/events/
//   AIDB_STUB_NO_SPECS  answer `gps record-specs` as aidb 0.4.0, which has no such subcommand
//   AIDB_STUB_VERSION  the version `--version` prints (default 0.5.0-stub)
// `init --repo` writes .work/aidb/format, an event file and .mcp.json naming
// aidb in its folder, as aidb does; `sync` only answers.
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
let stdin = '';
try {
  stdin = fs.readFileSync(0, 'utf-8');
} catch (_err) {
  // no stdin
}
if (process.env.AIDB_STUB_LOG) fs.appendFileSync(process.env.AIDB_STUB_LOG, `${JSON.stringify({ args, cwd: process.cwd(), stdin })}\n`);

if (process.env.AIDB_STUB_HANG) {
  setTimeout(() => {}, 60000);
} else if (process.env.AIDB_STUB_FAIL && ['1', args[0]].includes(process.env.AIDB_STUB_FAIL)) {
  process.stderr.write('aidb stub: forced failure\n');
  process.exitCode = 1;
} else if (args[0] === '--version') {
  process.stdout.write(`aidb ${process.env.AIDB_STUB_VERSION || '0.5.0-stub'}\n`);
} else if (args[1] === 'record-specs' && process.env.AIDB_STUB_NO_SPECS) {
  process.stderr.write("error: unrecognized subcommand 'record-specs'\n\n  tip: a similar subcommand exists: 'record'\n");
  process.exitCode = 2;
} else if (args[0] === 'init') {
  const dir = path.join('.work', 'aidb', 'events');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join('.work', 'aidb', 'format'), '1\n');
  fs.writeFileSync(path.join(dir, 'stubinit.jsonl'), '{"kind":"decision"}\n{"kind":"activity"}\n');
  fs.writeFileSync('.mcp.json', `${JSON.stringify({ mcpServers: { aidb: { command: 'aidb' } } })}\n`);
  process.stdout.write('Connected the project; imported 2 events\n');
} else if (args[0] === 'sync') {
  process.stdout.write('Added 3 commits\n');
} else if (args[0] === 'gps') {
  if (process.env.AIDB_STUB_EVENTS) {
    const dir = path.join('.work', 'aidb', 'events');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${Date.now()}-${process.pid}.jsonl`), `${stdin}\n`);
  }
  process.stdout.write(args[1] === 'record-specs' ? 'Stored the specs\n' : 'Recorded the step as #1\n');
}
