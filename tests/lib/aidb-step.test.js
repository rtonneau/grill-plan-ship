// tests/lib/aidb-step.test.js
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { buildStep } = require('../../skills/gps/scripts/lib/aidb-step');
const { loadTemplate, renderTemplate } = require('../../skills/gps/scripts/lib/templates');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gps-aidb-step-'));
const sessionDir = path.join(tmp, '2026-12-29__demo');
const grillDir = path.join(sessionDir, '01-grill');
fs.mkdirSync(grillDir, { recursive: true });
const writeResume = (text) => fs.writeFileSync(path.join(grillDir, 'resume.md'), text);
const config = { session_id: '2026-12-29__demo' };
const AT = '2026-12-29T09:00:00.000Z';
const step = (event, extra = {}) => buildStep(sessionDir, config, { at: AT, event, phase: 'ship', ...extra });
const base = (event) => ({ schemaVersion: 1, session: '2026-12-29__demo', event, at: AT, phase: 'ship' });

// A plain event: the saved entry without files and backfilled.
assert.deepStrictEqual(
  step('ticket_done', { files: ['a.md'], backfilled: true, detail: { ticket: '01-a', commit: 'bc4a927' } }),
  { ...base('ticket_done'), detail: { ticket: '01-a', commit: 'bc4a927' } }
);
assert.deepStrictEqual(step('plan_started'), base('plan_started'));
// Without a session_id, the directory name is the session.
assert.strictEqual(buildStep(sessionDir, {}, { at: AT, event: 'plan_started', phase: 'plan' }).session, '2026-12-29__demo');

// An unfilled resume gives no size and no design; no deltas, no spec.
writeResume(renderTemplate(loadTemplate('01-grill-resume.md'), { 'feature-name': 'Demo', timestamp: AT }));
assert.deepStrictEqual(step('grill_written'), base('grill_written'));

// A filled resume: CRLF, and headings or fields inside a fence are text.
const resume = (size) => [
  '# Session: Dark mode', '', `**Size:** ${size}`, '', '## Architecture & Approach', '', 'Follow the system.', '',
  '```', '## Not a heading', '**Size:** Small', '```', '', '## Notes', '', 'Other.', '',
].join('\r\n');
const design = { title: 'Dark mode', reason: 'Follow the system.\n\n```\n## Not a heading\n**Size:** Small\n```' };
writeResume(resume('Standard'));
assert.deepStrictEqual(step('grill_written'), { ...base('grill_written'), size: 'Standard', design });

// Title and reason are both needed for a design.
writeResume('# Session: Dark mode\n\n## Architecture & Approach\n\n<!-- gps:fill Proposed -->\n');
assert.deepStrictEqual(step('grill_written'), base('grill_written'));
writeResume('## Architecture & Approach\n\nWhy.\n');
assert.deepStrictEqual(step('grill_written'), base('grill_written'));

// Size: the word's case is corrected, a remark stays, anything else is left out.
for (const [written, sent] of [
  ['standard', 'Standard'], ['HIGH-RISK. Both halves', 'High-risk. Both halves'], ['small (one file)', 'Small (one file)'],
  ['Medium', undefined], ['Standardish', undefined], ['Small-scale', undefined], ['', undefined],
  ['Standard <!-- gps:fill x -->', undefined],
]) {
  writeResume(resume(written));
  assert.strictEqual(step('grill_written').size, sent, JSON.stringify(written));
}

// Deltas: one entry per file on grill_written, only its own on spec_amended.
fs.mkdirSync(path.join(grillDir, 'spec'));
const delta = (name, text) => fs.writeFileSync(path.join(grillDir, 'spec', `${name}.md`), text);
delta('appearance', [
  '## ADDED Requirements', '', '### Requirement: Dark mode', 'It SHALL.', '',
  '## MODIFIED Requirements', '', '### Requirement: Contrast', 'It MUST.', '',
  '## REMOVED Requirements', '', '### Requirement: Sepia', 'Unused.', '',
  '## RENAMED Requirements', '', '- FROM: Colours', '- TO: Theme', '',
].join('\n'));
delta('billing', '## ADDED Requirements\n\n### Requirement: Invoice\nIt SHALL.\n\n### Requirement:\nNo name.\n');
const appearance = {
  capability: 'appearance', added: ['Dark mode'], modified: ['Contrast'], removed: ['Sepia'], renamed: [{ from: 'Colours', to: 'Theme' }],
};
const billing = { capability: 'billing', added: ['Invoice'], modified: [], removed: [], renamed: [] };
writeResume(resume('Standard'));
assert.deepStrictEqual(step('grill_written'), { ...base('grill_written'), size: 'Standard', design, spec: [appearance, billing] });
const detail = { capability: 'billing', replaced: false };
assert.deepStrictEqual(step('spec_amended', { detail }), { ...base('spec_amended'), detail, spec: [billing] });
// The merge step names what every delta changed, without the size and design.
assert.deepStrictEqual(step('spec_merged'), { ...base('spec_merged'), spec: [appearance, billing] });
assert.ok(!('spec' in step('plan_written')));

fs.rmSync(tmp, { recursive: true, force: true });
console.log('# aidb-step.test.js: all assertions passed');
