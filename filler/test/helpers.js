// Test helpers: an invented pack (never the user's data), fixture routing for fake hosts, a headless run.
import { mkdtemp, writeFile, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readPack } from '../src/pack.js';
import { run } from '../src/fill.js';

const FIX = path.join(path.dirname(fileURLToPath(import.meta.url)), 'fixtures');

export async function makePack(link, extra = {}) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'filler-test-'));
  const cv = path.join(dir, 'Test_Person_CV_Example.pdf');
  await writeFile(cv, '%PDF-1.4 test\n');
  const pack = {
    version: 1,
    exportedAt: new Date().toISOString(),
    job: { id: 't-1', company: 'Example Co', role: 'Data Intern', location: 'Lyon', link, region: 'EU' },
    files: { cv, coverLetter: null, transcript: path.join(dir, 'missing.pdf') },
    jobAnswers: [{ question: 'Why Example Co?', answer: 'Invented answer.', source: 'drafted' }],
    bank: [{ section: 'Personal', question: 'First name', answer: 'Alex' }, { section: 'Personal', question: 'Email', answer: 'alex@example.test' }],
    answerSheetMarkdown: '| First name | Alex |',
    outputs: { unanswered: path.join(dir, 'unanswered.json'), report: path.join(dir, 'fill-report.json') },
    ...extra,
  };
  const file = path.join(dir, 'application.json');
  await writeFile(file, JSON.stringify(pack, null, 2));
  return { dir, file };
}

// Fake hosts: www.linkedin.com and careers.example.test served from fixtures; CAPTCHA frames blank; all else blocked.
export async function routeFixtures(context) {
  const requested = [];
  await context.route('**/*', async route => {
    const u = new URL(route.request().url());
    requested.push(u.href);
    const html = name => readFile(path.join(FIX, name), 'utf8').then(body => route.fulfill({ contentType: 'text/html', body }));
    if (u.hostname === 'www.linkedin.com') {
      if (/\/apply\/?$/.test(u.pathname)) return html('linkedin-easy.html');
      if (u.pathname.startsWith('/jobs/view/')) return html('linkedin-job.html');
    }
    // A script file loaded in a frame (Dropbox / OneDrive pickers do this): text, not a page.
    if (u.hostname === 'careers.example.test' && u.pathname.endsWith('.js')) return route.fulfill({ contentType: 'application/javascript', body: 'function upload(){ /* attach resume upload */ }' });
    if (u.hostname === 'careers.example.test') return html(u.pathname.slice(1).replace(/[^a-z-]/g, '') + '.html').catch(() => route.fulfill({ status: 404, body: 'not found' }));
    if (u.hostname === 'www.google.com' && u.pathname.startsWith('/recaptcha/')) return route.fulfill({ contentType: 'text/html', body: '<div style="width:300px;height:70px">captcha</div>' });
    return route.abort();
  });
  return requested;
}

export async function start(link, { waitForUser, onPageReady, fill = false, pack: extra = {}, liveSnapshots = false, liveDir } = {}) {
  const { dir, file } = await makePack(link, extra);
  const pack = await readPack(file);
  const logs = [], pauses = [], ready = [];
  let requested;
  const ctl = await run(pack, {
    headless: true,
    fill,
    liveSnapshots,
    liveDir,
    profileDir: path.join(dir, 'profile'),
    log: m => logs.push(m),
    waitForUser: waitForUser || (async m => { pauses.push(m); }),
    onPageReady: async (page, entry) => { ready.push(entry.url); if (onPageReady) await onPageReady(page, entry); },
    prepareContext: async c => { requested = await routeFixtures(c); },
  });
  return { ctl, pack, dir, logs, pauses, ready, requested: () => requested };
}

export async function until(fn, ms = 8000, what = 'condition') {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await fn()) return; await new Promise(r => setTimeout(r, 50)); }
  throw new Error(`Timed out waiting for ${what}`);
}

export const sleep = ms => new Promise(r => setTimeout(r, ms));
