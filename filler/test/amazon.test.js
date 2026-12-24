// Amazon.jobs (live run): the Resume step shows the resume already on the account, with a
// "Replace" button that is the <label for> of a hidden file input. No upload field was found, so the
// page was snapshotted. Fixtures amazon-old.html / amazon-same.html use the real card's markup.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, readdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { bank, jobAnswers } from './bank.js';
import { start, until } from './helpers.js';
import { secretsOf } from '../src/livesnap.js';

const SITE = 'https://careers.example.test/';
async function run(page) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'filler-amz-'));
  const cv = path.join(dir, 'Test_Person_CV_Acme.pdf');
  await writeFile(cv, '%PDF-1.4 test\n');
  const live = path.join(dir, 'live');
  const t = await start(SITE + page, { fill: true, liveSnapshots: true, liveDir: live,
    pack: { bank, jobAnswers, files: { cv, coverLetter: null, transcript: null }, job: { id: 't-amz', company: 'Acme', role: 'Data Intern', location: 'Milan', link: SITE + page, region: 'EU' } } });
  await until(() => t.ready.length >= 1, 20000, 'page handled');
  return { t, page: t.ctl.context.pages()[0], live };
}
const snapshots = live => readdir(live).catch(() => []);

test('Amazon: an older resume on the account is replaced with the tailored CV, through the label', async () => {
  const { t, page, live } = await run('amazon-old');
  try {
    await until(async () => /Test_Person_CV_Acme\.pdf/.test(await page.textContent('#doc-title')), 10000, 'new name shown');
    assert.equal(await page.evaluate(() => window.__replaced), 1);
    assert.ok(t.logs.some(l => /📎 .*→ Test_Person_CV_Acme\.pdf \(replaced Test_Person_CV_Old\.pdf\)/.test(l)), t.logs.join('\n'));
    assert.deepEqual(await snapshots(live), [], 'the upload field was found: no snapshot');
    assert.equal(await page.evaluate(() => !!window.__submitted), false);
  } finally { await t.ctl.stop('test'); }
});

test('Amazon: the same CV already uploaded is left as it is', async () => {
  const { t, page, live } = await run('amazon-same');
  try {
    assert.equal(await page.evaluate(() => window.__replaced || 0), 0);
    const rep = JSON.parse(await readFile(t.pack.outputs.report, 'utf8'));
    const f = rep.pages.flatMap(p => p.fields).find(x => x.kind === 'file');
    assert.deepEqual([f.status, f.reason], ['skipped', 'Test_Person_CV_Acme.pdf is already uploaded']);
    assert.deepEqual(await snapshots(live), []);
  } finally { await t.ctl.stop('test'); }
});

test('snapshot masking list: answers, their parts, name words and file-name words; not generic words', () => {
  const s = secretsOf({ bank: [{ question: 'Full name', answer: 'Alex Moreau' }, { question: 'Location', answer: 'Lyon, France (Paris for Paris roles)' }, { question: 'Work authorization', answer: 'Yes' }],
                        jobAnswers: [], files: { cv: '/x/Test_Person_CV_Acme.pdf', coverLetter: null } });
  for (const w of ['Alex Moreau', 'Alex', 'Moreau', 'Lyon, France', 'Lyon', 'Test_Person_CV_Acme.pdf', 'Person', 'Acme']) assert.ok(s.includes(w), w);
  for (const w of ['Yes', 'France', 'CV', 'Paris']) assert.ok(!s.includes(w), w);
});
