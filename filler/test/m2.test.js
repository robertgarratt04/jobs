// Milestone 2: generic collector, bank matching, choices, consents, highlights, panel, reports, --snapshot.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdtemp, access } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { bank, jobAnswers } from './bank.js';
import { start, until } from './helpers.js';
import { takeSnapshot, writeSnapshot } from '../src/snapshot.js';
import { parseArgs } from '../src/fill.js';

const LI = 'https://www.linkedin.com/jobs/view/1/';
const SITE = 'https://careers.example.test/';
const job = (link, extra = {}) => ({ id: 't-1', company: 'Example Co', role: 'Data Intern', location: 'Lyon', link, region: 'EU', ...extra });
const fillRun = (url, jobExtra = {}, opts = {}) =>
  start(url, { fill: true, pack: { bank, jobAnswers, job: job(jobExtra.link ?? url, jobExtra) }, ...opts });
const readJson = p => readFile(p, 'utf8').then(JSON.parse);

test('generic form (EU): fills from the bank and job answers, leaves the rest, never submits', async () => {
  const t = await fillRun(SITE + 'generic');
  try {
    await until(() => t.ready.length === 1, 10000, 'page filled');
    const page = t.ctl.context.pages()[0];
    const v = sel => page.inputValue(sel);
    assert.equal(await v('#fn'), 'Alex');
    assert.equal(await v('#ln'), 'Moreau', 'CV-parser surname replaced');
    assert.equal(await v('#em'), 'alex.moreau@example.test', 'note stripped, address only');
    assert.equal(await v('#ph'), '+33 6 12 34 56 78', 'note stripped, international format (no code select)');
    assert.equal(await v('#sd'), '2027-02-01');
    assert.equal(await v('#hear'), 'LinkedIn', 'text box: the first answer, without its note or fallback rule');
    for (const id of ['#mn', '#ec', '#sal', '#np', '#chal']) assert.equal(await v(id), '', id + ' left empty');
    assert.equal(await v('#city'), 'Paris', 'pre-filled value kept');
    assert.equal(await v('#visa'), 'n');
    assert.equal(await v('#country'), 'France');
    assert.equal(await v('#gender'), '', 'voluntary question blank on EU form');
    assert.equal(await page.isChecked('input[name=auth][value="1"]'), true);
    assert.equal(await page.isChecked('input[name=permit][value="1"]'), true, 'negated question answered Yes');
    assert.equal((await page.innerText('#deg')).trim(), "Master's", 'custom dropdown');
    assert.equal(await v('#why'), 'Invented answer about Example Co.');
    assert.equal(await page.isChecked('#alerts'), false, 'marketing unticked');
    assert.equal(await page.isChecked('#gdpr'), true, 'consent from the Consents section');
    assert.equal(await page.isChecked('#accurate'), true, 'attestation from the Consents section');
    assert.equal(await page.isChecked('#share'), false, 'consent not in the sheet stays unticked');
    assert.equal(await v('input[name=q]'), '', 'site search ignored');
    assert.equal(await page.evaluate(() => window.__submitted || false), false);
    const clicks = await page.evaluate(() => window.__clicks);
    assert.deepEqual([...clicks].sort(), ['accurate', 'alerts', 'deg', 'gdpr'], 'only boxes it was allowed to change, and the dropdown');

    // Highlights and panel.
    const st = sel => page.getAttribute(sel, 'data-filler-status');
    assert.equal(await st('#fn'), 'filled');
    assert.equal(await st('#ln'), 'check');
    assert.equal(await st('#mn'), 'optional', 'optional and not in bank: grey, not red');
    assert.equal(await st('#chal'), 'optional');
    assert.equal(await st('#gender'), 'seen');
    assert.match(await page.innerText('#filler-panel'), /need you/);
    await page.click('#filler-panel button');
    assert.equal(await page.locator('#filler-panel').count(), 0, 'panel can be removed');

    // Terminal.
    const log = t.logs.join('\n');
    assert.match(log, /✓ First name → Alex/);
    assert.match(log, /\? Last name → "Moreau" \(1\.00, check: replaced the site's parsed value\)/);
    assert.match(log, /– Middle name → optional, not in bank: left empty/);
    assert.match(log, /☑ Ticked: I consent to Example Co processing my personal data/);
    assert.match(log, /☑ Ticked: I confirm the information/);
    assert.doesNotMatch(log, /☑ Ticked: (I agree to share|Send me job alerts)/);

    // Reports, written during the run.
    const rep = await readJson(t.pack.outputs.report);
    assert.equal(rep.jobId, 't-1');
    assert.equal(rep.discoveredApplyUrl, SITE + 'generic');
    assert.deepEqual(rep.ticked.map(x => x.label).sort(), [
      'I confirm the information I provided is accurate and complete',
      'I consent to Example Co processing my personal data for recruitment purposes']);
    const f = Object.fromEntries(rep.pages[0].fields.map(x => [x.label, x]));
    assert.equal(f['First name'].source, 'bank');
    assert.equal(f['First name'].status, 'filled');
    assert.ok(f['First name'].score >= 0.85);
    assert.equal(f['Why Example Co?'].source, 'jobAnswer');
    assert.equal(f['Salary expectations'].status, 'blank');
    const un = await readJson(t.pack.outputs.unanswered);
    const qs = un.map(u => u.question);
    for (const q of ['Middle name', 'Emergency contact phone', 'Notice period', 'Tell us about a challenge you overcame', 'I agree to share my profile with partner companies'])
      assert.ok(qs.includes(q), q);
    for (const q of ['Gender', 'Salary expectations', 'First name']) assert.ok(!qs.includes(q), q);
    assert.ok(un.every(u => u.page === SITE + 'generic'));
    const raw = await readFile(t.pack.outputs.report, 'utf8');
    assert.doesNotMatch(raw, /SECRET-TOKEN|authenticity_token/);
  } finally { await t.ctl.stop('test'); }
});

test('generic form (US): US answers and self-identification from the bank', async () => {
  const t = await fillRun(SITE + 'generic', { region: 'US', location: 'New York' });
  try {
    await until(() => t.ready.length === 1, 10000, 'page filled');
    const page = t.ctl.context.pages()[0];
    assert.equal(await page.inputValue('#country'), 'United States');
    assert.equal(await page.inputValue('#gender'), 'Prefer not to say');
  } finally { await t.ctl.stop('test'); }
});

test('account creation: Terms & Conditions never ticked, even if the sheet says tick', async () => {
  const t = await fillRun(SITE + 'account');
  try {
    await until(() => t.ready.length === 1, 10000, 'page filled');
    const page = t.ctl.context.pages()[0];
    assert.equal(await page.isChecked('#tc'), false);
    assert.equal(await page.isChecked('#gdpr'), true);
    assert.match(t.logs.join('\n'), /✗ "I accept the Terms and Conditions" → Terms & Conditions \/ Terms of Use: you decide/);
    const rep = await readJson(t.pack.outputs.report);
    assert.deepEqual(rep.ticked.map(x => x.label), ['I consent to the processing of my personal data for recruitment purposes']);
  } finally { await t.ctl.stop('test'); }
});

test('LinkedIn → company site: discoveredApplyUrl written as soon as the user lands there', async () => {
  const t = await fillRun(LI);
  try {
    const li = t.ctl.context.pages()[0];
    await until(() => li.url().includes('linkedin.com/jobs/view/1'), 8000, 'LinkedIn page');
    await Promise.all([t.ctl.context.waitForEvent('page'), li.click('#apply2')]);   // the user clicks
    await until(async () => (await readJson(t.pack.outputs.report).catch(() => ({}))).discoveredApplyUrl, 8000, 'report written mid-run');
    const rep = await readJson(t.pack.outputs.report);
    assert.equal(rep.jobId, 't-1');
    assert.equal(rep.discoveredApplyUrl, SITE + 'posting');
    assert.equal(rep.endedAt, null, 'run still going');
    assert.ok(t.logs.includes(`Company application page: ${SITE}posting (JOBS will save it as the Application link)`));
  } finally { await t.ctl.stop('test'); }
});

test('applyUrl in the pack: starts on the company page and never opens LinkedIn', async () => {
  const t = await fillRun(SITE + 'generic', { link: LI, applyUrl: SITE + 'generic' });
  try {
    await until(() => t.ready.length === 1, 10000, 'page filled');
    assert.equal(t.ctl.context.pages()[0].url(), SITE + 'generic');
    assert.ok(!t.requested().some(u => u.includes('linkedin.com')));
    assert.ok(!t.logs.some(l => l.startsWith('Company application page')), 'known link is not announced again');
  } finally { await t.ctl.stop('test'); }
});

test('multi-step form: each new step is filled as it appears', async () => {
  const t = await fillRun(SITE + 'multistep');
  try {
    await until(() => t.ready.length === 1, 10000, 'step 1');
    const page = t.ctl.context.pages()[0];
    assert.equal(await page.inputValue('input[name=first]'), 'Alex');
    await page.click('#next');                                  // the user
    await until(async () => (await page.inputValue('select[name=visa]').catch(() => '')) === 'No', 10000, 'step 2 filled');
    assert.equal(await page.evaluate(() => window.__submitted || false), false);
  } finally { await t.ctl.stop('test'); }
});

test('--snapshot: structure only, no values, hidden inputs or tokens', async () => {
  const t = await start(SITE + 'generic');            // watch-only, nothing filled
  try {
    await until(() => t.ready.length === 1, 10000, 'page seen');
    const page = t.ctl.context.pages()[0];
    await page.fill('#fn', 'Zed-Typed-Value');          // things the user typed
    await page.selectOption('#country', 'Germany');
    await page.check('#gdpr');
    const snap = await takeSnapshot(page);
    const raw = JSON.stringify(snap);
    for (const bad of ['Zed-Typed-Value', 'Jordan Moreau', 'Paris', 'SECRET-TOKEN', 'authenticity_token', 'job_id', '"value"', 'checked', 'hasValue'])
      assert.ok(!raw.includes(bad), bad);
    const by = Object.fromEntries(snap.fields.map(f => [f.id || f.name, f]));
    assert.equal(by.fn.label, 'First name *');
    assert.equal(by.fn.name, 'first_name');
    assert.equal(by.fn.required, true);
    assert.equal(by.em.type, 'email');
    assert.deepEqual(by.visa.options, ['Please select', 'Yes, I will require sponsorship', 'No, I will not now or in the future require sponsorship']);
    assert.deepEqual(by.auth.options, ['Yes', 'No']);
    assert.equal(by.auth.label, 'Are you legally authorised to work in the EU?');
    assert.equal(by.deg.kind, 'combobox');
    assert.equal(by.deg.label, 'Highest degree');
    assert.ok(!by.q, 'search box left out');
    assert.equal(snap.url, SITE + 'generic');

    const dir = await mkdtemp(path.join(os.tmpdir(), 'filler-snap-'));
    const w = await writeSnapshot(page, dir);
    await access(w.json); await access(w.html);
    assert.match(path.basename(w.json), /^snapshot-careers\.example\.test-\d{8}-\d{6}\.json$/);
    // The generated HTML is a usable fixture: the same fields come back out of it.
    const p2 = await t.ctl.context.newPage();
    await p2.setContent(await readFile(w.html, 'utf8'));
    const again = await takeSnapshot(p2).catch(() => null) ?? { fields: [] };
    assert.equal(again.fields.length, snap.fields.length);
  } finally { await t.ctl.stop('test'); }
});

test('command-line options', () => {
  assert.deepEqual(parseArgs(['/x/application.json']), { snapshot: false, liveSnapshots: true, target: '/x/application.json', unknown: [] });
  assert.deepEqual(parseArgs(['--snapshot', 'https://a.test/apply']), { snapshot: true, liveSnapshots: true, target: 'https://a.test/apply', unknown: [] });
  assert.deepEqual(parseArgs(['--no-live-snapshot', '/x/application.json']), { snapshot: false, liveSnapshots: false, target: '/x/application.json', unknown: [] });
  assert.deepEqual(parseArgs(['--nope', 'x']).unknown, ['--nope']);
});
