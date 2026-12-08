// tests/nightly-workflow.test.js
//
// Text-level facts of .github/workflows/nightly.yml and test.yml: the
// schedule, the issue permission and label, the fuzz seed, and that
// workflow_dispatch inputs never reach a shell through ${{ inputs.* }}.

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const nightly = fs.readFileSync(path.join(root, '.github', 'workflows', 'nightly.yml'), 'utf-8');
const testYml = fs.readFileSync(path.join(root, '.github', 'workflows', 'test.yml'), 'utf-8');

assert.match(nightly, /^ {2}schedule:/m);
assert.match(nightly, /^ {2}workflow_dispatch:/m);
assert.match(nightly, /issues: write/);
assert.match(nightly, /nightly-failure/);
assert.match(nightly, /GPS_FUZZ_SEED/);
assert.match(nightly, /GPS_FUZZ_RUNS/);
assert.match(nightly, /if: always\(\)/);
assert.match(nightly, /GITHUB_TOKEN/);

// No ${{ inputs.* }} inside a run: block (inputs reach shell through env: only).
const lines = nightly.split('\n');
for (let i = 0; i < lines.length; i++) {
  const m = lines[i].match(/^(\s*)(?:- )?run:\s*(.*)$/);
  if (!m) continue;
  const indent = m[1].length;
  const block = [m[2]];
  if (m[2] === '|' || m[2] === '>') {
    for (let j = i + 1; j < lines.length; j++) {
      const lead = lines[j].match(/^(\s*)/)[1].length;
      if (lines[j].trim() !== '' && lead <= indent) break;
      block.push(lines[j]);
    }
  }
  assert.ok(!/\$\{\{\s*(github\.event\.)?inputs\./.test(block.join('\n')), `run block at line ${i + 1} uses an input expression`);
}

// The syntax-check loops cover the fuzz helpers.
assert.match(nightly, /tests\/fuzz\/\*\.js/);
assert.match(testYml, /tests\/fuzz\/\*\.js/);

console.log('nightly-workflow: ok');
