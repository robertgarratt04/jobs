// Milestone 1: pack, launcher, browser, LinkedIn hand-over, login/CAPTCHA pause, never-submit guard.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPack, describePack } from '../src/pack.js';
import { isSubmitLike, safeClick, safeCheck, safeFill, Refused } from '../src/guard.js';
import { isLinkedIn, isEasyApply, EASY_APPLY_MESSAGE } from '../src/linkedin.js';
import { PAUSE_MESSAGE } from '../src/blockers.js';
import { makePack, start, until, sleep } from './helpers.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LI = 'https://www.linkedin.com/jobs/view/1/';
const SITE = 'https://careers.example.test/';

test('fill.command is executable, cds to its folder and runs src/fill.js with .last-job or an argument', async () => {
  const st = await stat(path.join(ROOT, 'fill.command'));
  assert.ok(st.mode & 0o111, 'executable bit');
  const sh = await readFile(path.join(ROOT, 'fill.command'), 'utf8');
  assert.match(sh, /cd "\$\(dirname "\$0"\)"/);
  assert.match(sh, /cat \.last-job/);
  assert.match(sh, /node src\/fill\.js .*"\$PACK"/);
  // A bad path fails cleanly through the launcher, without opening a browser.
  const r = await promisify(execFile)(path.join(ROOT, 'fill.command'), ['/nonexistent/application.json']).catch(e => e);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /Can't read \/nonexistent\/application\.json/);
});

test('reads a version 1 pack, nulls missing files and prints no answers', async () => {
  const { file } = await makePack(LI);
  const p = await readPack(file);
  assert.equal(p.job.company, 'Example Co');
  assert.equal(p.job.region, 'EU');
  assert.ok(p.files.cv.endsWith('.pdf'));
  assert.equal(p.files.transcript, null);
  assert.match(p.warnings[0], /transcript file not found/);
  const d = describePack(p);
  assert.match(d, /Answers: 1 for this job, 2 in the bank/);
  assert.doesNotMatch(d, /Alex|alex@example\.test|Invented answer/);
});

test('rejects bad packs', async () => {
  const { file } = await makePack(LI, { version: 2 });
  await assert.rejects(readPack(file), /version: 2/);
  const b = await makePack('');
  await assert.rejects(readPack(b.file), /no application link/);
  const c = await makePack(LI, { outputs: { report: 'relative.json', unanswered: '/x/u.json' } });
  await assert.rejects(readPack(c.file), /outputs\.unanswered|outputs\.report/);
  const d = await makePack(LI);
  await writeFile(d.file, '{ nope');
  await assert.rejects(readPack(d.file), /isn't valid JSON/);
});

test('submit-like detection', () => {
  for (const text of ['Submit', 'Apply now', 'Send application', 'Finish', 'Review and submit', 'Complete', 'Postuler', 'Invia candidatura', 'Bewerbung absenden'])
    assert.ok(isSubmitLike({ text }), text);
  assert.ok(isSubmitLike({ tag: 'INPUT', type: 'submit', text: 'Continue' }));
  assert.ok(isSubmitLike({ tag: 'BUTTON', type: '', inForm: true, text: 'Save' }));
  for (const text of ['Next', 'Continue', 'Upload', 'Add another', 'Select files'])
    assert.ok(!isSubmitLike({ tag: 'BUTTON', type: 'button', text }), text);
});

test('LinkedIn and Easy Apply URLs', () => {
  assert.ok(isLinkedIn('https://www.linkedin.com/jobs/view/1'));
  assert.ok(isLinkedIn('https://it.linkedin.com/jobs/view/1'));
  assert.ok(!isLinkedIn('https://notlinkedin.com/'));
  assert.ok(!isLinkedIn('https://careers.example.test/?ref=linkedin.com'));
  assert.ok(isEasyApply('https://www.linkedin.com/jobs/view/1/apply/?openSDUIApplyFlow=true'));
  assert.ok(!isEasyApply('https://www.linkedin.com/jobs/view/1/'));
  assert.ok(!isEasyApply('https://careers.example.test/apply/'));
});

test('LinkedIn hand-over: does nothing on LinkedIn, follows the user to the company site in a new tab', async () => {
  const t = await start(LI);
  try {
    const li = t.ctl.context.pages()[0];
    await until(() => li.url().includes('linkedin.com/jobs/view/1'), 8000, 'LinkedIn page');
    await sleep(1200);
    assert.deepEqual(t.ready, [], 'no page handling on LinkedIn');
    // The user clicks Apply (the test plays the user).
    const [tab] = await Promise.all([t.ctl.context.waitForEvent('page'), li.click('#apply')]);
    await until(() => t.ready.includes(SITE + 'form'), 8000, 'company page handled');
    assert.ok(t.logs.some(l => l === 'Following you to careers.example.test'));
    assert.equal(await li.evaluate(() => window.__touched || false), false, 'LinkedIn untouched');
    assert.equal(await li.inputValue('#li-search'), '');
    assert.ok(!t.ready.some(u => u.includes('linkedin')));
    assert.equal(tab.url(), SITE + 'form');
  } finally { await t.ctl.stop('test'); }
});

test('Easy Apply: prints the hand-off message and stops', async () => {
  const t = await start(LI);
  const li = t.ctl.context.pages()[0];
  await until(() => li.url().includes('linkedin.com/jobs/view/1'), 8000, 'LinkedIn page');
  await li.click('#easy');
  const r = await t.ctl.done;
  assert.equal(r.reason, 'easy-apply');
  assert.ok(t.logs.includes(EASY_APPLY_MESSAGE));
  assert.deepEqual(t.ready, []);
});

test('CAPTCHA: pauses until the user presses Enter, then carries on; touches nothing in the widget', async () => {
  let release;
  const entered = new Promise(r => { release = r; });
  const asked = [];
  const t = await start(SITE + 'captcha', { waitForUser: async m => { asked.push(m); await entered; } });
  try {
    await until(() => asked.length === 1, 8000, 'pause');
    assert.equal(asked[0], PAUSE_MESSAGE);
    assert.ok(t.logs.some(l => /needs a CAPTCHA/.test(l)));
    await sleep(800);
    assert.deepEqual(t.ready, [], 'page not handled while paused');
    release();
    await until(() => t.ready.length === 1, 8000, 'handled after Enter');
    assert.equal(asked.length, 1, 'does not pause again for the same CAPTCHA');
    const frameReqs = t.requested().filter(u => u.includes('/recaptcha/'));
    assert.ok(frameReqs.every(u => u.includes('anchor?k=test')), 'only the page\'s own CAPTCHA frame load');
  } finally { await t.ctl.stop('test'); }
});

test('invisible reCAPTCHA badge does not pause', async () => {
  const t = await start(SITE + 'captcha-badge');
  try {
    await until(() => t.ready.length === 1, 8000, 'page handled');
    assert.deepEqual(t.pauses, []);
  } finally { await t.ctl.stop('test'); }
});

test('login: pauses on a password field and never types into it', async () => {
  const t = await start(SITE + 'login');
  try {
    await until(() => t.pauses.length === 1, 8000, 'pause');
    assert.ok(t.logs.some(l => /needs a login/.test(l)));
    const page = t.ctl.context.pages()[0];
    assert.equal(await page.inputValue('input[type=password]'), '');
    assert.equal(await page.inputValue('input[name=email]'), '');
  } finally { await t.ctl.stop('test'); }
});

test('never-submit guard: refuses submit-like clicks and terms boxes; nothing submits', async () => {
  const t = await start(SITE + 'form');
  try {
    await until(() => t.ready.length === 1, 8000, 'page handled');
    const page = t.ctl.context.pages()[0];
    for (const id of ['apply', 'send', 'finish', 'review', 'go', 'plain', 'submit'])
      await assert.rejects(safeClick(page.locator('#' + id)), Refused, id);
    await safeClick(page.locator('#next'));
    await assert.rejects(safeCheck(page.locator('#terms')), Refused);
    await safeCheck(page.locator('#news'));
    await safeFill(page.locator('input[name=first_name]'), 'Alex');
    assert.deepEqual(await page.evaluate(() => window.__clicks), ['next', 'news']);
    assert.equal(await page.evaluate(() => window.__submitted || false), false);
    assert.equal(await page.isChecked('#terms'), false);

    // Second layer, in the page: while the tool acts, a click that slipped past is cancelled.
    await page.evaluate(() => { document.documentElement.dataset.fillerActing = '1'; });
    await page.click('#submit');
    await page.evaluate(() => document.getElementById('f').requestSubmit());
    await page.focus('input[name=email]'); await page.keyboard.press('Enter');
    await page.evaluate(() => { delete document.documentElement.dataset.fillerActing; });
    assert.equal(await page.evaluate(() => window.__submitted || false), false);
    assert.ok(await page.evaluate(() => window.__fillerBlocked) >= 3);
    assert.equal(page.url(), SITE + 'form');

    // The user's own click (flag off) still works.
    await page.click('#submit');
    assert.equal(await page.evaluate(() => window.__submitted), true);
  } finally { await t.ctl.stop('test'); }
});

test('multi-step SPA: each step is handled once as the user clicks Next', async () => {
  const t = await start(SITE + 'multistep');
  try {
    await until(() => t.ready.length === 1, 8000, 'step 1');
    const page = t.ctl.context.pages()[0];
    await page.click('#next');                          // the user
    await until(() => t.ready.length === 2, 8000, 'step 2');
    assert.match(t.ready[1], /\?step=1$/);
    await page.click('#next');
    await until(() => t.ready.length === 3, 8000, 'step 3');
    await sleep(1500);
    assert.equal(t.ready.length, 3, 'no repeat runs for an unchanged step');
  } finally { await t.ctl.stop('test'); }
});

test('closing the browser writes the reports to the pack\'s outputs only', async () => {
  const t = await start(SITE + 'form');
  await until(() => t.ready.length === 1, 8000, 'page handled');
  await t.ctl.context.close();
  const r = await t.ctl.done;
  assert.equal(r.reason, 'browser closed');
  assert.equal(r.wrote, true);
  const rep = JSON.parse(await readFile(t.pack.outputs.report, 'utf8'));
  assert.equal(rep.pages.length, 1);
  assert.equal(rep.endedBy, 'browser closed');
  assert.deepEqual(JSON.parse(await readFile(t.pack.outputs.unanswered, 'utf8')), []);
});
