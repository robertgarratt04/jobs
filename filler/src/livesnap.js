// Live snapshot: when a page talks about uploads ("Upload a CV", "Attach", "Resume") but the tool found
// no upload field, the page's HTML (main page and iframes) is saved to test/fixtures/live/<site>-<date>.html
// so the missed widget can become a test fixture. Typed values are dropped, scripts removed, and every
// email address, phone number and known answer (the user's name, school, city: anything in the answer sheet or
// the job answers, and the PDF file names) is masked. Frames that aren't HTML (a script file) are left out.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { FIXTURES } from './snapshot.js';

export const LIVE_DIR = path.join(FIXTURES, 'live');
export const UPLOAD_WORDS = /\b(upload (a |your )?(cv|r[ée]sum[ée]|file|document)s?|attach(ment)?s?|r[ée]sum[ée]|curriculum vitae|\bcv\b)/i;

const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
const PHONE = /(?<![\w#-])\+?\d[\d ().-]{7,}\d(?![\w-])/g;
export const mask = s => String(s).replace(EMAIL, '[email]').replace(PHONE, m => m.replace(/\d/g, '0'));

// In the frame: the visible text says "upload"? (HTML documents only: a script file shown as text isn't a page.)
function wordsInFrame(src) {
  if (!/html/i.test(document.contentType || '')) return false;
  const re = new RegExp(src, 'i');
  return re.test(document.body?.innerText || '');
}

// What must not leave the user's machine in a snapshot: every answer they gave (whole, and its comma parts),
// and the files' names and their words ("Alex", "Moreau"). Short and generic words are kept.
const KEEP = new Set(['yes', 'no', 'none', 'true', 'false', 'male', 'female', 'other', 'english', 'italian', 'french', 'native', 'fluent', 'full-time', 'part-time', 'internship', 'student', 'bachelor', 'master', 'masters', 'n/a', 'decline', 'prefer not to say', 'immediately', 'linkedin', 'company website', 'italy', 'france', 'europe', 'european union', 'united states']);
export function secretsOf(pack) {
  const out = new Set();
  const add = v => { v = String(v ?? '').replace(/\s+/g, ' ').trim(); if (v.length >= 4 && v.length <= 200 && !KEEP.has(v.toLowerCase()) && !/^[\d\s.,:/-]+$/.test(v)) out.add(v); };
  for (const r of [...(pack?.bank || []), ...(pack?.jobAnswers || [])]) {
    const a = String(r.answer ?? '').replace(/\([^)]*\)/g, ' ');
    add(a);
    for (const p of a.split(/\s*[,;/|]\s*|\s+(?:and|or)\s+/)) add(p);
    if (/\bname\b/i.test(r.question || '')) for (const w of a.split(/\s+/)) add(w);
  }
  for (const f of Object.values(pack?.files || {})) if (f) {
    const b = path.basename(f); add(b); add(b.replace(/\.[a-z]+$/i, ''));
    for (const w of b.replace(/\.[a-z]+$/i, '').split(/[_\-\s]+/)) if (!/^(cv|resume|cover|letter|transcript|msc|bsc)$/i.test(w)) add(w);
  }
  return [...out].sort((a, b) => b.length - a.length);    // longest first: "Rome, Italy" before "Rome"
}

// In the frame: a cleaned copy of the document. Values of form fields are dropped, scripts and
// <noscript> removed, the tool's own panel and marks removed; text and attributes are masked.
function htmlInFrame({ email, phone, secrets }) {
  if (!/html/i.test(document.contentType || '')) return null;
  const E = new RegExp(email, 'g'), P = new RegExp(phone, 'g');
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const S = secrets.length ? new RegExp('(?<![\\p{L}\\p{N}])(?:' + secrets.map(esc).join('|') + ')(?![\\p{L}\\p{N}])', 'giu') : null;
  const m = s => { s = String(s).replace(E, '[email]').replace(P, x => x.replace(/\d/g, '0')); return S ? s.replace(S, '[answer]') : s; };
  const doc = document.documentElement.cloneNode(true);
  doc.querySelectorAll('script, noscript, #filler-panel, #filler-style, link[rel=preload], link[rel=modulepreload]').forEach(n => n.remove());
  doc.querySelectorAll('input').forEach(i => { if (!['checkbox', 'radio', 'submit', 'button', 'hidden'].includes(i.type)) i.removeAttribute('value'); i.removeAttribute('checked'); if (i.type === 'hidden') i.remove(); });
  doc.querySelectorAll('textarea').forEach(t => { t.textContent = ''; });
  doc.querySelectorAll('option[selected]').forEach(o => o.removeAttribute('selected'));
  doc.querySelectorAll('*').forEach(el => {
    for (const a of [...el.attributes]) {
      if (/^on/i.test(a.name) || /^data-filler/.test(a.name)) el.removeAttribute(a.name);
      else { const v = m(a.value); if (v !== a.value) el.setAttribute(a.name, v); }
    }
  });
  const w = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) n.nodeValue = m(n.nodeValue);
  return '<!doctype html>\n' + doc.outerHTML;
}

export async function pageHasUploadWords(page) {
  for (const fr of page.frames()) if (await fr.evaluate(wordsInFrame, UPLOAD_WORDS.source).catch(() => false)) return true;
  return false;
}

// Writes the snapshot; returns its path. Frames follow the main page, each after a marker comment.
export async function saveLiveSnapshot(page, { dir = LIVE_DIR, now = new Date(), secrets = [] } = {}) {
  const parts = [];
  for (const fr of page.frames()) {
    const html = await fr.evaluate(htmlInFrame, { email: '[\\w.+-]+@[\\w-]+(\\.[\\w-]+)+', phone: PHONE.source, secrets }).catch(() => null);
    if (!html) continue;
    const u = (() => { try { const x = new URL(fr.url()); return x.origin + x.pathname; } catch { return fr.url(); } })();
    const ms = s => secrets.reduce((x, k) => x.split(k).join('[answer]'), mask(s));
    parts.push(fr === page.mainFrame() ? `<!-- page: ${ms(u)} -->\n${html}` : `\n<!-- frame: ${ms(u)} -->\n${html}`);
  }
  const host = new URL(page.url()).hostname.replace(/[^a-z0-9.-]/gi, '');
  await mkdir(dir, { recursive: true });
  const file = path.join(dir, `${host}-${now.toISOString().slice(0, 10)}.html`);
  await writeFile(file, parts.join('\n'));
  return file;
}
