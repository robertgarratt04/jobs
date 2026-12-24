// Cookie banners: when the answer sheet's cookie row says decline/reject, click the banner's
// "Reject all" / "Decline optional cookies" button. Never accepts. Without such a row, leaves the
// banner for the user. Either way it says so in the terminal and the report.
import { safeClick, Refused } from './guard.js';

const REJECT = /^(reject( all)?( optional| non.?essential| additional)?( cookies)?|decline( all)?( optional| non.?essential| additional)?( cookies)?|refuse( all)?( cookies)?|deny( all)?|(use )?(only )?(strictly )?(necessary|essential|required)( cookies)?( only)?|continue without accepting|tout refuser|refuser( tout)?|rifiuta( tutti| tutto)?|alle ablehnen|ablehnen|rechazar( todo| todas)?)$/i;
const ACCEPT = /^(accept|allow|agree)( all)?( cookies)?$|^(accepter|accetta|akzeptieren|aceptar)/i;
const CMP_REJECT = ['#onetrust-reject-all-handler', '#CybotCookiebotDialogBodyButtonDecline', '#didomi-notice-disagree-button', '.cky-btn-reject', '[data-testid="uc-deny-all-button"]'];

export function cookieRule(bank = []) {
  const row = bank.find(r => /cookie/i.test(r.question || ''));
  if (!row) return { row: null, decline: false };
  const a = String(row.answer || '');
  return { row, decline: /decline|reject|refuse|deny|necessary only|essential only/i.test(a) && !/^\s*(accept|allow)/i.test(a) };
}

// True when the element sits in something about cookies (walks up through shadow roots).
function inCookieLayer(el) {
  let n = el;
  for (let i = 0; n && i < 12; i++) {
    const id = (n.id || '') + ' ' + (typeof n.className === 'string' ? n.className : '');
    if (/cookie|consent|onetrust|cybot|didomi|usercentrics|truste|cmp|gdpr/i.test(id)) return true;
    const t = (n.innerText || n.textContent || '');
    if (t.length < 4000 && /cookie/i.test(t) && i > 0) return true;
    n = n.parentElement || (n.getRootNode && n.getRootNode().host) || null;
  }
  return false;
}

async function find(page, re, ids = []) {
  for (const frame of page.frames()) {
    const cands = [frame.getByRole('button', { name: re }), frame.getByRole('link', { name: re }), ...ids.map(s => frame.locator(s))];
    for (const c of cands) {
      const n = await c.count().catch(() => 0);
      for (let i = 0; i < n; i++) {
        const el = c.nth(i);
        if (!(await el.isVisible().catch(() => false))) continue;
        if (await el.evaluate(inCookieLayer).catch(() => false)) return el;
      }
    }
  }
  return null;
}

// -> null (no banner) | { action: 'rejected' | 'left', button?, reason? }
export async function handleCookies(page, rule) {
  const reject = await find(page, REJECT, CMP_REJECT);
  const accept = reject ? null : await find(page, ACCEPT);
  if (!reject && !accept) return null;
  if (!rule.row) return { action: 'left', reason: 'no cookie row in the answer sheet' };
  if (!rule.decline) return { action: 'left', reason: `answer sheet says "${rule.row.answer}": you choose` };
  if (!reject) return { action: 'left', reason: 'no Reject or Decline button on the banner' };
  const button = (await reject.innerText().catch(() => '')).replace(/\s+/g, ' ').trim() || 'Reject';
  try { await safeClick(reject); }
  catch (e) { return { action: 'left', reason: e instanceof Refused ? e.message : `couldn't click "${button}"` }; }
  return { action: 'rejected', button };
}
