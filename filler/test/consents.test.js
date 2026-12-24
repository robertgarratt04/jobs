// Consents (the user's real Consents rows), cookie banners, and the discovered application link.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { decide, yesNo, pickOption } from '../src/match.js';
import { cookieRule } from '../src/cookies.js';
import { cleanUrl, isAuthPage } from '../src/discover.js';
import { bank, jobAnswers, sampleConsents, pack } from './bank.js';
import { start, until, sleep } from './helpers.js';

const SITE = 'https://careers.example.test/';
const LI = 'https://www.linkedin.com/jobs/view/1/';
const cb = (label, checked = false) => ({ kind: 'checkbox', label, checked });
const opts = labels => labels.map((l, i) => ({ label: l, value: l, index: i, fid: 'o' + i }));
const job = (link, extra = {}) => ({ id: 't-1', company: 'Example Co', role: 'Data Intern', location: 'Lyon', link, region: 'EU', ...extra });
const readJson = p => readFile(p, 'utf8').then(JSON.parse);

test('"Accept" counts as yes', () => {
  assert.equal(yesNo('Accept'), 'yes');
  assert.equal(yesNo('I accept'), 'yes');
  assert.equal(yesNo('Decline'), 'no');
  assert.equal(pickOption('Accept', opts(['Accept', 'Decline'])).option.label, 'Accept');
  assert.equal(pickOption('Accept', opts(['Yes, keep my data', 'No, delete it after this process'])).option.label, 'Yes, keep my data');
});

test('real Consents rows: each kind of box gets the sheet\'s answer', () => {
  const p = pack('EU');
  const tick = l => { const d = decide(cb(l), p); assert.equal(d.action, 'check', `${l}: ${d.status} ${d.reason || ''}`); assert.equal(d.ticked, true); assert.equal(d.source, 'consents'); return d; };
  assert.equal(tick('I have read and acknowledge the Candidate Privacy Policy').row, 'Privacy policy acknowledgements');
  tick('I consent to the processing of my personal data in line with the privacy notice');
  assert.equal(tick('I certify that the information in this application is true and complete').row, '"Information is true and complete" attestations');
  tick('I confirm that all statements made in my application are accurate');
  assert.equal(tick('I will complete the online assessment myself, without external help').row, 'Essential-functions and assessment-integrity type attestations');
  tick('I can perform the essential functions of this role');
  assert.equal(tick('Keep my data on file and consider me for other roles').row, 'Keep my data and consider me for other roles');
  tick('Add me to the talent pool for future opportunities');

  const no = (l, checked) => { const d = decide(cb(l, checked), p); assert.equal(d.status, 'filled', l); assert.equal(d.value, 'unticked', l); assert.ok(!d.ticked, l); return d; };
  assert.equal(no('Subscribe to our newsletter', true).action, 'uncheck');
  assert.equal(no('Send me marketing emails about events').action, null);
  assert.equal(no('Enable AI-powered personalised job recommendations').row, 'Optional AI features, profiling, personalised recommendations');
  no('I agree to automated profiling of my application');

  const blank = decide(cb("I'm interested in our women in tech affinity network"), p);
  assert.equal(blank.status, 'blank'); assert.equal(blank.action, undefined);
  assert.equal(decide(cb('Tell me more about our diversity networks'), p).status, 'blank');

  const terms = decide(cb('I accept the Terms and Conditions'), p, { account: true });
  assert.equal(terms.status, 'missing'); assert.match(terms.reason, /you decide/);
  const termsSite = decide(cb('I accept the Terms and Conditions of this recruiting site'), p);
  assert.equal(termsSite.status, 'missing'); assert.equal(termsSite.action, undefined);
});

test('Terms & Conditions / Terms of Use: never ticked, always red, the user decides', async () => {
  const { TERMS_REASON } = await import('../src/match.js');
  const { safeCheck, Refused } = await import('../src/guard.js');
  // Even when a Consents row says Tick for terms, and even when the box is optional.
  const p = { ...pack('EU'), bank: [...bank, { section: 'Consents', question: 'Terms and Conditions of this site', answer: 'Tick' }] };
  const box = l => decide(cb(l), p);
  for (const l of ['I accept the Terms and Conditions', 'I have read and agree to the Terms of Use and the Privacy Policy',
                   'I agree to the Terms of Service', 'I accept the T&Cs', 'Ich akzeptiere die AGB', "J'accepte les conditions générales d'utilisation",
                   'Accetto i termini e condizioni']) {
    const d = box(l);
    assert.equal(d.status, 'missing', l); assert.equal(d.reason, TERMS_REASON, l); assert.equal(d.action, undefined, l); assert.ok(!d.ticked, l);
  }
  const radio = decide({ kind: 'radio', label: 'Do you accept the Terms of Use?', options: opts(['Yes', 'No']) }, p);
  assert.equal(radio.status, 'missing'); assert.equal(radio.action, undefined);
  const sel = decide({ kind: 'select', label: 'Terms & Conditions', options: opts(['Select', 'I accept', 'I decline']) }, p);
  assert.equal(sel.status, 'missing'); assert.equal(sel.kind, 'rule', 'not a new question for the answer sheet');
  // A privacy acknowledgement is still ticked from the Consents section.
  assert.equal(box('I acknowledge the Candidate Privacy Notice').action, 'check');
  // The guard refuses a T&C tick even when told it's a consent.
  const fake = { evaluate: async () => ({ tag: 'INPUT', type: 'checkbox', inForm: true, text: 'I accept the Terms and Conditions' }), page: () => null };
  await assert.rejects(safeCheck(fake, { consent: true }), Refused);
});

test('Data-sharing scope is answered as a choice', () => {
  const p = pack('EU');
  const radio = decide({ kind: 'radio', label: 'Data sharing scope: who may we share your application with?',
    options: opts(['Only for this opening', 'Nationally (group companies in France)', 'Internationally (all group companies worldwide)']) }, p);
  assert.equal(radio.value, 'Internationally (all group companies worldwide)');
  assert.equal(radio.action, 'choose'); assert.equal(radio.row, sampleConsents[4].question);
  const select = decide({ kind: 'select', label: 'Can we share your profile with other group companies?',
    options: opts(['Please select', 'This opening only', 'National', 'International']) }, p);
  assert.equal(select.value, 'International');
  const combo = decide({ kind: 'combobox', label: 'Data-sharing preference', options: [] }, p);
  assert.equal(combo.action, 'choose'); assert.equal(combo.value, 'Internationally across the group');
  // A tick box that states the same scope is ticked; one that states another scope is not.
  assert.equal(decide(cb('I agree that my data may be shared internationally across the group'), p).action, 'check');
  assert.equal(decide(cb('I agree to share my data with this opening\'s hiring team only'), p).status, 'missing');
  // No option fits: leave it and report the options.
  const none = decide({ kind: 'radio', label: 'Data sharing scope', options: opts(['Yes', 'No']) }, p);
  assert.equal(none.status, 'missing'); assert.deepEqual(none.options, ['Yes', 'No']);
});

test('cookie row: decline means reject', () => {
  const r = cookieRule(bank);
  assert.equal(r.row.question, 'Cookie banners'); assert.equal(r.decline, true);
  assert.equal(cookieRule([{ question: 'Cookie banners', answer: 'Accept all' }]).decline, false);
  assert.equal(cookieRule([]).row, null);
});

test('consent page in the browser: ticks per the sheet, lists every tick', async () => {
  const t = await start(SITE + 'consents', { fill: true, pack: { bank, jobAnswers, job: job(SITE + 'consents') } });
  try {
    await until(() => t.ready.length === 1, 10000, 'page filled');
    const page = t.ctl.context.pages()[0];
    const on = id => page.isChecked('#' + id);
    for (const id of ['privacy', 'true', 'integrity', 'pool']) assert.equal(await on(id), true, id);
    for (const id of ['news', 'ai', 'affinity', 'tc']) assert.equal(await on(id), false, id);
    assert.equal(await page.isChecked('input[name=scope][value=intl]'), true);
    assert.equal(await page.evaluate(() => window.__submitted || false), false);
    const log = t.logs.join('\n');
    for (const l of ['I have read and acknowledge the Candidate Privacy Policy', 'I certify that the information', 'I will complete the online assessment', 'Keep my data on file', 'Data sharing scope'])
      assert.match(log, new RegExp('☑ Ticked: ' + l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), l);
    assert.match(log, /☑ Ticked: Data sharing scope.* → Internationally \(all group companies worldwide\)/);
    const rep = await readJson(t.pack.outputs.report);
    assert.equal(rep.ticked.length, 5);
    assert.ok(rep.ticked.every(x => x.source === 'consents' && x.row));
    assert.ok(!rep.ticked.some(x => /newsletter|AI-powered|affinity|Terms/.test(x.label)));
  } finally { await t.ctl.stop('test'); }
});

test('cookie banner: clicks "Reject all" when the sheet says decline, and logs it', async () => {
  const t = await start(SITE + 'cookie', { fill: true, pack: { bank, jobAnswers, job: job(SITE + 'cookie') } });
  try {
    await until(() => t.ready.length === 1, 10000, 'page filled');
    const page = t.ctl.context.pages()[0];
    assert.equal(await page.evaluate(() => window.__cookie), 'rejected');
    assert.ok(t.logs.includes('🍪 Cookie banner on careers.example.test: clicked "Reject all" (answer sheet: Decline optional cookies ("Reject all"))'));
    assert.equal(await page.inputValue('#fn'), 'Alex');
    const rep = await readJson(t.pack.outputs.report);
    assert.deepEqual(rep.cookies.map(c => [c.action, c.button, c.row]), [['rejected', 'Reject all', 'Cookie banners']]);
    assert.ok(!rep.pages[0].fields.some(f => /cookie/i.test(f.label)), 'banner toggles are not form fields');
  } finally { await t.ctl.stop('test'); }
});

test('cookie banner in a shadow root: clicks "Decline optional cookies"', async () => {
  const t = await start(SITE + 'cookie-shadow', { fill: true, pack: { bank, jobAnswers, job: job(SITE + 'cookie-shadow') } });
  try {
    await until(() => t.ready.length === 1, 10000, 'page filled');
    assert.equal(await t.ctl.context.pages()[0].evaluate(() => window.__cookie), 'rejected');
    assert.ok(t.logs.some(l => l.includes('clicked "Decline optional cookies"')));
  } finally { await t.ctl.stop('test'); }
});

test('cookie banner without a cookie row: left alone, and said so', async () => {
  const noCookies = bank.filter(r => !/cookie/i.test(r.question));
  const t = await start(SITE + 'cookie', { fill: true, pack: { bank: noCookies, jobAnswers, job: job(SITE + 'cookie') } });
  try {
    await until(() => t.ready.length === 1, 10000, 'page filled');
    await sleep(300);
    assert.equal(await t.ctl.context.pages()[0].evaluate(() => window.__cookie ?? null), null);
    assert.ok(t.logs.includes('🍪 Cookie banner on careers.example.test: left for you (no cookie row in the answer sheet)'));
  } finally { await t.ctl.stop('test'); }
});

test('cleanUrl strips session and token parameters, keeps the rest', () => {
  assert.equal(cleanUrl('https://jobs.example.test/apply?jobId=42&sessionid=XYZ&src=li&access_token=T&utm_source=linkedin'),
    'https://jobs.example.test/apply?jobId=42&src=li&utm_source=linkedin');
  assert.equal(cleanUrl('https://jobs.example.test/apply;jsessionid=ABC123?job=7'), 'https://jobs.example.test/apply?job=7');
  assert.equal(cleanUrl('https://jobs.example.test/apply?csrf_token=1&_csrf=2&state=s&code=c&sid=9'), 'https://jobs.example.test/apply');
  assert.equal(cleanUrl('https://jobs.example.test/apply#id_token=abc'), 'https://jobs.example.test/apply');
  assert.equal(cleanUrl('https://acme.wd3.myworkdayjobs.com/en-US/Careers/job/Paris/Intern_R123/apply?source=LinkedIn'),
    'https://acme.wd3.myworkdayjobs.com/en-US/Careers/job/Paris/Intern_R123/apply?source=LinkedIn');
  assert.equal(cleanUrl('https://jobs.example.test/#/jobs/123'), 'https://jobs.example.test/#/jobs/123');
});

test('isAuthPage: login, sign-up and password pages are not the application page', () => {
  for (const url of ['https://a.test/login', 'https://a.test/candidate/sign-in?next=/apply', 'https://a.test/signup', 'https://a.test/register',
    'https://a.test/account/create-account', 'https://a.test/forgot-password', 'https://a.test/oauth/authorize', 'https://a.test/en-US/careers/job/1/login'])
    assert.ok(isAuthPage({ url }), url);
  assert.ok(isAuthPage({ url: 'https://a.test/apply', blockers: ['login'] }));
  assert.ok(isAuthPage({ url: 'https://a.test/apply', title: 'Create an account' }));
  assert.ok(isAuthPage({ url: 'https://a.test/apply', headings: 'Sign in to continue' }));
  for (const url of ['https://a.test/apply', 'https://a.test/jobs/123/application?step=1', 'https://a.test/careers/signal-processing-intern'])
    assert.ok(!isAuthPage({ url, title: 'Apply: Data Intern' }), url);
});

test('discoveredApplyUrl: skips the login page after LinkedIn, saves the next page without tokens', async () => {
  const t = await start(LI, { fill: true, pack: { bank, jobAnswers, job: job(LI) } });
  try {
    const li = t.ctl.context.pages()[0];
    await until(() => li.url().includes('linkedin.com/jobs/view/1'), 8000, 'LinkedIn page');
    const [tab] = await Promise.all([t.ctl.context.waitForEvent('page'), li.click('#apply3')]);   // the user
    await until(() => t.pauses.length === 1, 8000, 'login pause');
    await sleep(800);
    const mid = await readJson(t.pack.outputs.report).catch(() => ({}));
    assert.ok(!mid.discoveredApplyUrl, 'login page not saved');
    // The user signs in and the site takes them to the form, with session bits in the URL.
    await tab.goto(SITE + 'generic?jobId=42&src=li&sessionid=XYZ&access_token=T&utm_source=linkedin');
    const want = SITE + 'generic?jobId=42&src=li&utm_source=linkedin';
    await until(async () => (await readJson(t.pack.outputs.report).catch(() => ({}))).discoveredApplyUrl === want, 10000, 'clean link saved');
    assert.ok(t.logs.includes(`Company application page: ${want} (JOBS will save it as the Application link)`));
    assert.ok(!t.logs.some(l => /login|session|access_token/.test(l) && l.startsWith('Company application page')));
  } finally { await t.ctl.stop('test'); }
});
