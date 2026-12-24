// Fixes from the live run on Acme (SAP SuccessFactors, career5.successfactors.eu).
// Pages: test/fixtures/sf-signup.html then sf-apply.html, built like the live ones (invented data).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { confirmOf } from '../src/fillpage.js';
import { missingCv, noCvMessage, readPack } from '../src/pack.js';
import { SIGNUP_MESSAGE, PAUSE_MESSAGE } from '../src/blockers.js';
import { DEVICE_ITEM, PARSE_DIALOG, DECLINE, isSuccessFactors } from '../src/adapters/successfactors.js';
import { bank as base, jobAnswers, EDU } from './bank.js';
import { makePack, start, until } from './helpers.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://careers.example.test/';
const run = (cmd, args) => new Promise(res => {
  const p = spawn(cmd, args, { cwd: ROOT, env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: '/nonexistent-so-a-browser-cannot-start' } });
  let out = '';
  p.stdout.on('data', d => { out += d; }); p.stderr.on('data', d => { out += d; });
  const t0 = Date.now();
  p.on('close', code => res({ code, out, ms: Date.now() - t0 }));
});

test('no tailored CV: fill.command stops before the browser, with the JOBS hint', async () => {
  assert.equal(noCvMessage('Acme'), 'No tailored CV for Acme yet. Make the CV (and letter) in JOBS first.');
  for (const files of [{ cv: null, coverLetter: null, transcript: null }, { cv: '/nonexistent/Alex_Moreau_CV_Acme.pdf', coverLetter: null, transcript: null }]) {
    const { file } = await makePack(SITE + 'sf-apply', { job: { id: 't-sf', company: 'Acme', role: 'Data Intern', location: 'Milan', link: SITE + 'sf-apply', region: 'EU' }, files });
    const pack = await readPack(file);
    assert.equal(missingCv(pack), noCvMessage('Acme'), 'a CV path that does not exist counts as none');
    // The browser can't start in this environment: reaching it would fail differently.
    const r = await run('./fill.command', [file]);
    assert.equal(r.code, 1);
    assert.match(r.out, /No tailored CV for Acme yet\. Make the CV \(and letter\) in JOBS first\./);
    assert.doesNotMatch(r.out, /Opening|Filling each page|browserType/i);
  }
});

test('confirmation fields are recognised; password boxes never', () => {
  assert.deepEqual(confirmOf({ kind: 'text', label: 'Retype Email *' }), { base: 'Email' });
  assert.deepEqual(confirmOf({ kind: 'text', label: 'Confirm Email Address' }), { base: 'Email Address' });
  assert.deepEqual(confirmOf({ kind: 'text', label: 'Email (again)' }), { base: 'Email' });
  assert.equal(confirmOf({ kind: 'text', label: 'Confirm Password', type: 'password' }), null);
  assert.equal(confirmOf({ kind: 'text', label: 'Retype Password' }), null);
  assert.equal(confirmOf({ kind: 'text', label: 'Confirmation code' }), null);
  assert.equal(confirmOf({ kind: 'text', label: 'Confirm that the information above is true' }), null);
});

test('SuccessFactors menu and parse dialog words', () => {
  assert.equal(isSuccessFactors('https://career5.successfactors.eu/careers?company=acme'), true);
  for (const t of ['Upload from my device', 'From computer', 'Browse']) assert.match(t, DEVICE_ITEM);
  for (const t of ['Import from LinkedIn', 'Dropbox']) assert.doesNotMatch(t, DEVICE_ITEM);
  assert.match('Would you like to parse your resume to auto-fill your profile?', PARSE_DIALOG);
  for (const t of ['No, thanks', "Don't Parse", 'Skip', 'Cancel']) assert.match(t, DECLINE);
  for (const t of ['Parse Resume', 'Yes', 'Continue']) assert.doesNotMatch(t, DECLINE);
});

// The real page (sf-apply.html, built from Acme's live snapshot): CV tiles, email, retype email, password
// and the questions on ONE page. Everything but the passwords is filled first, then the user creates the account.
const PACK = (files, page = 'sf-apply') => ({ bank: [...EDU, ...base], jobAnswers, files, job: { id: 't-sf', company: 'Acme', role: 'Data Intern', location: 'Milan, Italy', link: SITE + page, region: 'EU' } });
async function pdfs() {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'filler-sf-'));
  const files = { cv: path.join(dir, 'Test_Person_CV_Acme.pdf'), coverLetter: path.join(dir, 'Test_Person_Cover_Letter_Acme.pdf'), transcript: null };
  for (const f of [files.cv, files.coverLetter]) await writeFile(f, '%PDF-1.4 test\n');
  return files;
}

test('SuccessFactors (real page): tiles uploaded and fields filled before the account pause', async () => {
  const asked = [], logsAtPause = [];
  let t;
  t = await start(SITE + 'sf-apply', { fill: true, pack: PACK(await pdfs()),
    waitForUser: async m => { asked.push(m); logsAtPause.push(...t.logs); } });
  try {
    await until(() => asked.length === 1, 60000, 'pause');
    const page = t.ctl.context.pages()[0];
    assert.equal(asked[0], SIGNUP_MESSAGE);
    // Before the pause: both tiles, by their real ids.
    assert.ok(logsAtPause.some(l => /📎 .*→ Test_Person_CV_Acme\.pdf/.test(l)), logsAtPause.join('\n'));
    assert.ok(logsAtPause.some(l => /📎 .*→ Test_Person_Cover_Letter_Acme\.pdf/.test(l)));
    assert.equal(await page.textContent('[id="58:_attachDownloadLabelLink"]'), 'Test_Person_CV_Acme.pdf');
    assert.equal(await page.textContent('[id="60:_attachDownloadLabelLink"]'), 'Test_Person_Cover_Letter_Acme.pdf');
    // Email and Retype Email exactly the same, filled once; passwords untouched.
    assert.equal(await page.inputValue('#fbclc_userName'), 'alex.moreau@example.test');
    assert.equal(await page.inputValue('#fbclc_emailConf'), 'alex.moreau@example.test');
    for (const id of ['#fbclc_pwd', '#fbclc_pwdConf']) assert.equal(await page.inputValue(id), '', id);
    assert.equal(await page.inputValue('#fbclc_fName'), 'Alex');
    assert.equal(logsAtPause.filter(l => /Retype Email/.test(l)).length, 1, 'Retype Email logged once');
    assert.ok(t.logs.findIndex(l => /📎/.test(l)) < t.logs.findIndex(l => /asks for an account/.test(l)));
    assert.equal(await page.evaluate(() => !!window.__submitted), false);
  } finally { await t.ctl.stop('test'); }
});

test('a + tile with a source menu: "upload from device", résumé parsing declined', async () => {
  const t = await start(SITE + 'parse-offer', { fill: true, pack: PACK(await pdfs(), 'parse-offer') });
  try {
    await until(() => t.ready.length >= 1, 30000, 'page filled');
    const page = t.ctl.context.pages()[0];
    assert.equal(await page.evaluate(() => window.__parsed), false);
    assert.equal(await page.evaluate(() => window.__declined), true);
    assert.deepEqual(await page.$$eval('.tile .fname', es => es.map(e => e.textContent)), ['Test_Person_CV_Acme.pdf', 'Test_Person_Cover_Letter_Acme.pdf']);
    assert.equal(await page.inputValue('#fn'), 'Alex', 'not overwritten by parsing');
    assert.equal(await page.inputValue('#em2'), await page.inputValue('#em'));
    const rep = JSON.parse(await readFile(t.pack.outputs.report, 'utf8'));
    const f = rep.pages.flatMap(p => p.fields).find(x => /Confirm Email Address/.test(x.label || ''));
    assert.deepEqual([f.status, f.source], ['filled', 'copy']);
    assert.ok(t.logs.some(l => /📎 .*Test_Person_CV_Acme\.pdf \(declined parsing \("No, thanks"\)\)/.test(l)), t.logs.join('\n'));
  } finally { await t.ctl.stop('test'); }
});

test('typed values are read back: a stray character is retyped once, then marked red', async () => {
  const t = await start(SITE + 'stray', { fill: true, pack: { bank: [...base, { section: 'Contact', question: 'City', answer: 'Lyon' }], jobAnswers } });
  try {
    await until(() => t.ready.length >= 1, 15000, 'page filled');
    const page = t.ctl.context.pages()[0];
    assert.equal(await page.inputValue('#a'), 'alex.moreau@example.test', 'fixed by the retype');
    const rep = JSON.parse(await readFile(t.pack.outputs.report, 'utf8'));
    const fs = rep.pages.flatMap(p => p.fields);
    assert.equal(fs.find(x => /Email/.test(x.label)).status, 'filled');
    const city = fs.find(x => /City/.test(x.label));
    assert.equal(city.status, 'missing');
    assert.match(city.reason, /typed "Lyon" twice but the box shows ".*<.*": fix it/);
  } finally { await t.ctl.stop('test'); }
});

test('live snapshot: upload wording without an upload field saves the page, email and phone masked', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'filler-live-'));
  const t = await start(SITE + 'upload-words', { fill: true, liveSnapshots: true, liveDir: dir, pack: PACK(await pdfs(), 'upload-words') });
  try {
    await until(() => t.logs.some(l => /📸/.test(l)), 15000, 'snapshot');
    const file = path.join(dir, `careers.example.test-${new Date().toISOString().slice(0, 10)}.html`);
    const html = await readFile(file, 'utf8');
    assert.match(html, /Upload a CV/);
    assert.doesNotMatch(html, /recruiting\.team@example\.test|1234 5678|alex\.moreau|<script/);
    assert.match(html, /\[email\]/);
    // The user's answers and file names are masked too; a script file shown in a frame isn't saved.
    assert.doesNotMatch(html, /Alex|Moreau|University of Lyon|Test_Person/);
    assert.match(html, /\[answer\]/);
    assert.doesNotMatch(html, /<!-- frame:.*\.js/);
    assert.doesNotMatch(html, /value="Alex"/, 'typed values are not saved');
  } finally { await t.ctl.stop('test'); }
});
