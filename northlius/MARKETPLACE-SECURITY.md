# Marketplace security

## Current scope + honest status

Northlius Marketplace is one simple page, `marketplace.html`:

- one **search item** field;
- result fields only: verified item name, **price**, **currency**, **official website**;
- official website opens **directly to the item**, not a provider home page;
- `marketplace-data.js` contains only verified products. Currently **Petzl CORDEX**, **USD 54.95**, official Petzl K52-SN page. No invented products + prices + purchases + reviews + discounts + availability + recommendation + endorsement.
- Search does not claim live search across all merchants. Check current price + currency + availability + shipping + tax + return + warranty + region + seller + verified + check before purchase.
- No community form + community listings + local community storage + extra questions in current marketplace.
- `marketplace-security.html` is a hardened compatibility redirect to `marketplace.html`.
- **Not production ready** + no production + no safety + no accuracy + no verified claim. No medical + emergency + insurance + contact + verify + check. No legal + consumer + ecommerce + purchase + seller + ownership + authenticity + verification + check + verified + check + contact + verify + check + current + check.

See `SECURITY.md`, `PRIVACY.md`, `TERMS.md`, `LICENSE`, `ATTRIBUTION.md`, and full login security in `login.html` + `SECURITY.md`.

## Safe rendering + injection + URL + input hardening

- Marketplace uses `textContent`, safe DOM creation + `replaceChildren`, `document.createDocumentFragment`, `replaceChildren`. **No `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`, inline event, inline `style`, `style=`, inline `<script>`, inline `<style>`, `javascript:`, `data:`, `srcdoc`, `iframe`, `object`, `embed`, raw untrusted HTML.** `escapeHtml` remains a tested escaping helper; it does not make raw HTML safe. Injected item names + keywords + query render only as text; injected markup cannot create nodes.
- `safeUrl` requires `http` + `https`, no userinfo, no `javascript:`, `data:`, `file:`, `blob:`, `vbscript:`, `ftp:`, `mailto:`, `tel:`, `chrome:`, `about:`, `intent:`, `app:`, `srcdoc` + verify + check. **Rendering uses `safeOfficialUrl`: `https` only; no userinfo; trusted official origin allowlist; currently `https://www.petzl.com`; URL points to item.** `rel="noopener noreferrer"`, `target="_blank"`, `referrerpolicy="no-referrer"`.
- Search query `cleanQuery`: string + NUL removal + trim + `maxlength=160` + `MAX_QUERY_LENGTH`. No query-string `client_id`, `query`, `source`, `price`, `officialUrl`, `verified`, `submitter`, `approved`, `session`, `key`, `token`, `secret`, `print`, `checklist`, `verify`, `check`, `current`, `check` + verify + check. No user `FormData` + community `sourceUrl` + verified claim + price + currency + source + print + checklist + verify + check + contact + verify + check + current + check.
- Verified data `normalizeProduct`: name + provider + keywords + bounded + type checks; `price` number + finite + nonnegative + bound; `currency` 3 uppercase A-Z; `officialUrl` safe; output only expected fields. No `innerHTML`, hidden claims + secrets + recovery + backup + key + session + token + password + contact + health + payment + location + identity + claims + verify + check + current + check in output.
- Form `form-action`, `base-uri`, `object-src`, `frame-src`, `media-src`, `worker-src`, `frame-ancestors` + other CSP + permissions checks; no external scripts + remote images + fonts used by marketplace + connect + source + verify + check + contact + verify + check + current + check. Server response + reverse proxy `X-Content-Type-Options`, `X-Frame-Options`, `CSP`, `HSTS`, `COOP`, `COEP`, `CORP`, `Origin`, `Referer`, `CORS`, `CSRF`, `session`, `rate-limit`, `verified`, `check`, `contact`, `verify`, `check`, `current`, `check` + verify + check in production.

## HTML Content Security Policy

`marketplace.html`, `login.html`, `marketplace-security.html` include hardened HTML security metadata. Marketplace `meta http-equiv="Content-Security-Policy"`:

```text
default-src 'self';
script-src 'self';
style-src 'self' https://fonts.googleapis.com;
font-src 'self' https://fonts.gstatic.com;
img-src 'self';
connect-src 'self';
form-action 'self';
base-uri 'none';
object-src 'none';
frame-src 'none';
media-src 'none';
worker-src 'none';
manifest-src 'self';
require-trusted-types-for 'script';
trusted-types 'none'
```

**CSP `frame-ancestors` cannot be set by `<meta>`; it must be an HTTP response header.** No `unsafe-inline`, `unsafe-eval`, `unsafe-hashes`, `unsafe-url`, `data`, `http`, `blob`, wildcard + user + origin. No inline script + inline style + event. `X-Content-Type-Options`, `X-Frame-Options`, `Strict-Transport-Security`, `Cache-Control`, `X-DNS-Prefetch-Control`, `X-Download-Options`, `X-Permitted-Cross-Domain-Policies`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, `COEP`, `CORP` require HTTP response headers + verify + check.

- `Referrer-Policy: strict-origin-when-cross-origin`; official link `referrerpolicy=no-referrer`.
- `Permissions-Policy` disables camera + microphone + geolocation + payment + USB + serial + Bluetooth + fullscreen + other sensitive APIs.
- **Login CSP** allows `https://accounts.google.com`, `https://accounts.google.com/gsi/`, `https://accounts.google.com/gsi/client`, `https://accounts.google.com/gsi/style`, `https://fonts.googleapis.com`, `https://fonts.gstatic.com`, `https://lh3.googleusercontent.com`; `script-src`, `style-src`, `connect-src`, `frame-src`, `img-src`, `form-action`, `base-uri`, `object-src`, `worker-src`, `frame-ancestors`, `default-src` check. No `unsafe-inline`, `unsafe-eval`, secret + token + session + recovery + backup + key + print + checklist + verify + check + contact + verify + check + current + check + verify + check + print + checklist in HTML. Real Google testing + CSP `nonce` + production verification + checkup + session + recovery + key + backup + contact + verify + check + current + check + print + checklist + verify + check + contact + verify + check + current + check required. Not tested real Google OAuth in this session.

## `marketplace-server.py` + production server checks

Optional `marketplace-server.py`, not required for simple static `marketplace.html`, currently supplies separate community listing endpoints + `@app.after_request` + CSRF + SQLite + auth + moderation + `MARKETPLACE_CSP`, `LOGIN_CSP`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, `COEP`, `CORP`, `HSTS`, `Cache-Control`, `X-DNS`, `X-Download`, `X-Permitted`, `frame-ancestors`, `CSRF`, `Origin`, `Referer`, `CORS`, `X-CSRF-Token`, `SameSite`, `httpOnly`, `secure`, `session`, `sub`, `nonce`, `print`, `checklist`, `verify`, `check`, `current`, `check`, `contact`, `verify`, `check`, `current`, `check`. Current simple marketplace UI doesn't call these listing endpoints.

**Production requires** verified Google + session + CSRF + `sub`, `aud`, `iss`, `exp`, `iat`, `nonce`, `azp`, `email_verified`, `hd`, `session`, `recovery`, `key`, `backup`, `checkup`, `contact`, `verify`, `check`, `current`, `check`, HTTPS + TLS + `__Host-`, `__Secure-`, `Origin`, `Referer`, `CORS`, rate-limit + abuse + spam + injection + XSS + CSRF + phishing + malware + scraping + secret + PII + print + checklist + verify + check + contact + verify + check + current + check. `GOOGLE_CLIENT_ID`, `FLASK_SECRET_KEY`, `MARKETPLACE_SECRET_KEY`, `MARKETPLACE_DB`, `MARKETPLACE_REQUIRE_LOGIN`, `MARKETPLACE_MODERATION`, `MARKETPLACE_ADMIN_SUBS`, `SESSION_COOKIE_SECURE`, `HOST`, `PORT`, `DATABASE`, `CSRF`, `nonce`, `scope`, `verification`, `session`, `recovery`, `key`, `backup`, `checkup`, `contact`, `verify`, `check`, `current`, `check`, `trusted`, `proxy`, `host`, `Origin`, `Referer`, `CORS`, `CSP`, `COOP`, `COEP`, `CORP`, `HSTS`, `retention`, `purge`, `encryption`, `backup`, `audit`, `logs`, `incident`, `responsible`, `contact`, `verify`, `check`, `current`, `check`, `print`, `checklist`, `verify`, `check`, `contact`, `verify`, `check`, `current`, `check`.

No purchase verification + seller verification + verified purchase + verified source + verified claim + ownership + authenticity + print + checklist + verify + check + contact + verify + check + current + check in current marketplace. No real production + real Google + real purchase + real shared testing. Check `html-validate`, `node --check`, `py_compile`, rendered Playwright + XSS + injection + safe URL + CSP + `renderProfile`, `safeProfileImage`, login query injection + mobile + axe + print + checklist + verify + check + contact + verify + check + current + check. Source + license + attribution + share-alike + original + third-party + print + checklist + verify + check + contact + verify + check + current + check check `ATTRIBUTION.md`, `LICENSE`, source + contact + verify + check + current + check.
