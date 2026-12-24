// Milestone 3: file uploads (file input, file-picker button, drop zone) and their confirmation.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileKind, planUpload } from '../src/upload.js';
import { bank, jobAnswers } from './bank.js';
import { start, until } from './helpers.js';

const SITE = 'https://careers.example.test/';
const readJson = p => readFile(p, 'utf8').then(JSON.parse);
const NAMES = { cv: 'Alex_Moreau_CV_Example.pdf', coverLetter: 'Alex_Moreau_Cover_Letter_Example.pdf', transcript: 'Alex_Moreau_Transcript.pdf' };

async function files(without = []) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'filler-files-'));
  const out = {};
  for (const [k, n] of Object.entries(NAMES)) {
    if (without.includes(k)) { out[k] = null; continue; }
    out[k] = path.join(dir, n);
    await writeFile(out[k], '%PDF-1.4 invented test file\n');
  }
  return out;
}
const run = async (name, f) => start(SITE + name, { fill: true, pack: { bank, jobAnswers, files: f,
  job: { id: 't-1', company: 'Example Co', role: 'Data Intern', location: 'Lyon', link: SITE + name, region: 'EU' } } });
const fileName = (page, sel) => page.evaluate(s => document.querySelector(s).files[0]?.name || null, sel);

test('which file a field wants: label, then name/id, then the text around it', () => {
  const k = f => fileKind(f);
  assert.equal(k({ label: 'Resume / CV' }), 'cv');
  assert.equal(k({ label: 'Lebenslauf' }), 'cv');
  assert.equal(k({ label: 'Curriculum vitae' }), 'cv');
  assert.equal(k({ label: 'Lettre de motivation' }), 'coverLetter');
  assert.equal(k({ label: 'Motivation letter' }), 'coverLetter');
  assert.equal(k({ label: 'Grades / academic record' }), 'transcript');
  assert.equal(k({ label: 'Drag and drop here', name: 'resume' }), 'cv');
  assert.equal(k({ label: 'Drop files', context: 'Transcript of records (PDF)' }), 'transcript');
  assert.equal(k({ label: 'Additional documents' }), 'additional');
  assert.equal(k({ label: 'Other attachments' }), 'additional');
  assert.equal(k({ label: 'upload file', name: 'file', id: 'upload_otherattachment_12' }), 'additional', 'LV: from the id');
  const oa = { kind: 'file', label: 'Other attachments' }, clf = { kind: 'file', label: 'Lettre de motivation' };
  assert.equal(planUpload(oa, [oa], { cv: '/x/cv.pdf', coverLetter: '/x/cl.pdf' }).file, '/x/cl.pdf');
  assert.equal(planUpload(oa, [oa, clf], { cv: '/x/cv.pdf', coverLetter: '/x/cl.pdf' }).status, 'optional', 'dedicated cover-letter field: left alone');
  assert.equal(k({ label: 'Portfolio' }), null);
  const f = { cv: '/x/cv.pdf', coverLetter: '/x/cl.pdf', transcript: null };
  const cl = { kind: 'file', label: 'Cover letter' }, add = { kind: 'file', label: 'Other relevant file' };
  assert.equal(planUpload(add, [add], f).file, '/x/cl.pdf', 'catch-all takes the cover letter when there is no cover-letter field');
  assert.equal(planUpload(add, [add, cl], f).status, 'optional', 'not when the cover letter has its own field');
  assert.equal(planUpload({ kind: 'file', label: 'Transcript', required: true }, [], f).status, 'missing');
  assert.match(planUpload({ kind: 'file', label: 'Transcript', required: true }, [], f).reason, /no transcript in the pack/);
  assert.equal(planUpload({ kind: 'file', label: 'Transcript' }, [], f).status, 'optional');
  assert.equal(planUpload({ kind: 'file', label: 'CV', accept: '.doc,.docx' }, [], f).status, 'missing', 'no PDF into a Word-only field');
  assert.equal(planUpload({ kind: 'file', label: 'CV', accept: 'application/pdf' }, [], f).action, 'upload');
  assert.equal(planUpload({ kind: 'file', label: 'CV', hasValue: true }, [], f).status, 'skipped');
});

test('drop zone, file input and file-picker button: the right file in each, confirmed, nothing else clicked', async () => {
  const f = await files();
  const t = await run('uploads', f);
  try {
    await until(() => t.ready.length >= 1, 20000, 'uploads page handled');
    const page = t.ctl.context.pages()[0];
    // Drop zone: the hidden input gets the CV; the zone's spinner finishes and shows the name.
    assert.equal(await fileName(page, '#resume'), NAMES.cv);
    assert.match(await page.innerText('#cv-name'), new RegExp(NAMES.cv));
    assert.equal(await page.getAttribute('#cv-zone', 'data-filler-status'), 'filled', 'zone outlined');
    // Visible input.
    assert.equal(await fileName(page, '#cl'), NAMES.coverLetter);
    // File-picker button.
    assert.equal(await page.evaluate(() => window.__transcript), NAMES.transcript);
    assert.equal(await page.getAttribute('#tr-btn', 'data-filler-status'), 'filled');
    // Left alone: catch-all (cover letter has its own field) and a Word-only field.
    assert.equal(await fileName(page, '#add'), null);
    assert.equal(await page.getAttribute('#add', 'data-filler-status'), 'optional');
    assert.equal(await fileName(page, '#ws'), null);
    assert.equal(await page.getAttribute('#ws', 'data-filler-status'), 'missing');
    // Only the picker button was clicked: no cloud buttons, no submit.
    assert.deepEqual(await page.evaluate(() => window.__clicks), ['tr-btn']);
    assert.equal(await page.evaluate(() => window.__submitted || false), false);

    const log = t.logs.join('\n');
    assert.match(log, new RegExp(`📎 .*→ ${NAMES.cv}`));
    assert.match(log, new RegExp(`📎 Cover letter → ${NAMES.coverLetter}`));
    assert.match(log, new RegExp(`📎 Academic transcript.* → ${NAMES.transcript}`));
    const rep = await readJson(t.pack.outputs.report);
    const up = rep.pages[0].fields.filter(x => x.source === 'file' && x.status === 'filled').map(x => x.value).sort();
    assert.deepEqual(up, [NAMES.cv, NAMES.coverLetter, NAMES.transcript].sort(), 'file names in the report');
    assert.ok(!rep.unanswered.some(u => /resume|cover|transcript|additional|word/i.test(u.question)), 'uploads are not questions');
  } finally { await t.ctl.stop('test'); }
});

test('a file missing from the pack: skipped and reported; the picker is never opened', async () => {
  const t = await run('uploads', await files(['transcript']));
  try {
    await until(() => t.ready.length >= 1, 20000, 'uploads page handled');
    const page = t.ctl.context.pages()[0];
    assert.equal(await page.evaluate(() => window.__transcript || null), null);
    assert.equal(await page.getAttribute('#tr-btn', 'data-filler-status'), 'missing');
    assert.ok(!(await page.evaluate(() => window.__clicks)).includes('tr-btn'));
    assert.match(t.logs.join('\n'), /✗ "Academic transcript.*" → no transcript in the pack/);
  } finally { await t.ctl.stop('test'); }
});

test('CV asked twice (parse, then the form) is uploaded both times; "Additional documents" takes the cover letter', async () => {
  const t = await run('uploads-extra', await files());
  try {
    await until(() => t.ready.length >= 1, 20000, 'page handled');
    const page = t.ctl.context.pages()[0];
    assert.equal(await fileName(page, '#parse'), NAMES.cv);
    assert.equal(await fileName(page, '#cv2'), NAMES.cv);
    assert.equal(await fileName(page, '#add'), NAMES.coverLetter);
    const rep = await readJson(t.pack.outputs.report);
    const st = Object.fromEntries(rep.pages[0].fields.filter(x => x.source === 'file').map(x => [x.id, x.status]));
    assert.deepEqual(st, { parse: 'filled', cv2: 'filled', add: 'filled' }, 'each confirmed on the page');
    assert.equal(await page.evaluate(() => window.__submitted || false), false);
  } finally { await t.ctl.stop('test'); }
});

test('an Upload button that opens no file picker never crashes the run (LV live run)', async () => {
  const unhandled = [];
  const onU = e => unhandled.push(e);
  process.on('unhandledRejection', onU);
  const t = await run('upload-menu', await files());
  try {
    await until(() => t.ready.length >= 1, 25000, 'page handled');
    const page = t.ctl.context.pages()[0];
    // The menu button revealed a file input: that one gets the CV.
    assert.equal(await fileName(page, '#cv-file'), NAMES.cv);
    // The button that opens nothing: red, named, the rest of the page still filled.
    assert.equal(await page.evaluate(() => window.__clOpened), true);
    assert.equal(await page.getAttribute('#cl-btn', 'data-filler-status'), 'missing');
    assert.match(t.logs.join('\n'), /✗ "Cover letter.*" → clicked "Upload cover letter" but no file picker opened: attach the Alex_Moreau_Cover_Letter_Example\.pdf yourself/);
    assert.equal(await page.inputValue('#fn'), 'Alex');
    assert.equal(await page.inputValue('#em'), 'alex.moreau@example.test');
    await new Promise(r => setTimeout(r, 6000));     // past the 5 s picker wait
    assert.deepEqual(unhandled, [], 'no unhandled rejection');
    assert.equal(page.isClosed(), false, 'the browser is still there');
    assert.equal(await page.evaluate(() => window.__submitted || false), false);
  } finally { process.off('unhandledRejection', onU); await t.ctl.stop('test'); }
});
