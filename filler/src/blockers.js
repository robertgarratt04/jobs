// Detects things only the user may handle: logins, account creation, one-time codes, CAPTCHAs.
// The tool never types into them; it pauses until they press Enter.

const CAPTCHA_SRC = /captcha|challenges\.cloudflare\.com|turnstile|arkoselabs|funcaptcha/i;

// Runs inside a frame. Returns [{ kind, detail }].
function scan(CAPTCHA_SRC_SOURCE) {
  const CAP = new RegExp(CAPTCHA_SRC_SOURCE, 'i');
  const visible = el => {
    if (!el || !el.isConnected) return false;
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width >= 20 && r.height >= 20;
  };
  const out = [];
  const pws = [...document.querySelectorAll('input[type=password]')].filter(visible);
  if (pws.length) {
    // Sign-up rather than sign-in: two password boxes (password + confirm), or the page says so.
    const words = [document.title, ...[...document.querySelectorAll('h1, h2, h3, legend, button, [role=button], label')].filter(visible).map(e => e.innerText)].join(' ');
    const signup = pws.length >= 2 || /create (an |your |a new )?(candidate |new )?(account|profile)|sign ?up|\bregister\b|registration|new (user|candidate)|confirm (your )?password|re-?type (your )?password|re-?enter (your )?password/i.test(words);
    out.push({ kind: 'login', detail: 'password field', signup });
  }
  const code = [...document.querySelectorAll('input')].find(i => visible(i) && (
    i.autocomplete === 'one-time-code' ||
    /otp|one.?time|verification.?code|security.?code|passcode/i.test([i.name, i.id, i.placeholder, i.getAttribute('aria-label')].join(' '))));
  if (code) out.push({ kind: 'code', detail: 'one-time code field' });
  const cap = [...document.querySelectorAll('iframe')].find(f =>
    CAP.test(f.src || '') && visible(f) && !f.closest('.grecaptcha-badge'));   // invisible reCAPTCHA's badge needs nothing
  const capBox = [...document.querySelectorAll('.g-recaptcha, .h-captcha, .cf-turnstile, [data-sitekey]')]
    .find(el => visible(el) && !el.closest('.grecaptcha-badge') && el.getAttribute('data-size') !== 'invisible');
  if (cap || capBox) out.push({ kind: 'captcha', detail: cap ? new URL(cap.src, location.href).hostname : 'captcha widget' });
  return out;
}

export async function findBlockers(page) {
  const found = [];
  for (const frame of page.frames()) {
    if (frame !== page.mainFrame() && CAPTCHA_SRC.test(frame.url())) continue; // the challenge's own frame
    const r = await frame.evaluate(scan, CAPTCHA_SRC.source).catch(() => []);
    found.push(...r);
  }
  const seen = new Set();
  return found.filter(b => !seen.has(b.kind) && seen.add(b.kind));
}

export const PAUSE_MESSAGE = 'Log in / solve this yourself, then press Enter here';
export const SIGNUP_MESSAGE = 'Create your account / sign in yourself, then press Enter here';
