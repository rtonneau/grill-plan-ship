// tests/lib/aidb-specs.test.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { buildSpecsInput } = require('../../skills/gps/scripts/lib/aidb-specs');

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gps-aidb-specs-'));
const write = (rel, text) => {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), text);
};
const sessionDir = path.join(root, '.work', 'sessions', '2026-12-29__demo');
const session = { sessionDir, config: { session_id: '2026-12-29__demo' } };

// Without .work/specs/ there is nothing to send.
assert.deepStrictEqual(buildSpecsInput(root), { schemaVersion: 1, specs: [] });

// Every capability, sorted; the text is the statement and scenarios without the heading. CRLF too.
write('.work/specs/cart/spec.md', [
  '# Cart', '', '## Purpose', '', 'Shop.', '', '## Requirements', '',
  '### Requirement: Add item', 'The cart SHALL hold items.', '',
  '#### Scenario: Add', '- WHEN an item is added', '- THEN the cart holds it', '',
  '#### Scenario: Twice', '* WHEN it is added again', '* THEN it counts two', '',
].join('\r\n'));
write('.work/specs/auth/spec.md', '# Auth\n\n## Requirements\n\n### Requirement: Sign in\nIt SHALL.\n\nOver two paragraphs.\n');
// A folder without a spec.md is not a capability.
fs.mkdirSync(path.join(root, '.work', 'specs', 'empty'));

const auth = {
  capability: 'auth', title: 'Auth', purpose: '', requirements: [{ name: 'Sign in', text: 'It SHALL.\n\nOver two paragraphs.' }],
};
const cart = {
  capability: 'cart',
  title: 'Cart',
  purpose: 'Shop.',
  requirements: [{
    name: 'Add item',
    text: 'The cart SHALL hold items.\n\n#### Scenario: Add\n\n- WHEN an item is added\n- THEN the cart holds it\n\n'
      + '#### Scenario: Twice\n\n- WHEN it is added again\n- THEN it counts two',
  }],
};
assert.deepStrictEqual(buildSpecsInput(root), { schemaVersion: 1, specs: [auth, cart] });

// With a session: its id, and the renames of each capability whose delta has some.
write(path.relative(root, path.join(sessionDir, '01-grill', 'spec', 'auth.md')), '## RENAMED Requirements\n\n- FROM: Log in\n- TO: Sign in\n');
write(path.relative(root, path.join(sessionDir, '01-grill', 'spec', 'cart.md')), '## ADDED Requirements\n\n### Requirement: Add item\nIt SHALL.\n');
assert.deepStrictEqual(buildSpecsInput(root, session), {
  schemaVersion: 1,
  session: '2026-12-29__demo',
  specs: [{ ...auth, renamed: [{ from: 'Log in', to: 'Sign in' }] }, cart],
});
assert.deepStrictEqual(buildSpecsInput(root), { schemaVersion: 1, specs: [auth, cart] });

fs.rmSync(root, { recursive: true, force: true });
console.log('# aidb-specs.test.js: all assertions passed');
