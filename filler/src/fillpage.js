// Fills one page (all frames): collect → decide → act → highlight → panel → report lines.
import { collectFields, locate } from './collect.js';
import { decide, pickAnswer, pickCallingCode, isCallingCodeSelect, yesNo, plain, isYesNoQuestion, hasYesNoOptions, numberIn, questionOf, NEEDS_YOU } from './match.js';
import { planUpload, doUpload } from './upload.js';
import { kindOf, isJobSpecific } from './learn.js';
import { companyNames } from './groups.js';
import { safeFill, safeSelect, safeCheck, safeUncheck, safeClick, safeChooseOption, asActing, Refused } from './guard.js';

const ACCOUNT_PAGE = /\baccount\b|register|registration|sign.?up|create (a|your) (profile|login)/i;

async function pageContext(page) {
  return page.evaluate(src => {
    const re = new RegExp(src, 'i');
    const vis = el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const pw = [...document.querySelectorAll('input[type=password]')].some(vis);
    const heads = [document.title, ...[...document.querySelectorAll('h1, h2, legend')].filter(vis).map(h => h.innerText)].join(' ');
    return { account: pw || re.test(heads) };
  }, ACCOUNT_PAGE.source).catch(() => ({ account: false }));
}

// The box shows the picked option, or a distinctive part of it: picked "France +33", shows "+33".
export function shownMatches(shown, label, labels = []) {
  const sp = plain(shown), lp = plain(label);
  if (!sp) return false;
  if (sp === lp || (lp && sp.includes(lp))) return true;
  const raw = String(shown).replace(/\s+/g, ' ').trim();
  return raw.length >= 2 && String(label).includes(raw) && labels.filter(x => String(x).includes(raw)).length === 1;
}

async function chooseCustom(f, plan) {
  const cb = locate(f);
  await safeClick(cb);
  const lbId = f.listbox || await cb.getAttribute('aria-controls');
  const list = lbId ? f.frame.locator(`[id="${lbId}"]`) : f.frame.locator('[role=listbox]:visible').first();
  await list.waitFor({ state: 'visible', timeout: 3000 });
  const labels = (await list.locator('[role=option]').allInnerTexts()).map(s => s.replace(/\s+/g, ' ').trim());
  const opts = labels.map((label, i) => ({ label, i }));
  // A yes/no answer for a menu whose options aren't yes/no: the user's to answer.
  const needsYou = !plan.callingCode && !!yesNo(plan.value) && !hasYesNoOptions(opts);
  const pick = needsYou ? null : plan.callingCode ? (o => o && { option: o })(pickCallingCode(plan.callingCode, opts))
    : pickAnswer({ value: plan.value, alternatives: plan.alternatives, nearest: plan.nearest }, opts, { invert: plan.invert });
  if (!pick) {
    await asActing(f.frame.page(), () => cb.press('Escape')).catch(() => {});
    // Many custom dropdowns ignore Escape: close the list again so it isn't left open on the user's screen.
    if (await list.isVisible().catch(() => false)) await safeClick(cb).catch(() => {});
    return { ...plan, status: 'missing', action: null, reason: needsYou ? NEEDS_YOU : `no option matches "${plan.value}"`, options: labels, ...(needsYou ? { kind: 'new' } : {}) };
  }
  await safeClick(list.locator('[role=option]').nth(pick.option.i));
  const shown = (await cb.innerText().catch(() => '')).replace(/\s+/g, ' ').trim();
  if (!shownMatches(shown, pick.option.label, labels)) return { ...plan, status: 'check', value: pick.option.label, reason: 'choice not confirmed on the page' };
  if (pick.nearest) return { ...plan, status: 'check', value: pick.option.label, reason: `nearest to "${plan.value}"` };
  return { ...plan, value: pick.option.label };
}

// Searchable dropdowns (react-select, Workday prompts, any role=combobox input with a listbox):
// open, read the options; if the answer isn't among them, type a short query and read them again;
// pick the best option and check the box shows it. Nothing found: clear what was typed, close the
// list and report the options seen. Typed text is never left behind.
const STOPQ = /^(the|a|an|of|and|for|in|at|de|di|la|le|du|degli|della|university|universita|universite)$/i;
export function queryOf(v) {
  const words = String(v || '').replace(/\(.*?\)/g, ' ').split(/[^\p{L}\p{N}'’.]+/u).filter(Boolean);
  const w = words.find(x => x.length >= 3 && !STOPQ.test(x)) || words[0] || '';
  return w.replace(/['’].*$/, '').slice(0, 12);
}
const settle = ms => new Promise(r => setTimeout(r, ms));
async function listFor(f, input) {
  const id = await input.getAttribute('aria-controls').catch(() => null) || await input.getAttribute('aria-owns').catch(() => null);
  if (id) { const l = f.frame.locator(`[id="${id}"]`); if (await l.count()) return l; }
  return f.frame.locator('[role=listbox]:visible').last();
}
async function readOptions(f, input, ms = 4000) {
  const t0 = Date.now();
  let labels = [];
  while (Date.now() - t0 < ms) {
    const list = await listFor(f, input);
    if (await list.count() && await list.isVisible().catch(() => false)) {
      labels = (await list.locator('[role=option]').allInnerTexts().catch(() => [])).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
      // Async lists show "Loading…" / "No options" first: keep waiting for real options a little.
      if (labels.length && !(labels.length === 1 && /^(loading|searching|no (options|results|matches)|type to search)/i.test(labels[0]))) return { list, labels };
    }
    await settle(100);
  }
  return { list: null, labels: labels.filter(l => !/^(loading|searching|no (options|results|matches)|type to search)/i.test(l)) };
}
function pickFrom(plan, labels, f) {
  const opts = labels.map((label, i) => ({ label, i }));
  if (plan.callingCode) { const o = pickCallingCode(plan.callingCode, opts); return o && { option: o }; }
  // A yes/no answer only for a yes/no question or yes/no options.
  if (yesNo(plan.value) && !isYesNoQuestion(questionOf(plan.question)) && !hasYesNoOptions(opts)) return null;
  if (plan.numeric) { const want = numberIn(plan.value, f); const o = opts.find(x => numberIn(x.label, f) === want); if (o) return { option: o }; }
  return pickAnswer({ value: plan.value, alternatives: plan.alternatives, nearest: plan.nearest }, opts, { invert: plan.invert });
}
async function clearTypeahead(f, input) {
  await asActing(f.frame.page(), async () => {
    await input.fill('').catch(() => {});
    await input.press('Escape').catch(() => {});
  });
}
async function shownIn(f, input) {
  return input.evaluate(el => {
    const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
    for (let n = el.parentElement, d = 0; n && d < 5 && !/^(FORM|BODY|HTML)$/.test(n.tagName); n = n.parentElement, d++) {
      const v = n.querySelector('[class*="single-value" i], [class*="singleValue"], [class*="multi-value__label" i], [data-automation-id=selectedItem], [data-automation-id=promptSelectionLabel]');
      if (v) return clean(v.textContent);
    }
    return clean(el.value);
  }).catch(() => '');
}
async function chooseTypeahead(f, plan) {
  const input = locate(f);
  const seen = new Set();
  const tryQuery = async q => {
    await asActing(f.frame.page(), async () => {
      await input.focus();
      await input.fill('');
      if (q) await input.pressSequentially(q, { delay: 25 });
      else await input.press('ArrowDown');
    });
    const { labels } = await readOptions(f, input, q ? 4000 : 1500);
    labels.forEach(l => seen.add(l));
    return labels;
  };
  // 1. The whole list (short lists: Degree, Yes/No, months), 2. the answer's key word, 3. each alternative's.
  // An employer is searched by its name only ("Rosso Bistro").
  // A yes/no answer is never typed: the list is only opened, and if it isn't Yes/No the question is the user's.
  const yn = !plan.callingCode && !!yesNo(plan.value);
  const queries = plan.employer ? [plan.employer] : yn ? [''] : ['', ...new Set([plan.value, ...(plan.alternatives || [])].map(queryOf).filter(Boolean))];
  let last = [];
  for (const q of queries) {
    const labels = await tryQuery(q);
    last = labels;
    if (yn && !hasYesNoOptions(labels.map(label => ({ label })))) {
      await clearTypeahead(f, input);
      return { ...plan, status: 'missing', action: null, kind: 'new', reason: NEEDS_YOU, options: labels.slice(0, 30) };
    }
    const pick = labels.length && (plan.employer ? pickEmployer(plan.employer, labels) : pickFrom(plan, labels, f));
    if (!pick) continue;
    const r = await pickAndCheck(f, input, pick.option, labels);
    if (r) return { ...plan, ...r, options: [...seen] };
    if (pick.nearest) return { ...plan, status: 'check', value: pick.option.label, reason: `nearest to "${plan.value}"` };
    return { ...plan, value: pick.option.label };
  }
  // An employer not in the list: "Other", but only when a box right after it takes the name.
  if (plan.employer) {
    const other = last.findIndex(l => /^other\b/i.test(l.trim()));
    if (other >= 0 && plan.otherBox) {
      const r = await pickAndCheck(f, input, { label: last[other], i: other }, last);
      if (r) return { ...plan, ...r, options: [...seen] };
      return { ...plan, status: 'filled', value: last[other], otherFor: plan.value, reason: `"${plan.employer}" isn't listed: Other, with the name in the box after it` };
    }
    await clearTypeahead(f, input);
    return { ...plan, status: 'missing', action: null, kind: 'choice', options: [...seen].slice(0, 30),
             reason: `"${plan.employer}" isn't in the list${other >= 0 ? ' (Other has no box for the name)' : ''}: left for you` };
  }
  await clearTypeahead(f, input);
  return { ...plan, status: 'missing', action: null, reason: `no option matches "${plan.value}"`, options: [...seen].slice(0, 30) };
}
// The employer's own option only: same name, perhaps with a legal form or place ("Rosso Bistro S.r.l.").
export function pickEmployer(name, labels) {
  const n = plain(name);
  const i = labels.findIndex(l => { const p = plain(l); return p === n || p.startsWith(n + ' ') || p.split(/ (?:-|\|) /)[0] === n; });
  return i >= 0 ? { option: { label: labels[i], i } } : null;
}
// Click the option and check the box shows it. Returns null when it does, else a 'missing' result.
async function pickAndCheck(f, input, option, labels) {
  {
    const list = await listFor(f, input);
    await safeChooseOption(list.locator('[role=option]').nth(option.i));
    await settle(150);
    const shown = await shownIn(f, input);
    const pick = { option };
    if (!shownMatches(shown, pick.option.label, labels)) {
      await clearTypeahead(f, input);
      return { status: 'missing', action: null, reason: `picked "${pick.option.label}" but the box shows "${shown}"` };
    }
    return null;
  }
}

// Type, read back. The site only reformatted it (case, spaces, dashes, brackets: "06 12 34 56 78") → check.
// Anything else (a stray character): clear and retype once; still wrong → red.
const sameButFormat = (a, b) => { const n = x => String(x).toLowerCase().replace(/[\s().\-\/]/g, '').replace(/^\+?(33|39|44|49|34|1)(?=\d{9,10}$)/, '0').replace(/^00?/, ''); return n(a) === n(b); };
export async function typeAndVerify(loc, plan) {
  const want = String(plan.value);
  const read = async () => { await loc.page().waitForTimeout(120); return loc.inputValue().catch(() => null); };
  await safeFill(loc, want);
  let now = await read();
  if (now === want) return plan;
  if (now != null && sameButFormat(now, want)) return { ...plan, status: 'check', reason: 'the site changed the value' };
  await asActing(loc.page(), async () => { await loc.fill(''); await loc.fill(want); });
  now = await read();
  if (now === want) return plan;
  if (now != null && sameButFormat(now, want)) return { ...plan, status: 'check', reason: 'the site changed the value' };
  return { ...plan, status: 'missing', action: null, reason: `typed "${short(want)}" twice but the box shows "${short(now ?? '')}": fix it` };
}

async function execute(f, plan) {
  if (!plan.action) return plan;
  if (plan.action === 'upload') return doUpload(f, plan);
  const loc = locate(f);
  const consent = plan.category === 'consent';
  switch (plan.action) {
    case 'fill': return typeAndVerify(loc, plan);
    case 'choose':
      if (f.kind === 'select') { await safeSelect(loc, plan.option); return plan; }
      if (f.kind === 'radio') { await safeCheck(locate(f, plan.option.fid), { consent: true }); return plan; }
      if (f.kind === 'combobox') return chooseCustom(f, plan);
      if (f.kind === 'typeahead') return chooseTypeahead(f, plan);
      return plan;
    case 'check': await safeCheck(loc, { consent }); return plan;
    case 'uncheck': await safeUncheck(loc); return plan;
  }
  return plan;
}

// In-page: outline each field by status and show a small removable panel (main frame only).
const STYLE = `
[data-filler-status=filled]{outline:2px solid #1f9d55 !important;outline-offset:2px}
[data-filler-status=check]{outline:2px solid #d99a00 !important;outline-offset:2px}
[data-filler-status=missing]{outline:2px solid #d33b3b !important;outline-offset:2px}
[data-filler-status=optional]{outline:2px dashed #9aa0a6 !important;outline-offset:2px}`;

function markInFrame({ marks, style }) {
  if (!document.getElementById('filler-style')) {
    const s = document.createElement('style'); s.id = 'filler-style'; s.textContent = style;
    (document.head || document.documentElement).appendChild(s);
  }
  for (const m of marks) {
    for (const fid of m.fids) {
      const el = document.querySelector(`[data-filler-id="${fid}"]`); if (!el) continue;
      el.setAttribute('data-filler-status', m.status);
      const r = el.getBoundingClientRect();
      const unseen = r.width === 0 || r.height === 0 || getComputedStyle(el).opacity === '0';   // transparent file inputs over a drop zone
      if (unseen || /^(radio|checkbox)$/.test(el.type)) {
        const lab = (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)) || el.closest('label');
        if (lab && el.type !== 'file') lab.setAttribute('data-filler-status', m.status);
        else if (el.type === 'file') {        // a drop zone around a hidden file input
          let n = el.parentElement;
          for (let d = 0; d < 3 && n && !/^(FORM|BODY|HTML|MAIN)$/.test(n.tagName); d++, n = n.parentElement) {
            const z = n.getBoundingClientRect();
            if (z.width > 0 && z.height > 0) { n.setAttribute('data-filler-status', m.status); break; }
          }
        }
      }
    }
    if (m.group) { const g = document.querySelector(`[data-filler-id="${m.fids[0]}"]`)?.closest('fieldset, [role=radiogroup]'); if (g) g.setAttribute('data-filler-status', m.status); }
  }
}

function panelInFrame({ items, counts }) {
  document.getElementById('filler-panel')?.remove();
  const p = document.createElement('div');
  p.id = 'filler-panel';
  p.setAttribute('role', 'status');
  p.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:2147483647;max-width:340px;max-height:45vh;overflow:auto;' +
    'background:#fff;color:#111;border:1px solid #bbb;border-radius:8px;box-shadow:0 4px 18px rgba(0,0,0,.18);' +
    'font:12px/1.4 -apple-system,system-ui,sans-serif;padding:10px 12px';
  const head = document.createElement('div');
  head.style.cssText = 'display:flex;justify-content:space-between;gap:8px;font-weight:600;margin-bottom:6px';
  head.textContent = `Auto-fill: ${counts.filled} filled · ${counts.check} check · ${counts.missing} need you` + (counts.optional ? ` · ${counts.optional} optional left empty` : '');
  const x = document.createElement('button');
  x.type = 'button'; x.textContent = '×'; x.title = 'Hide'; x.setAttribute('aria-label', 'Hide auto-fill panel');
  x.style.cssText = 'border:0;background:none;font-size:16px;line-height:1;cursor:pointer;color:#555';
  x.onclick = () => p.remove();
  head.appendChild(x); p.appendChild(head);
  const colour = { filled: '#1f9d55', check: '#b07d00', missing: '#c62828', optional: '#80868b' };
  for (const it of items) {
    const row = document.createElement('div');
    row.style.cssText = 'padding:2px 0;border-top:1px solid #eee';
    const mark = document.createElement('span');
    mark.textContent = { filled: '✓ ', check: '? ', missing: '✗ ', optional: '– ' }[it.status] || '– ';
    mark.style.color = colour[it.status] || '#777';
    row.appendChild(mark);
    row.appendChild(document.createTextNode(it.text));
    p.appendChild(row);
  }
  p.appendChild(Object.assign(document.createElement('div'), { textContent: 'Nothing is submitted: check the page and click Submit yourself.', style: 'margin-top:6px;color:#555' }));
  document.body.appendChild(p);
}

// "If yes, please specify", "If other, please specify", "Other (please specify)": { trigger } or null.
const FOLLOW = /^\s*\(?\s*if\s+(yes|so|no|not|other|others|applicable|you (?:answered|selected|chose|ticked) ["“']?([^"”',.]+?)["”']?)\b/i;
export function followUpOf(f) {
  const l = String(f.label || f.question || '').trim();
  if (!['text', 'textarea'].includes(f.kind)) return null;
  const m = l.match(FOLLOW);
  if (m) {
    const w = m[1].toLowerCase();
    return { trigger: /^(yes|so|applicable)$/.test(w) ? 'yes' : /^(no|not)$/.test(w) ? 'no' : /^others?$/.test(w) ? 'other' : (m[2] || w).trim().toLowerCase() };
  }
  if (/^\s*others?\b.*\b(specify|describe|explain|name)\b/i.test(l)) return { trigger: 'other' };
  return null;
}
// "Retype email", "Confirm email address", "Re-enter phone", "Email (again)": { base: 'email address' }.
const CONFIRM = /^\s*(?:re-?type|re-?enter|confirm(?:ation)?(?: of)?|verify|repeat)\s+(?:your\s+)?(.+?)\s*[*✱:]?\s*$|^\s*(.+?)\s*\((?:again|confirm(?:ation)?|repeat)\)\s*[*✱:]?\s*$|^\s*(.+?)\s+(?:again|confirmation)\s*[*✱:]?\s*$/i;
export function confirmOf(f) {
  if (!['text', 'textarea'].includes(f.kind) || /password|passcode|\bpin\b|code/i.test([f.label, f.name, f.id, f.type].join(' '))) return null;
  const m = String(f.label || '').match(CONFIRM);
  const b = m && (m[1] || m[2] || m[3]);
  // A field name ("email address"), not a sentence ("Confirm that the information is true").
  return b && b.trim().split(/\s+/).length <= 4 && !/^that\b/i.test(b.trim()) ? { base: b.trim() } : null;
}
// The field a confirmation repeats: the nearest one above it (same frame) asking the same thing.
async function planConfirm(f, cf, all, outs) {
  const base = { question: f.label || '', category: 'general' };
  const same = x => { const a = plain(x.label || ''), b = plain(cf.base); return a && (a === b || a === b.replace(/ address$/, '') || b === a.replace(/ address$/, '') || (a.length > 2 && b.startsWith(a + ' '))); };
  let src = null;
  for (const x of all) if (x !== f && x.frame === f.frame && x.pos < f.pos && ['text', 'textarea'].includes(x.kind) && !confirmOf(x) && same(x) && (!src || x.pos > src.pos)) src = x;
  if (!src) return null;            // nothing above to copy: matched like any other question
  const o = outs.get(src);
  const v = o && ['filled', 'check'].includes(o.status) && o.value != null ? String(o.value) : await currentValue(src);
  if (!v) return { ...base, status: f.required ? 'missing' : 'optional', action: null, reason: `confirms "${src.label}", which is empty` };
  return { ...base, status: 'filled', action: 'fill', value: v, source: 'copy', row: `same as "${src.label}"`, score: 1 };
}

// The question a follow-up belongs to: the nearest field before it on the page (same frame).
function nextQuestion(f, all) {
  let best = null;
  for (const x of all) if (x.frame === f.frame && x !== f && x.pos < f.pos && !['file', 'uploadButton'].includes(x.kind) && !followUpOf(x) && (!best || x.pos > best.pos)) best = x;
  return best;
}
async function currentValue(f) {
  if (f.kind === 'radio') { const o = await Promise.all(f.options.map(async o => (await locate(f, o.fid).isChecked().catch(() => false)) ? o.label : null)); return o.find(Boolean) || ''; }
  if (f.kind === 'combobox' || f.kind === 'typeahead') return locate(f).evaluate(el => {
    for (let n = el.parentElement, d = 0; n && d < 5; n = n.parentElement, d++) { const v = n.querySelector('[class*="single-value" i], [class*="singleValue"], [data-automation-id=selectedItem]'); if (v) return v.textContent.trim(); }
    return (el.value || el.innerText || '').trim();
  }).catch(() => '');
  if (f.kind === 'select') return locate(f).evaluate(el => el.options[el.selectedIndex]?.textContent.trim() || '').catch(() => '');
  if (f.kind === 'checkbox') return (await locate(f).isChecked().catch(() => false)) ? 'Yes' : 'No';
  return locate(f).inputValue().catch(() => '');
}
// Filled only when the question before it got the triggering answer; never from an unrelated row.
async function planFollowUp(f, fu, all, outs, pack, ctx) {
  const parent = nextQuestion(f, all);
  const pq = parent ? (outs.get(parent)?.question || parent.label || parent.question || '') : '';
  const out = parent && outs.get(parent);
  const v = out && ['filled', 'check'].includes(out.status) ? String(out.value ?? '') : parent ? await currentValue(parent) : '';
  const hit = fu.trigger === 'yes' || fu.trigger === 'no' ? yesNo(v) === fu.trigger : fu.trigger === 'other' ? /\bother\b/i.test(v) : plain(v).includes(plain(fu.trigger));
  const base = { question: f.label || '', category: 'general' };
  if (!hit) return { ...base, status: 'blank', action: null, reason: `follow-up to "${short(pq, 50)}": only when that is answered "${fu.trigger}"` };
  if (out?.otherFor) return { ...base, status: 'filled', action: 'fill', value: out.otherFor, source: out.source, row: out.row, score: 1 };
  const d = decide(f, pack, ctx);
  // Only a row or job answer about this follow-up itself, never a date or answer from elsewhere.
  if (['filled', 'check'].includes(d.status) && (d.score ?? 0) < 0.85) return { ...base, status: f.required ? 'missing' : 'optional', action: null, reason: `follow-up to "${short(pq, 50)}" answered "${fu.trigger}": not in bank` };
  return d;
}

const short = (v, n = 60) => { v = String(v ?? ''); return v.length > n ? v.slice(0, n - 1) + '…' : v; };

// A field's identity that survives a single-page app re-rendering it (React ids change, labels don't).
function fieldKey(f) {
  const opts = (f.options || []).map(o => o.label).join('/') || (f.groupOptions || []).join('/');
  return [f.kind, plain(f.question || ''), plain(f.label || f.placeholder || ''), f.name && !/^(_r_|:r)/.test(f.name) ? f.name : '', f.type, plain(opts)].join('|');
}
const pageKeyOf = url => { try { const u = new URL(url); return u.origin + u.pathname; } catch { return url; } };

// A tick or a choice needs a source: an answer-sheet row or a job answer. Unticking and the opt-out
// defaults ("No" to marketing) give nothing away and need none.
function needsSource(plan) {
  if (!['check', 'choose'].includes(plan.action) || plan.row) return false;
  return !(plan.source === 'rule' && (plan.value === 'unticked' || yesNo(plan.value) === 'no'));
}

const VIA = { consents: 'Consents', jobAnswer: 'job answer', bank: 'sheet', adapter: 'sheet', copy: 'copied' };
const via = out => out.row ? ` ← ${VIA[out.source] || out.source}: "${short(out.row, 50)}"` : out.source === 'rule' ? ' ← default: opt-ins off' : '';
const CHOICE = new Set(['checkbox', 'radio', 'select', 'combobox', 'typeahead']);

/**
 * memory: Map(page path → { fields: Map(key → status), items: [] }) kept for the whole run, so a step a
 * single-page app re-renders is never acted on twice; its fields are only re-outlined.
 */
export async function fillPage(page, entry, { pack, report, learner, memory = new Map() }) {
  const all = await collectFields(page);
  if (!all.length) return { lines: [], count: 0 };
  const pk = pageKeyOf(entry.url);
  if (!memory.has(pk)) memory.set(pk, { fields: new Map(), items: new Map() });
  const mem = memory.get(pk);
  const seenNow = new Map(), fields = [], again = [];
  for (const f of all) {
    const k0 = fieldKey(f), n = (seenNow.get(k0) || 0) + 1;
    seenNow.set(k0, n);
    f.key = k0 + '#' + n;
    if (mem.fields.has(f.key)) again.push(f); else fields.push(f);
  }
  for (const f of again) learner?.retrack(f.frame, f, f.key);
  // A GPA scale field on the page: its options decide which grade goes in the GPA box.
  const scaleF = all.find(f => /\bscale\b|out of/i.test(f.label || '') && /gpa|grade|average/i.test([f.label, f.section, f.name, f.id].join(' '))
    && (['select', 'combobox', 'typeahead', 'radio'].includes(f.kind) || /^\s*(gpa |grade )?scale\b|what scale/i.test(f.label || '')));
  const gpaScale = !scaleF ? null : scaleF.options?.length ? scaleF.options.map(o => o.label) : scaleF.kind === 'typeahead' || scaleF.kind === 'combobox' ? ['4.0'] : 'free';   // options unknown until opened: the 4.0 pair, which every scale menu has
  const ctx = { region: pack.job.region, callingCodeSelect: all.some(isCallingCodeSelect), gpaScale, ...(await pageContext(page)) };
  const lines = [];
  const done = [];
  // Follow-ups ("If yes…", "If other, please specify") come last: they depend on the question before them.
  const outs = new Map();
  // Confirmation boxes ("Retype email") come last of all: they copy the field above them.
  const late = f => followUpOf(f) || confirmOf(f);
  const ordered = [...fields.filter(f => !late(f)), ...fields.filter(f => followUpOf(f)), ...fields.filter(f => !followUpOf(f) && confirmOf(f))];
  const touched = new Set();       // one element, one fill per pass (a field collected twice is skipped)
  for (const f of ordered) {
    if (touched.has(f.fid)) continue;
    touched.add(f.fid);
    let plan;
    const fu = followUpOf(f), cf = !fu && confirmOf(f);
    if (['file', 'uploadButton'].includes(f.kind)) plan = planUpload(f, all, pack.files);
    else if (fu) plan = await planFollowUp(f, fu, all, outs, pack, ctx);
    else if (cf) plan = await planConfirm(f, cf, all, outs);     // null: nothing above to copy
    if (!plan) {
      plan = decide(f, pack, ctx);
      if (plan.employer) plan.otherBox = all.some(x => x.frame === f.frame && x.pos > f.pos && x.pos - f.pos < 400 && ['text', 'textarea'].includes(x.kind)
        && followUpOf(x)?.trigger === 'other' && nextQuestion(x, all) === f);
    }
    if (needsSource(plan))
      plan = { ...plan, status: f.required ? 'missing' : 'optional', action: null, ticked: false,
               reason: 'no answer-sheet row or job answer to take it from: not ticked' };
    let out;
    try { out = await execute(f, plan); }
    catch (e) {
      out = { ...plan, status: 'missing', action: null, ticked: false,
              reason: e instanceof Refused ? e.message : `couldn't fill: ${String(e.message).split('\n')[0]}` };
    }
    done.push({ f, out });
    outs.set(f, out);
  }

  // Report, terminal lines, unanswered, ticked boxes.
  for (const { f, out } of done) {
    const label = out.question;
    entry.fields.push({
      label, kind: f.kind, name: f.name || undefined, id: f.id || undefined, required: f.required || undefined,
      value: ['filled', 'check'].includes(out.status) ? out.value : undefined,
      source: out.source, row: out.row, score: out.score, status: out.status, reason: out.reason, options: out.options,
    });
    mem.fields.set(f.key, out.status);
    const tickedNow = out.ticked && out.action === 'check' && ['filled', 'check'].includes(out.status);
    if (tickedNow || (out.ticked && f.kind === 'radio' && out.action === 'choose' && out.status !== 'missing')) {
      report.ticked.push({ label, page: entry.url, source: out.source, row: out.row });
      lines.push(`☑ Ticked: ${short(label, 90)}${f.kind === 'radio' ? ` → ${out.value}` : ''}${via(out)}`);
    } else if (out.status === 'filled' && out.category === 'file') lines.push(`📎 ${short(label)} → ${out.value}${out.replaces ? ` (replaced ${out.replaces})` : ''}${out.parse ? ` (${out.parse})` : ''}`);
    else if (out.status === 'filled') lines.push(`✓ ${short(label)} → ${short(out.value)}${CHOICE.has(f.kind) ? via(out) : ''}`);
    else if (out.status === 'check') lines.push(`? ${short(label)} → "${short(out.value)}" (${(out.score ?? 0).toFixed(2)}, check${out.reason ? ': ' + out.reason : ''})${CHOICE.has(f.kind) ? via(out) : ''}`);
    else if (out.status === 'missing') lines.push(`✗ "${short(label)}" → ${out.reason}`);
    else lines.push(`– ${short(label)} → ${out.status === 'blank' ? 'left blank (answer sheet)' : out.reason}`);   // optional, blank, skipped
    // Optional questions nothing answered are listed too (marked optional), so they can join the answer sheet.
    let item = null;
    if (['missing', 'optional'].includes(out.status) && !['selfid', 'marketing', 'file'].includes(out.category)) {
      // A box of a group (locations, roles): the group's question, once, with its options.
      const group = f.kind === 'checkbox' && f.groupSize > 1 && f.question;
      const uq = group ? f.question : label;
      const key = uq + '|' + entry.url;
      item = report.unanswered.find(u => u.question + '|' + u.page === key);
      if (!item) {
        item = { question: uq, page: entry.url, reason: out.reason };
        if (group) item.options = f.groupOptions;
        else if (out.options?.length) item.options = out.options;
        if (f.required) item.required = true;
        if (out.status === 'optional') item.optional = true;
        item.kind = kindOf(out);
        if (isJobSpecific(out, companyNames(pack.job.company))) item.jobSpecific = true;
        report.unanswered.push(item);
      }
    }
    learner?.track(f.frame, f, out, entry.url, item, f.key);
  }

  // Highlights per frame (re-rendered fields get their remembered outline), panel in the main frame
  // listing everything handled on this page so far.
  const byFrame = new Map();
  const mark = (f, st) => {
    const status = ['filled', 'check', 'missing', 'optional'].includes(st) ? st : 'seen';
    const fids = f.kind === 'radio' ? f.options.map(o => o.fid) : [f.fid];
    if (!byFrame.has(f.frame)) byFrame.set(f.frame, []);
    byFrame.get(f.frame).push({ fids, status, group: f.kind === 'radio' });
  };
  for (const { f, out } of done) mark(f, out.status);
  for (const f of again) mark(f, mem.fields.get(f.key));
  const ORDER = ['missing', 'check', 'filled', 'optional'];
  for (const { f, out } of done) if (ORDER.includes(out.status))
    mem.items.set(f.key, { status: out.status, text: ['missing', 'optional'].includes(out.status) ? `${short(out.question, 70)}: ${short(out.reason, 70)}` : `${short(out.question, 50)} → ${short(out.value, 40)}` });
  const items = [...mem.items.values()].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));
  const counts = { filled: 0, check: 0, missing: 0, optional: 0 };
  for (const it of items) counts[it.status]++;
  await asActing(page, async () => {
    for (const [frame, marks] of byFrame) await frame.evaluate(markInFrame, { marks, style: STYLE }).catch(() => {});
    if (done.length || !(await page.$('#filler-panel').catch(() => null))) await page.mainFrame().evaluate(panelInFrame, { items, counts }).catch(() => {});
  });
  return { lines, count: fields.length, uploads: all.filter(f => ['file', 'uploadButton'].includes(f.kind)).length };
}
