// Entry point: node src/fill.js [--snapshot] /abs/path/to/application.json
//              node src/fill.js --snapshot https://company.example/apply   (snapshot only, no pack)
// Opens a headed browser with a persistent profile, follows the user from LinkedIn to the company's
// site, pauses for logins and CAPTCHAs, handles each page as it appears, and never submits.
import { chromium } from 'playwright';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readPack, describePack, missingCv } from './pack.js';
import { pageScript } from './guard.js';
import { findBlockers, PAUSE_MESSAGE, SIGNUP_MESSAGE } from './blockers.js';
import { isLinkedIn, isEasyApply, EASY_APPLY_MESSAGE } from './linkedin.js';
import { newReport, writeReports, summary } from './report.js';
import { fillPage } from './fillpage.js';
import { writeSnapshot } from './snapshot.js';
import { cookieRule, handleCookies } from './cookies.js';
import { isAuthPage, cleanUrl, pageInfo } from './discover.js';
import { newLearner } from './learn.js';
import { pageHasUploadWords, saveLiveSnapshot, secretsOf } from './livesnap.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_PROFILE = path.resolve(HERE, '..', '.profile');

// What a page currently asks for: changes when the user moves to another step, even without navigation.
// Generated ids (React's _r_5d_) are left out: a re-render with new ids is the same step.
function shape() {
  const vis = el => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden'; };
  const fields = [...document.querySelectorAll('input:not([type=hidden]), select, textarea, [role=combobox], [role=listbox], [role=radiogroup]')].filter(vis);
  const heads = [...document.querySelectorAll('h1, h2, h3, legend')].filter(vis).map(h => h.innerText.trim()).slice(0, 8);
  return { count: fields.length, sig: location.href.split('#')[0] + '|' + heads.join('/') + '|' + fields.map(f => f.tagName + (f.type || '') + (f.name && !/^(_r_|:r)/.test(f.name) ? f.name : '') + (f.getAttribute('aria-label') || '')).join(',') };
}

export async function run(pack, opts = {}) {
  const {
    headless = false,
    profileDir = DEFAULT_PROFILE,
    log = console.log,
    waitForUser,                 // async (message) => void: resolves when the user presses Enter
    fill = true,                 // false: only watch pages (snapshot mode, mechanics tests)
    onPageReady = async () => {},// async (page, entry) => void: called after a page is handled
    prepareContext = async () => {},
    liveSnapshots = false,       // save pages whose upload fields weren't found (test/fixtures/live/)
    liveDir,                     // where (tests)
  } = opts;
  const snapped = new Set();
  if (!waitForUser) throw new Error('run() needs waitForUser');

  const report = newReport(pack);
  const context = await chromium.launchPersistentContext(profileDir, { headless, viewport: null, acceptDownloads: false });
  await prepareContext(context);
  await context.addInitScript(pageScript);

  let stopped = false, stopping = false, resolveDone;
  const done = new Promise(r => { resolveDone = r; });
  const state = new Map();          // page -> { running, again, sig }
  const acked = new Set();          // blockers the user already handled: kind|origin|path
  let pauses = Promise.resolve();   // one "press Enter" prompt at a time
  let fromLinkedIn = false;         // the user came through LinkedIn: remember the company page they reached
  let lastPage = null;              // the company page handled most recently (for --snapshot)
  const seenUrls = new Set();
  const memory = new Map();         // fields already handled, per page path (single-page apps re-render them)

  // Before each write, read back what the user has entered so far (fields the tool left, corrections).
  const sweepAll = () => Promise.all(context.pages().filter(p => !p.isClosed()).map(p => learner.sweep(p).catch(() => {})));
  const save = async () => {
    if (!pack.outputs || stopped) return;
    await sweepAll();
    if (!stopped) await writeReports(pack, report).catch(e => log(`! Couldn't write the report: ${e.message}`));
  };
  let saveTimer = null;
  const learner = newLearner(report, { pack, onChange: () => { clearTimeout(saveTimer); saveTimer = setTimeout(save, 600); } });
  // Remember the company application page: never LinkedIn, never a login/sign-up/password page,
  // and without session or token parameters.
  async function discovered(page, blockers) {
    const url = page.url();
    if (report.discoveredApplyUrl || isLinkedIn(url)) return;
    if (isAuthPage({ url, blockers, ...(await pageInfo(page)) })) return;
    const clean = cleanUrl(url);
    report.discoveredApplyUrl = clean;
    const known = pack.job.applyUrl ? cleanUrl(pack.job.applyUrl) : '';
    if (clean !== known) log(`Company application page: ${clean} (JOBS will save it as the Application link)`);
    await save();
  }
  const cookies = cookieRule(pack.bank);
  const cookieDone = new Set();      // origins whose banner was handled or reported

  async function stop(reason) {
    if (stopping) return done;
    stopping = true;
    clearTimeout(saveTimer);
    // Ctrl+C: the pages are still open, read them once more (a closed browser was captured as they typed).
    await Promise.race([sweepAll(), new Promise(r => setTimeout(r, 2000))]);
    stopped = true;
    report.endedAt = new Date().toISOString();
    report.endedBy = reason;
    let wrote = null;
    if (pack.outputs) {
      try { await writeReports(pack, report); wrote = true; }
      catch (e) { wrote = false; log(`! Couldn't write the reports: ${e.message}`); }
    }
    await context.close().catch(() => {});
    resolveDone({ reason, report, wrote });
    return done;
  }

  function schedule(page) {
    if (stopped || page.isClosed()) return;
    let s = state.get(page);
    if (!s) state.set(page, s = { running: false, again: false, sig: null });
    if (s.running) { s.again = true; return; }
    s.running = true;
    (async () => {
      try { do { s.again = false; await processPage(page, s); } while (s.again && !stopped && !page.isClosed()); }
      catch (e) { if (!stopped && !page.isClosed()) log(`! ${e.message.split('\n')[0]}`); }
      finally { s.running = false; }
    })();
  }

  async function processPage(page, s) {
    const url = page.url();
    if (!/^https?:/i.test(url)) return;
    if (isLinkedIn(url)) {                 // never act on LinkedIn
      fromLinkedIn = true;
      if (isEasyApply(url)) { log(EASY_APPLY_MESSAGE); await stop('easy-apply'); }
      return;
    }
    await page.waitForLoadState('domcontentloaded').catch(() => {});
    await page.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});
    if (stopped || page.isClosed()) return;

    const origin = new URL(page.url()).origin;
    if (fill && !cookieDone.has(origin)) {
      const c = await handleCookies(page, cookies).catch(() => null);
      if (c) {
        cookieDone.add(origin);
        const host = new URL(origin).hostname;
        if (c.action === 'rejected') log(`🍪 Cookie banner on ${host}: clicked "${c.button}" (answer sheet: ${cookies.row.answer})`);
        else log(`🍪 Cookie banner on ${host}: left for you (${c.reason})`);
        report.cookies.push({ page: cleanUrl(page.url()), action: c.action, button: c.button, reason: c.reason, row: cookies.row?.question });
        if (c.action === 'rejected') await page.waitForTimeout(400);
      }
    }

    const blockers = await findBlockers(page);
    const u = new URL(page.url());
    const fresh = blockers.filter(b => !acked.has(`${b.kind}|${u.origin}${u.pathname}`));
    // A sign-up page that is also the application (SuccessFactors: CV tiles, email, password and the
    // questions on one page): fill it first, passwords excepted, then the user creates the account.
    const signupFirst = fill && fresh.length && fresh.every(b => b.kind === 'login' && b.signup);
    if (signupFirst) await handle(page, s, u, blockers);
    if (stopped || page.isClosed()) return;
    if (fresh.length) {
      const what = fresh.map(b => ({ login: 'a login', code: 'a one-time code', captcha: 'a CAPTCHA' }[b.kind])).join(' and ');
      // A sign-up page: the user creates the account (or signs in); the tool carries on with the pages after it.
      const signup = fresh.some(b => b.kind === 'login' && b.signup) && !fresh.some(b => b.kind === 'captcha');
      const p = pauses.then(async () => {
        if (stopped) return;
        if (signup) log(`⏸  ${u.hostname} asks for an account.`);
        else log(`⏸  ${u.hostname} needs ${what}.`);
        const msg = signup ? SIGNUP_MESSAGE : PAUSE_MESSAGE;
        log(msg);
        await waitForUser(msg);
      });
      pauses = p.catch(() => {});
      await p;
      for (const b of fresh) acked.add(`${b.kind}|${u.origin}${u.pathname}`);
      s.sig = null;
      s.again = true;                       // look at the page again once they're done
      return;
    }
    await handle(page, s, u, blockers);
  }

  async function handle(page, s, u, blockers) {
    if (fromLinkedIn) await discovered(page, blockers);   // the first company page after LinkedIn (not a login)

    const sh = await page.evaluate(shape).catch(() => null);
    if (!sh || sh.sig === s.sig) return;   // nothing new on this page
    s.sig = sh.sig;
    lastPage = page;
    const entry = { url: page.url(), title: await page.title().catch(() => ''), at: new Date().toISOString(),
                    blockers: blockers.map(b => b.kind), fields: [] };
    const firstVisit = !seenUrls.has(entry.url);
    seenUrls.add(entry.url);
    const head = `→ ${entry.title || u.hostname} (${u.hostname})`;
    if (!fill) { report.pages.push(entry); log(`${head}: ${sh.count} field${sh.count === 1 ? '' : 's'}`); await onPageReady(page, entry); return; }

    const r = await fillPage(page, entry, { pack, report, learner, memory });
    if (stopped) return;
    // Upload wording but no upload field found: save the page so the widget can become a test fixture.
    if (liveSnapshots && !r.uploads && !snapped.has(u.hostname) && await pageHasUploadWords(page)) {
      snapped.add(u.hostname);
      const file = await saveLiveSnapshot(page, { secrets: secretsOf(pack), ...(liveDir ? { dir: liveDir } : {}) }).catch(e => { log(`! Couldn't save the page snapshot: ${e.message.split('\n')[0]}`); return null; });
      if (file) log(`📸 This page mentions uploads but I found no upload field: saved it (your answers, emails and phone numbers masked) to ${path.relative(process.cwd(), file)}`);
    }
    if (r.count || firstVisit) {
      report.pages.push(entry);
      log(`${head}: ${r.count} field${r.count === 1 ? '' : 's'}`);
      for (const l of r.lines) log('  ' + l);
    }
    if (r.count) await discovered(page, blockers);    // first company page with application fields
    await save();
    await onPageReady(page, entry);
  }

  function attach(page) {
    const opener = page.opener ? 'new tab' : null;
    page.on('framenavigated', f => {
      if (f !== page.mainFrame()) return;
      const url = f.url();
      if (isEasyApply(url)) { log(EASY_APPLY_MESSAGE); stop('easy-apply'); return; }
      schedule(page);
    });
    page.on('load', () => schedule(page));
    page.on('close', () => state.delete(page));
    if (opener) page.waitForLoadState('domcontentloaded').then(() => {
      if (!isLinkedIn(page.url()) && /^https?:/.test(page.url())) log(`Following you to ${new URL(page.url()).hostname}`);
    }).catch(() => {});
  }

  await context.exposeBinding('__fillerInput', ({ frame }, data) => { if (!stopped && frame && data) learner.onInput(frame, data); });
  await context.exposeBinding('__fillerChanged', ({ page }) => { if (page) schedule(page); });
  context.on('page', attach);
  context.on('close', () => stop('browser closed'));
  for (const p of context.pages()) attach(p);

  const first = context.pages()[0] || await context.newPage();
  const link = pack.startUrl;
  if (isLinkedIn(link)) log('Opening the job on LinkedIn. Click Apply yourself: I\'ll follow you to the company\'s site and do nothing on LinkedIn.');
  await first.goto(link, { waitUntil: 'domcontentloaded' }).catch(e => log(`! Couldn't open ${link}: ${e.message.split('\n')[0]}`));

  return { context, done, stop, report, lastPage: () => (lastPage && !lastPage.isClosed() ? lastPage : null) };
}

export function parseArgs(argv) {
  const flags = new Set(argv.filter(a => a.startsWith('--')));
  const unknown = [...flags].filter(f => !['--snapshot', '--no-live-snapshot'].includes(f));
  const target = argv.filter(a => !a.startsWith('--')).pop() || '';
  return { snapshot: flags.has('--snapshot'), liveSnapshots: !flags.has('--no-live-snapshot'), target, unknown };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.unknown.length) { console.error(`✗ Unknown option ${args.unknown[0]}. Options: --snapshot, --no-live-snapshot`); process.exit(1); }
  let pack;
  if (args.snapshot && /^https?:\/\//i.test(args.target)) {
    pack = { job: { id: '', company: '', role: '', link: args.target, applyUrl: '', region: 'EU' }, startUrl: args.target,
             jobAnswers: [], bank: [], files: {}, outputs: null };
  } else {
    try { pack = await readPack(args.target); }
    catch (e) { console.error(`✗ ${e.message}`); process.exit(1); }
    // No tailored CV: stop before the browser opens (never the master CV).
    const noCv = !args.snapshot && missingCv(pack);
    if (noCv) { console.error(`✗ ${noCv}`); process.exit(1); }
    console.log(describePack(pack) + '\n');
  }
  if (args.snapshot) pack = { ...pack, outputs: null };   // snapshot mode fills nothing and writes no reports

  // Safety net: an unexpected error on one field must not close the user's browser mid-application.
  process.on('unhandledRejection', e => console.log(`! ${String(e?.message || e).split('\n')[0]} (carrying on)`));
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  let ctl, pending = null;
  const onInt = () => { console.log('\nStopping…'); ctl ? ctl.stop('ctrl-c') : process.exit(130); };
  rl.on('SIGINT', onInt);
  process.on('SIGINT', onInt);
  rl.on('line', async () => {
    if (pending) { const r = pending; pending = null; r(); return; }
    if (!args.snapshot || !ctl) return;
    const page = ctl.lastPage();
    if (!page) { console.log('No company form page open yet.'); return; }
    try {
      const r = await writeSnapshot(page);
      console.log(`Saved ${r.snap.fields.length} fields (no values) to ${path.relative(process.cwd(), r.json)} and .html`);
    } catch (e) { console.log(`! Snapshot failed: ${e.message.split('\n')[0]}`); }
  });
  const waitForUser = () => new Promise(r => { pending = r; process.stdout.write('↵ '); });

  ctl = await run(pack, { waitForUser, fill: !args.snapshot, liveSnapshots: args.liveSnapshots });
  if (args.snapshot) console.log('Snapshot mode: nothing is filled. Go to the form page, then press Enter here to save its fields to test/fixtures/.\nClose the browser or press Ctrl+C when you\'re done.\n');
  else console.log('Filling each page as you move through the form. Nothing is ever submitted: you click Submit yourself.\nClose the browser or press Ctrl+C when you\'re done.\n');
  const { report, wrote } = await ctl.done;
  rl.close();
  if (!args.snapshot) console.log('\n' + summary(report));
  if (wrote) console.log(`Report: ${pack.outputs.report}\nUnanswered: ${pack.outputs.unanswered}`);
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
