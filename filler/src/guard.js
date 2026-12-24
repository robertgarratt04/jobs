import { valueOf } from './learn.js';

// The never-submit guard. Two layers:
// 1. In Node: every click or tick the tool makes goes through safeClick / safeCheck, which refuse
//    anything that could send the application or accept account terms.
// 2. In the page (init script, every frame): while the tool is acting (data-filler-acting="1" on
//    <html>), clicks on submit-like controls, form submits and Enter in fields are cancelled.
//    The user's own clicks happen while the flag is off and are never touched.

export const SUBMIT_RE = /submit|apply|send|finish|complete|envoyer|soumettre|postuler|valider|bewerben|absenden|abschicken|invia|candidati|candidatura|enviar|inscri/i;
export const TERMS_RE = /terms|conditions|privacy (policy|notice)|i agree|accept|consent|nutzungsbedingungen|datenschutz|cgu|termini|condizioni/i;

export function isSubmitLike({ text = '', type = '', tag = '', inForm = false } = {}) {
  type = String(type).toLowerCase(); tag = String(tag).toLowerCase();
  if (tag === 'input' && (type === 'submit' || type === 'image')) return true;
  if (tag === 'button' && (type === '' || type === 'submit') && inForm) return true;
  return SUBMIT_RE.test(text);
}

export const isTermsBox = label => TERMS_RE.test(String(label || ''));
// Terms & Conditions / Terms of Use: refused even when the answer sheet's consents would allow a tick.
export const TC_RE = /terms\s*(and|&)\s*conditions|terms of (use|service)|\bT\s?&\s?Cs?\b|general (terms|conditions)|nutzungsbedingungen|\bAGB\b|conditions g[ée]n[ée]rales|\bCGU\b|termini e condizioni|condizioni (generali|d'uso)|t[ée]rminos y condiciones|t[ée]rminos de uso/i;

// Describe the control a locator points at, from inside the page.
async function describe(locator) {
  return locator.evaluate(el => {
    const b = el.closest('button, input, a, [role=button], [role=link], [role=menuitem], label') || el;
    const lab = (b.id && document.querySelector(`label[for="${CSS.escape(b.id)}"]`)) || b.closest('label')
      || (b.getAttribute('aria-labelledby') && document.getElementById(b.getAttribute('aria-labelledby')));
    return {
      tag: b.tagName,
      type: b.getAttribute('type') || '',
      inForm: !!b.form || !!b.closest('form'),
      text: [b.innerText, b.value, b.getAttribute('aria-label'), b.title, b.getAttribute('data-automation-id'), lab?.innerText]
        .filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(),
    };
  });
}

// The flag goes on every frame: embedded application forms (e.g. Greenhouse) live in iframes.
async function acting(page, on) {
  await Promise.all(page.frames().map(f => f.evaluate(v => {
    if (!document.documentElement) return;
    if (v) document.documentElement.dataset.fillerActing = '1'; else delete document.documentElement.dataset.fillerActing;
  }, on).catch(() => {})));
}

export class Refused extends Error {}

// Click something on the tool's behalf. Throws Refused for anything submit-like.
export async function safeClick(locator, opts = {}) {
  const d = await describe(locator);
  if (isSubmitLike(d)) throw new Refused(`Refused to click "${d.text || d.tag}": it could send the application.`);
  await asActing(locator.page(), () => locator.click(opts));
}

// Tick a checkbox or radio. Refuses terms/consent boxes unless `consent` is given: the caller has
// checked the answer sheet's Consents section says to tick it. Terms tied to creating an account are
// always refused (the user ticks those themselves).
export async function safeCheck(locator, { consent = false, accountTerms = false } = {}) {
  const d = await describe(locator);
  if (accountTerms || TC_RE.test(d.text)) throw new Refused(`Refused to tick "${d.text}": Terms & Conditions are yours to decide.`);
  if (!consent && isTermsBox(d.text)) throw new Refused(`Refused to tick "${d.text}": tick terms boxes yourself.`);
  await asActing(locator.page(), () => check(locator, true));
}

export async function safeUncheck(locator) {
  await asActing(locator.page(), () => check(locator, false));
}

// Click an option of an open list (role=option inside role=listbox). An option is not a button,
// so its words ("Applied Mathematics") don't make it submit-like; anything else is checked as usual.
export async function safeChooseOption(locator) {
  const ok = await locator.evaluate(el => !!el.closest('[role=option]') && !!el.closest('[role=listbox]') && !el.closest('form button, [type=submit]'));
  if (!ok) return safeClick(locator);
  await asActing(locator.page(), () => locator.click());
}

// Choose an option in a native <select>.
export async function safeSelect(locator, option) {
  await asActing(locator.page(), () => locator.selectOption(option.value !== undefined ? { value: option.value } : { label: option.label }));
}

async function check(locator, on) {
  // Custom-styled boxes hide the input: fall back to clicking its label.
  try { await locator.setChecked(on, { timeout: 2000 }); }
  catch {
    const lab = locator.locator('xpath=ancestor::label[1]');
    const id = await locator.getAttribute('id');
    const target = (await lab.count()) ? lab : id ? locator.page().locator(`label[for="${id}"]`) : null;
    if (!target) throw new Error('checkbox not clickable');
    await target.first().click();
    if ((await locator.isChecked()) !== on) throw new Error('checkbox did not change');
  }
}

// Type into a field without pressing Enter (no implicit submit).
export async function safeFill(locator, value) {
  await asActing(locator.page(), () => locator.fill(String(value)));
}

// Run page-changing work with the in-page "acting" flag on. The flag is cleared in a later task so the
// page's mutation watcher, which runs after the change, still sees it and ignores the tool's own edits.
export async function asActing(page, fn) {
  await acting(page, true);
  try { return await fn(); }
  finally { await new Promise(r => setTimeout(r, 30)); await acting(page, false); }
}

// Runs in every frame before the page's own scripts. Also reports page changes (see watch in fill.js).
export const pageScript = `(() => {
  if (window.__fillerGuard) return; window.__fillerGuard = true;
  const RE = ${SUBMIT_RE};
  const acting = () => document.documentElement && document.documentElement.dataset.fillerActing === '1';
  const textOf = b => [b.innerText, b.value, b.getAttribute('aria-label'), b.title].filter(Boolean).join(' ');
  const danger = t => {
    const b = t && t.closest && t.closest('button, input[type=submit], input[type=image], a, [role=button]');
    if (!b) return false;
    const type = (b.getAttribute('type') || '').toLowerCase();
    if (b.tagName === 'INPUT' && (type === 'submit' || type === 'image')) return true;
    if (b.tagName === 'BUTTON' && (type === '' || type === 'submit') && b.form) return true;
    return RE.test(textOf(b));
  };
  const block = (e, why) => { e.preventDefault(); e.stopImmediatePropagation(); window.__fillerBlocked = (window.__fillerBlocked || 0) + 1; console.warn('[filler] blocked ' + why); };
  addEventListener('click', e => { if (acting() && danger(e.target)) block(e, 'click'); }, true);
  addEventListener('submit', e => { if (acting()) block(e, 'submit'); }, true);
  addEventListener('keydown', e => { if (acting() && e.key === 'Enter' && e.target && e.target.tagName === 'INPUT') block(e, 'enter'); }, true);
  for (const k of ['submit', 'requestSubmit']) {
    const orig = HTMLFormElement.prototype[k];
    HTMLFormElement.prototype[k] = function (...a) { if (acting()) { window.__fillerBlocked = (window.__fillerBlocked || 0) + 1; return; } return orig.apply(this, a); };
  }

  // Learning from the user: report what they type or pick in fields the tool collected (every frame).
  // The tool's own changes happen while acting() and are not reported.
  const VALUE_OF = ${valueOf};
  const send = el => {
    if (!el || !window.__fillerInput) return;
    const v = VALUE_OF(el); if (v === null) return;
    window.__fillerInput({ fid: el.getAttribute('data-filler-id'), name: el.getAttribute('name') || '', value: v }).catch(() => {});
  };
  // Only the user's own actions count: trusted events (not ones a site script dispatches) while the tool
  // isn't acting. A text box counts typing ('input'), not 'change', which also fires when it loses focus.
  const onInput = e => {
    if (!e.isTrusted || acting()) return;
    let el = e.target && e.target.closest ? e.target.closest('[data-filler-id]') : null;
    // Re-rendered by a single-page app, not collected again yet: a named form field still counts.
    if (!el && e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.name && !e.target.closest('#filler-panel')) el = e.target;
    if (!el) return;
    const type = (el.getAttribute('type') || '').toLowerCase();
    if (e.type === 'change' && !(el.tagName === 'SELECT' || type === 'checkbox' || type === 'radio')) return;
    send(el);
  };
  addEventListener('input', onInput, true);
  addEventListener('change', onInput, true);
  addEventListener('click', e => {                 // custom dropdowns: the button shows the choice
    if (!e.isTrusted || acting()) return;
    const lb = e.target && e.target.closest && e.target.closest('[role=listbox]');
    if (!lb || !lb.id) return;
    setTimeout(() => document.querySelectorAll('[data-filler-id][aria-controls="' + lb.id + '"]').forEach(send), 50);
  }, true);

  // Page-change watcher: debounced DOM mutations and history changes, ignored while the tool acts.
  if (window.top !== window) return;
  let t, first = 0;
  const ping = () => {
    if (acting()) return;
    clearTimeout(t);
    const now = Date.now(); if (!first) first = now;
    const wait = now - first > 4000 ? 0 : 700;   // fire at least every ~4s on pages that never stop changing
    t = setTimeout(() => { first = 0; window.__fillerChanged && window.__fillerChanged(location.href).catch(() => {}); }, wait);
  };
  const start = () => new MutationObserver(ping).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'aria-hidden', 'style', 'class'] });
  if (document.documentElement) start(); else addEventListener('DOMContentLoaded', start);
  for (const k of ['pushState', 'replaceState']) { const o = history[k]; history[k] = function (...a) { const r = o.apply(this, a); ping(); return r; }; }
  addEventListener('popstate', ping); addEventListener('hashchange', ping);
})();`;
