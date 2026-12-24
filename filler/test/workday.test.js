// Milestone 4: the Workday adapter (test/fixtures/workday.html, built like *.myworkdayjobs.com, invented
// data): automation ids, button dropdowns, searchable prompts with pills, a second step in the same page.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { workday } from '../src/adapters/workday.js';
import { bank as base, jobAnswers, EDU, LOCATION_ROW } from './bank.js';
import { start, until } from './helpers.js';

const URL_ = 'https://careers.example.test/workday';
const bank = [...EDU, LOCATION_ROW, ...base.filter(r => r.question !== 'Highest education level')];
const job = { id: 't-wd', company: 'Example Co', role: 'Data Intern', location: 'Lyon, France', link: URL_, region: 'EU' };

test('Workday adapter: automation ids and their wrappers', () => {
  assert.equal(workday({ automationId: 'legalNameSection_firstName' }).label, 'First name');
  assert.equal(workday({ automationId: 'countryDropdown' }).label, 'Country of residence');
  assert.equal(workday({ automationId: '', autoPath: 'formField-previousWorker applyFlowPage' }).label, 'Have you previously worked for us?');
  assert.equal(workday({ automationId: 'dateSectionYear-input', autoPath: 'dateSectionYear-input formField-firstYearAttended educationSection' }).section, 'Education');
});

let t, page;
const pill = id => page.evaluate(id => document.getElementById(id).closest('[data-automation-id=multiSelectContainer]').querySelector('[data-automation-id=selectedItem]')?.textContent || '', id);
before(async () => {
  t = await start(URL_, { fill: true, pack: { bank, jobAnswers, job } });
  await until(() => t.ready.length >= 1, 30000, 'Workday step 1 filled');
  page = t.ctl.context.pages()[0];
});
after(async () => { await t?.ctl.stop('test'); });

test('Workday step 1: prompts, dropdowns, radios and names', async () => {
  assert.equal(await pill('source--source'), 'LinkedIn');
  assert.equal(await page.inputValue('#source--source'), '', 'no typed text left');
  assert.equal((await page.innerText('#country--country')).trim(), 'France');
  assert.equal(await page.isChecked('[name=previousWorker][value=false]'), true);
  assert.equal(await page.inputValue('[data-automation-id=legalNameSection_firstName]'), 'Alex');
  assert.equal(await page.inputValue('[data-automation-id=legalNameSection_lastName]'), 'Moreau');
  assert.equal(await page.inputValue('[data-automation-id=phone-number]'), '+33 6 12 34 56 78');
});

test('Workday step 2 (same page, new step): the education section', async () => {
  await page.click('#next');                       // the user moves on (auto-next is off)
  await until(async () => (await pill('school--school').catch(() => '')) !== '', 30000, 'step 2 filled');
  await until(async () => (await page.inputValue('#to-year').catch(() => '')) !== '', 15000, 'years filled');
  await until(async () => (await page.innerText('#degree--degree').catch(() => '')).trim() !== 'Select One', 15000, 'degree chosen');
  assert.equal(await pill('school--school'), 'University of Lyon');
  assert.equal((await page.innerText('#degree--degree')).trim(), 'Masters');
  assert.equal(await pill('fieldOfStudy--fieldOfStudy'), 'Engineering');
  assert.equal(await page.inputValue('#from-year'), '2025');
  assert.equal(await page.inputValue('#to-year'), '2027');
  assert.equal(await page.inputValue('#gpa'), '3.6/4.0', 'no scale field: the 4.0 grade with its scale');
  const rep = JSON.parse(await readFile(t.pack.outputs.report, 'utf8'));
  assert.ok(!rep.pages.flatMap(p => p.fields).some(f => /not handled yet/.test(f.reason || '')));
});
