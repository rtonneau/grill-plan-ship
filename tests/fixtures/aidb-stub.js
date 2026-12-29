// A stand-in for `aidb`, used through GPS_AIDB_BIN.
//   AIDB_STUB_LOG   file that gets one JSON line per call: { args, cwd, stdin }
//   AIDB_STUB_FAIL  exit 1 with a message on stderr
//   AIDB_STUB_HANG  do not answer (the caller's timeout ends it)
const fs = require('fs');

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
} else if (process.env.AIDB_STUB_FAIL) {
  process.stderr.write('aidb stub: forced failure\n');
  process.exitCode = 1;
} else if (args[0] === '--version') {
  process.stdout.write('aidb 0.0.0-stub\n');
} else if (args[0] === 'gps') {
  process.stdout.write('Recorded the step as #1\n');
}
