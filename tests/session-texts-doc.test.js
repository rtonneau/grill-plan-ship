// tests/session-texts-doc.test.js — docs/SESSION-TEXTS.md names what session-texts.js prints.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const h = require('./helpers');
const { SESSION_TEXTS_SCHEMA } = require('../skills/gps/scripts/lib/session-texts');

const doc = fs.readFileSync(path.join(__dirname, '..', 'docs', 'SESSION-TEXTS.md'), 'utf-8');
const codeSpans = [...doc.matchAll(/`([^`\n]+)`/g)].map((m) => m[1]);
const named = (word) => codeSpans.some((span) => new RegExp(`(^|[^\\w-])${word}($|[^\\w-])`).test(span));

function collectKeys(value, out = new Set()) {
  if (Array.isArray(value)) value.forEach((item) => collectKeys(item, out));
  else if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) { out.add(key); collectKeys(child, out); }
  }
  return out;
}

// A design draft with every kind of spec change, then a High-risk plan draft with a ticket.
const requirement = (name) => `### Requirement: ${name}\nIt SHALL work.\n\n#### Scenario: ${name} works\n- WHEN used\n- THEN it works\n`;
const root = h.gitProject('gps-texts-doc-');
fs.mkdirSync(path.join(root, '.work', 'specs', 'auth'), { recursive: true });
fs.writeFileSync(path.join(root, '.work', 'specs', 'auth', 'spec.md'),
  `# Auth\n\n## Purpose\n\nSign in.\n\n## Requirements\n\n${['One', 'Two', 'Three'].map(requirement).join('\n')}`);
h.ok(root, 'start.js', ['doc']);
const prep = h.json(root, 'write-prepare.js');
fs.writeFileSync(prep.payloadPath, `**Size:** High-risk\n\n${prep.sections.map((s) => `## ${s}\n\n${s}.\n`).join('\n')}
--- spec: auth ---
## RENAMED Requirements

- FROM: One
- TO: Uno

## REMOVED Requirements

### Requirement: Two
Not needed.

## MODIFIED Requirements

${requirement('Three')}
## ADDED Requirements

${requirement('Four')}`);
const design = h.json(root, 'session-texts.js');
assert.deepStrictEqual(design.draft.problems, []);
const [auth] = design.specChanges.capabilities;
for (const kind of ['added', 'modified', 'removed', 'renamed']) assert.strictEqual(auth[kind].length, 1, `fixture covers ${kind}`);
h.ok(root, 'write-apply.js');
h.ok(root, 'plan.js');
const planPrep = h.json(root, 'write-prepare.js');
fs.writeFileSync(planPrep.payloadPath, h.planPayload(planPrep, [{ slug: 'a' }]));
const plan = h.json(root, 'session-texts.js');
assert.ok(plan.approval && plan.tickets.items.length === 1, 'fixture covers a plan');
const none = h.json(h.tempProject(), 'session-texts.js');

const keys = [design, plan, none].reduce((set, data) => collectKeys(data, set), new Set());
assert.deepStrictEqual([...keys].filter((key) => !named(key)), [], 'fields missing from docs/SESSION-TEXTS.md');
for (const word of ['none', 'draft', 'saved', 'design', 'plan']) assert.ok(named(word), `${word} is documented`);
// The field table names no field that the output lacks.
const table = doc.slice(doc.indexOf('## Fields'), doc.indexOf('`state` is one of'));
const rows = [...table.matchAll(/^\| (`[^|]+) \|/gm)].flatMap((m) => [...m[1].matchAll(/`(\w+)`/g)].map((x) => x[1]));
assert.deepStrictEqual(rows.sort(), Object.keys(design).sort());

assert.match(doc, new RegExp(`\`schemaVersion\` \\(integer\\) is \\*\\*${SESSION_TEXTS_SCHEMA}\\*\\*`));
assert.strictEqual(design.schemaVersion, SESSION_TEXTS_SCHEMA);
assert.match(doc, /With an older gps the file `<skill>\/scripts\/session-texts\.js` does not exist/);
assert.match(doc, /`\/gps auto`, the run goes on after the approval, into the implementation/);
assert.ok(fs.readFileSync(path.join(__dirname, '..', 'docs', 'STATUS-JSON.md'), 'utf-8').includes('(SESSION-TEXTS.md)'));

h.done('session-texts-doc.test.js');
