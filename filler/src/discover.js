// The company application page to remember as the job's Application link (discoveredApplyUrl):
// never a login, sign-up or password page, and never with session or token parameters.

const AUTH_URL = /(^|[/_.-])(log-?in|log-?on|sign-?in|sign-?on|sign-?up|signup|register|registration|create-?account|new-?account|password|forgot|reset|sso|saml|oauth2?|openid|authorize|authenticate|auth)([/_.?#-]|$)/i;
const AUTH_TEXT = /\b(log ?in|log ?on|sign ?in|sign ?up|register|registration|create (an |your |a candidate )?account|forgot( your)? password|reset( your)? password|set (a |your )?password|verify your email)\b/i;

export function isAuthPage({ url, blockers = [], title = '', headings = '' }) {
  if (blockers.some(b => b === 'login' || b === 'code' || b?.kind === 'login' || b?.kind === 'code')) return true;
  try {
    const u = new URL(url);
    if (AUTH_URL.test(u.pathname) || AUTH_URL.test(u.hash)) return true;
  } catch { return true; }
  return AUTH_TEXT.test(`${title} ${headings}`);
}

const TOKEN_KEY = /^(sid|ssid|session|sess|sessid|sessionid|session_id|jsessionid|phpsessid|aspsessionid\w*|token|access_token|accesstoken|id_token|refresh_token|auth|auth_token|authtoken|authorization|code|state|nonce|signature|sig|ticket|otp|apikey|api_key|key|csrf|_csrf|csrf_token|xsrf|password|pwd|secret|samlresponse|samlrequest|relaystate|jwt|bearer|hash|magic|login_token)$/i;
const TOKENISH = /token|session|csrf|xsrf|nonce|secret|password|signature|jwt|bearer|saml/i;
const isTokenKey = k => TOKEN_KEY.test(k) || TOKENISH.test(k);

// Removes session/token parameters (query, ;jsessionid path parameters, token-bearing hash). Keeps the rest.
export function cleanUrl(url) {
  const u = new URL(url);
  u.pathname = u.pathname.replace(/;(jsessionid|sessionid|sid)=[^/?#]*/gi, '');
  for (const k of [...new Set(u.searchParams.keys())]) if (isTokenKey(k)) u.searchParams.delete(k);
  if (u.hash) {
    const h = new URLSearchParams(u.hash.slice(1).replace(/^[!/]*\??/, ''));
    if ([...h.keys()].some(isTokenKey)) u.hash = '';
  }
  return u.toString();
}

export async function pageInfo(page) {
  const title = await page.title().catch(() => '');
  const headings = await page.evaluate(() => [...document.querySelectorAll('h1, h2')].slice(0, 6).map(h => h.innerText).join(' | ')).catch(() => '');
  return { title, headings };
}
