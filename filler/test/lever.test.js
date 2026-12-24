// Milestone 4: the Lever adapter (test/fixtures/lever.html, built like jobs.lever.co, invented data).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { lever } from '../src/adapters/lever.js';
import { bank as base, jobAnswers, LOCATION_ROW } from './bank.js';
import { start, until } from './helpers.js';

const URL_ = 'https://careers.example.test/lever';
const bank = [LOCATION_ROW, ...base];
const job = { id: 't-lever', company: 'Example Co', role: 'Data Intern', location: 'Lyon, France', link: URL_, region: 'EU' };

test('Lever adapter: fixed names', () => {
  assert.deepEqual(lever({ name: 'name' }), { label: 'Full name', fullName: true });
  assert.equal(lever({ name: 'urls[LinkedIn]' }).label, 'LinkedIn');
  assert.equal(lever({ name: 'location' }).label, 'Location (city) field');
  assert.equal(lever({ name: 'cards[a1][field0]' }), null);
});

let t, page, rep;
before(async () => {
  t = await start(URL_, { fill: true, pack: { bank, jobAnswers, job } });
  await until(() => t.ready.length >= 1, 30000, 'Lever form filled');
  page = t.ctl.context.pages()[0];
  rep = JSON.parse(await readFile(t.pack.outputs.report, 'utf8'));
});
after(async () => { await t?.ctl.stop('test'); });

test('Lever: name, contact, location and links from the sheet; custom cards; CV attached; EEO blank on an EU form', async () => {
  assert.equal(await page.inputValue('[name=name]'), 'Alex Moreau', 'first and last name rows in the one box');
  assert.equal(await page.inputValue('[name=email]'), 'alex.moreau@example.test');
  assert.equal(await page.inputValue('[name=phone]'), '+33 6 12 34 56 78');
  assert.equal(await page.inputValue('[name=location]'), 'Turin, Italy');
  assert.equal(await page.inputValue('[name="urls[LinkedIn]"]'), 'linkedin.com/in/alex-moreau-example');
  assert.equal(await page.inputValue('[name="urls[Portfolio]"]'), '');
  assert.equal(await page.inputValue('[name=org]'), '', 'no bare "No" in "Current company"');
  assert.equal(await page.isChecked('[name="cards[a1][field0]"][value=Yes]'), true);
  assert.equal(await page.isChecked('[name="cards[a1][field1]"][value=No]'), true);
  assert.equal(await page.inputValue('[name="cards[a1][field2]"]'), 'Invented answer about Example Co.');
  assert.equal(await page.evaluate(() => document.querySelector('[name=resume]').files[0]?.name), 'Test_Person_CV_Example.pdf');
  assert.equal(await page.inputValue('[name="eeo[gender]"]'), '');
  assert.equal(await page.evaluate(() => !!window.__submitted), false);
  const f = rep.pages.flatMap(p => p.fields).find(x => x.name === 'name');
  assert.equal(f.source, 'adapter');
});
