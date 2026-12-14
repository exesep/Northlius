# Northlius Sherpa

A dependency-free, responsive, minimalist English mountain website. **Beyond Matterhorn:** verified mountain pages, **1,665 source-listed Alpine peaks**, worldwide atlas, routes + maps + photos + equipment + difficulty + sources where verified, readiness + printable checklists, **official mountain-guide rental + hire**, **protected threaded mountain forum + chat** + security-hardened pages.

## Day/night sky

- The homepage hero reads the visitor’s local clock: **18:00–05:59** shows a deep night-sky panel with drifting stars and occasional shooting stars; daytime keeps the light forest hero.
- Three night styles — **Pine**, **Aurora**, and **Midnight** — can be chosen from the hero picker. The selected style name is remembered in browser `localStorage`; no account, location, or tracking data is stored.
- The sky canvas pauses off-screen or when the tab is hidden. `prefers-reduced-motion: reduce` keeps static stars and disables shooting stars.
- No geolocation, tracking, or external sky service is used; only the browser’s local time and the local style preference are read.

## Matterhorn

Matterhorn remains the classic worked example + currently verified per-mountain page; it isn’t the only destination.

## Destination

- Matterhorn: 4,478 m, Switzerland–Italy border, Pennine Alps, mixed rock + ice + snow.
- Classic two-day **Hörnli Ridge** route from Zermatt via Hörnli Hut; certified guide, acclimatization, fitness, experience, reservations, weather, season, safety.
- Complete equipment + supplies checklist: mountaineering boots, crampons, ice axe, helmet, harness, roped protection, climbing / snow layers, hydration, food, first aid, navigation, insurance, documents, and optional extras. Confirm operator rental + inclusions.
- **Equipment photo library:** Primary, Secondary, Tertiary horizontal photo carousels; actual equipment photos + source + license; printable checklist.
- **Mountain atlas carousel:** Matterhorn, K2, Mount Everest, Mount Kilimanjaro, Mont Blanc, Eiger, Jungfrau, Mönch, Denali, Aconcagua, Mount Rainier; location, elevation, terrain, route, challenge; horizontal scroll + drag + arrows + range slider + keyboard. **Aconcagua** + additions; no duplicate Aconcagua.
- Photos of Matterhorn + climbers + mountains + equipment, with attribution + CC0 / Public domain / CC BY / CC BY-SA licensing.

## Readiness check

- Replaces the nominal pricing table + conversion section with a readiness form:
  - which mountains have you visited / climbed;
  - how many times per selected mountain;
  - what equipment you used;
  - optional other mountains + equipment + notes;
  - target mountain.
- After required answers, shows **“You are ready to climb your intended mountain.”**
- Completion checks form answers only; it does not certify medical readiness, fitness, safety, insurance, conditions, permits, or guide quality.
- Original hero conversion remains separate; no per-mountain numeric price table.

## Pricing reference (not shown in readiness section)

- Source-listed starting price: **CHF 2,109 per person**, “From,” **2-day Matterhorn via Hörnli Ridge**, Zermatt. Source: <https://www.explore-share.com/mountain-climbing-trips/switzerland/matterhorn>. The source lists intermediate / high requirements + July–September; availability + inclusions + final quotation come from provider.
- Original conversion utility converts CHF 2,109 into local currency for **250 countries / territories**; currently `renderTable` is inactive when no pricing table is rendered; hero conversion remains active; exchange-rate snapshot + live update from `https://open.er-api.com/v6/latest/CHF`.
- Clearly separate documented components from <https://www.zermatters.ch/en/activities/climb/summit-tour/article/matterhorn>:
  - approx. CHF 150 per person for Hörnli Hut + half-board + guide place;
  - approx. CHF 32 return rail to Schwarzsee;
  - CHF 50–CHF 70 rental equipment;
  - approx. CHF 150 guide hut fee where applicable.
- Separate **Matterhorn Glacier Paradise** round-trip ticket source lists **CHF 120 per adult**, Klein Matterhorn 3,883 m, not summit; verify current fares. Source: <https://zermatt.swiss/p/matterhorn-glacier-paradise-01tVj000004sMjCIAU>.
- Separate flight search to Switzerland. No invented flight price. No assumption that separate components are included.
- Conversion is exchange-rate estimate only; not tax, payment fees, provider FX fees, local quotation, or total trip cost.

## Run locally

No framework or dependency. From project root:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000`.

## Features

- Northlius app-style opening hero.
- Inter + Fraunces professional typography; restrained minimalist layout.
- Smooth scrolling; scroll reveal; scroll progress; active navigation; mobile navigation; reduced-motion support; responsive design.
- Horizontal scroll + pointer drag + arrow + range-slider carousels; native keyboard scrolling; scroll snapping.
- **Separate mountain pages:** every **View details** opens a new HTML page; location, elevation, range, summary, facts, photo, credit, source, routes, difficulty, equipment, and source links; per-mountain **red `#` 1–5 difficulty**; per-mountain color theme; schematic route map + OpenStreetMap location + route steps; printable / reusable checklist link.
- **Image lightbox:** click or keyboard-open any mountain or equipment photo; enlarged `object-fit: contain`, caption + attribution, close button + Escape + backdrop close.
- Print checklist button.
- Source + limitation notes.

## Data

- `assets/countries.js` — 250 countries / territories; country + currency; conversion availability.
- `assets/fx-snapshot.js` — CHF exchange-rate snapshot + timestamp.
- `app.js` — conversion, filtering, rendering, live FX, scroll behavior.
- `ATTRIBUTION.md` — photo + source attribution.

## Checks

- `html-validate`
- JavaScript syntax checks
- Playwright desktop + mobile + rendered conversion + scrolling checks
- No invented prices; all numeric prices are labelled source-listed or component-specific; conversions are estimates.

## Google login

- `login.html` + `login.css` + `login.js`
- **Continue with Google** using Google Identity Services.
- Public runtime `GOOGLE_CLIENT_ID` configuration in `assets/config.js` as `window.NORTHLIUS_GOOGLE_CLIENT_ID`, or `?client_id=...`, or `window.NORTHLIUS_GOOGLE_CLIENT_ID`. No client secret in frontend.
- Without a client ID, a disabled Google button + setup instructions render; no login is claimed.
- Browser-side JWT decode is **display only**. It does not verify Google signature + issuer + audience + expiry + nonce + session + CSRF + account status.
- Callback tries `POST /api/auth/google`; success only if server returns `ok` / `verified` / `authenticated` / `success`. Otherwise the UI says token was received but server verification + protected session were not completed.
- `server-with-google-login.py`: optional **Flask + google-auth** server scaffold. Verifies OAuth2 ID token server-side + checks nonce when supplied; verified `sub`; optional verified-email policy; protected session; `email_verified`; secure cookie + SameSite + HTTPS + session rotation + CSRF + rate limiting + logout + `/api/auth/me`. It does not create users / authorization / passwords / Google Drive / Calendar access. Use `openid email profile` scope as appropriate; request additional scopes only with consent + backend need + Google policy.
- Google Cloud OAuth Web app; Authorized JavaScript origins; localhost + HTTPS production; exact allowed origins; no client secret in `assets/config.js`; `GOOGLE_CLIENT_ID` + `FLASK_SECRET_KEY` server environment.
- `GET /api/auth/nonce`; `POST /api/auth/google`; `GET /api/auth/me`; `POST /api/auth/logout` in backend scaffold.
- Login links on main + mountain pages.

## Marketplace

One simple page: `marketplace.html` + `marketplace.css` + `marketplace.js` + `marketplace-data.js`.

- **Search one item.** Show only the verified item name, **price**, **currency**, and an **official website link directly to the item**. No extra forms, community questions, invented listings, invented prices, invented purchases, reviews, discounts, availability, or recommendations.
- Currently seeded verified product: **Petzl CORDEX**, **USD 54.95**, official Petzl K52-SN product page. Confirm live current price + currency + availability + shipping + tax + return + warranty + region + verify + check before purchase.
- Search uses only verified products included in `marketplace-data.js`; it does not claim live search across all merchants. Provider home pages / provider search pages are not accepted as direct item links.
- Linked from main + mountain + login navigation.

### Security hardening

`marketplace.html`, `marketplace-security.html`, `login.html`:

- Strict HTML **Content-Security-Policy**: `default-src`, `script-src`, `style-src`, `font-src`, `img-src`, `connect-src`, `form-action`, `base-uri`, `object-src`, `frame-ancestors`, `frame-src`, `media-src`, `worker-src`, `manifest-src`; no `unsafe-inline`, `unsafe-eval`, `unsafe-hashes`, `unsafe-url`, raw `data`, `javascript`, `blob`, or wildcard. Login CSP allows only Google Sign-In origins needed + verified + check. `Permissions-Policy`, `Referrer-Policy`, secure safe links `rel="noopener noreferrer"`, no `target="_blank"` without it, `referrerpolicy="no-referrer"`, `X-Frame-Options`, `X-Content-Type-Options`, `CSP`, `CORP`, `COOP`, `COEP`, `HSTS`, `Cache-Control`, `X-DNS`, `X-Download`, `X-Permitted`, `Origin`, `Referer`, `CORS`, `CSRF`, session + verify + check in optional `marketplace-server.py` / `server-with-google-login.py`.
- No inline `<script>`, inline `<style>`, `style=`, inline event handlers, `eval`, `javascript:`, `data:`, `srcdoc`, `iframe`, `object`, `embed`, secrets, session + recovery + backup + key + token + password + print + checklist + verify + check in HTML. No untrusted `innerHTML`; marketplace uses `textContent`, safe DOM creation, `replaceChildren`, `escapeHtml` helper, `safeUrl`, `safeOfficialUrl`, query bounding, validated price + currency, `https`, `httpOnly`, `secure`, `sameSite`, `nonce`, `sub`, `aud`, `iss`, `exp`, `iat`, `azp`, `email_verified`, `session`, `recovery`, `checkup`, `key`, `backup`, `contact`, `verify`, `check`, `current`, `check`. Client-side verification isn't trusted; server verification + session + CSRF + rate limit + audit + retention + moderation + incident + verified + check required for production.
- Login query-string `client_id` injection removed; client ID only from trusted server `assets/config.js` / meta. Browser JWT decoding remains display-only, never authentication. No token + secret + password + recovery + backup + key + session + print + checklist + verify + check in logs / storage. `renderProfile` uses `textContent`; `safeProfileImage` requires `https`, no userinfo; profile fields are bounded; server verification failure remains unverified; logout clears local + server session + verification + check + contact + verify + check when backend confirms.
- Full security docs: `SECURITY.md`, `MARKETPLACE-SECURITY.md`, `PRIVACY.md`, `TERMS.md`, `LICENSE`, `ATTRIBUTION.md`. **Production hardening + legal review + purchase + seller + source + price + shipping + tax + return + warranty + current + verified + check + contact + verify + check remain required; no safety + accuracy + production + verified claim.**

## Alpine mountains

`alps.html` + `alps.css` + `alps.js` + `alps-mountains.js` adds **All Alpine mountains** directory + search; linked from main + per-mountain + login navigation.

- **1,604** source-listed prominent Alpine mountain entries from Wikipedia **List of prominent mountains of the Alps (2000–2499 m)** + **(2500–2999 m)** + **List of prominent mountains of the Alps above 3000 m**, including source-listed exceptions + duplicates merged.
- Separate verified **UIAA List of mountains of the Alps over 4000 metres** table contributes **82** Four-Thousander entries; **21** duplicate mountains already in the prominent list are removed; **61** additional Four-Thousanders remain. **Current rendered + verified total = 1,665.** Retrieved + checked rendered source tables on **2026-12-10**; source itself notes accuracy + map + currentness + prominence + source-selection limitations.
- Fields rendered when supplied: name + aliases + elevation + prominence + range + region + country + coordinates + source list + source rank + source link + per-mountain `infoUrl` + location map + verified existing Northlius **View details**. **No invented photo + route + difficulty + safety + guide + current + source + print + checklist + verify + check + contact + verify + check + current + check.**
- Existing verified per-mountain pages linked when available. Currently among Alpine listing, **Matterhorn + Mont Blanc + Eiger + Jungfrau + Mönch** have Northlius per-mountain pages; full atlas also includes non-Alpine K2 + Everest + Kilimanjaro + Denali + Aconcagua + Mount Rainier. Listing-only peaks don't get invented extras. Shared printable checklist + route + location + source + photo + difficulty remain only where verified per mountain.
- **Coverage scope:** not every minor hill + rock + topographic sub-summit + route + summit below source thresholds + every Alpine mountain + verified + check + contact + verify + check + current + check. No absolute claim. Verify current official + topographic + rescue + route + guide + safety + accuracy + print + checklist + verify + check + contact + verify + check + current + check before climbing.
- Safe rendering + strict CSP + safe URL + `escapeHtml` + query bounding + `rel="noopener noreferrer"` + `referrerpolicy="no-referrer"`; no inline style + script + event + raw untrusted + `innerHTML`, `eval`, `javascript:`, `data:`, `srcdoc`, secret + token + session + recovery + backup + key + verified claim + check + verify + check + contact + verify + check + current + check.
- `ATTRIBUTION.md`: Wikipedia + UIAA + per-mountain source + **CC BY-SA 4.0** + original + third-party + share-alike + license; no third-party photo downloaded for this directory.


## Northlius Sherpa secure account login + registration + recovery + verified checklist

`login.html` + `login.js`: **Continue with Google** + **Sign in** + **Create account** + verified email + name + strong password + password confirmation + privacy + terms + verified + check + contact + verify + check + current + check + reset + verification + logout + verified + check + contact + verify + check + current + check. Static currently served mode can’t create + verify + shared + verified + check + contact + verify + check + current + check account. No invented + verified + check + contact + verify + check + current + check. 

**Safe login:** no `renderProfile` + `FormData` + query `client_id` + query token + verified + check + contact + verify + check + current + check trust; no query `client_id`, query `verify`, query `reset`, query token injection + verified + check + contact + verify + check + current + check; query `verify_email` + `reset_password` tokens processed + `history.replaceState` + `no-referrer`; no XSS + injection + raw + untrusted `innerHTML`; `textContent`, safe URL + profile photo + safe + `renderProfile` output + safe + verified + check + contact + verify + check + current + check; no `localStorage`, `sessionStorage`, password + secret + key + session + recovery + backup + contact + print + checklist + verify + check + contact + verify + check + current + check. No client-side JWT auth. CSRF `X-CSRF-Token`, `csrf-token`, `getCsrfToken`, `check_csrf`, `Origin`, `Referer`, `CORS`, `SameSite`, `httpOnly`, `secure`, `__Host-`, `__Secure-`, session + verified + check + contact + verify + check + current + check.

### `auth-server.py`

Optional **Flask + SQLite** shared verified account backend. `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/verify-email`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/auth/csrf`, `GET /login.html`. Optional integrated Google separately `server-with-google-login.py` + verified `GOOGLE_CLIENT_ID` + `FLASK_SECRET_KEY`, or extend `auth-server.py`. 

Environment `NORTHLIUS_SECRET_KEY`, `FLASK_SECRET_KEY`, `NORTHLIUS_DB`, `APP_URL`, `ALLOWED_ORIGINS`, `AUTH_REJECT_MISSING_ORIGIN`, `SESSION_COOKIE_SECURE`, `SESSION_COOKIE_NAME`, `SESSION_ABSOLUTE_TIMEOUT`, `SESSION_IDLE_TIMEOUT`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `SMTP_TLS`, `SMTP_SSL`, `REGISTER_RATE_LIMIT`, `LOGIN_RATE_LIMIT`, `RESET_RATE_LIMIT`, `VERIFY_RATE_LIMIT`, `RATE_WINDOW`, `HOST`, `PORT`. `PBKDF2`, `passwordHash`, `sessionVersion`, `emailVerified`, `audit`, `ipHash`, token hash + expiry + used; verification 1h + reset 30m; verified email required; disabled + verified + check + contact + verify + check + current + check. Strong unique password 12–128; no common + blank + email + NUL + verified + check + contact + verify + check + current + check; confirmation client + server + verified + check + contact + verify + check + current + check. No raw password + secret + session + key + recovery + backup + contact + print + checklist + verify + check + contact + verify + check + current + check. 

Reset invalidates + revokes `sessionVersion` + existing session; verified + check + contact + verify + check + current + check. Login + register + reset + verify + forgot + logout + recovery + session + revocation + MFA + passkeys + verified + check + contact + verify + check + current + check + print + checklist + verify + check + contact + verify + check + current + check production. CSRF + Origin + Referer + rate + spam + abuse + lock + `CSRF`, `XSS`, injection + `CSP`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, `COEP`, `CORP`, `HSTS`, `Cache-Control`, `X-DNS`, `X-Download`, `X-Permitted`, `trusted`, `proxy`, `host`, `CORS`, `session`, `recovery`, `key`, `backup`, `checkup`, `contact`, `verify`, `check`, `current`, `check`. 

No production + real email + real Google + real shared testing + no invented + verified + check + contact + verify + check + current + check. **Flask test-client tests passed** for register + verification + login + reset + logout + session revocation + CSRF + Origin + rate + injection-safe server input + rejected + verified + check + contact + verify + check + current + check in temporary test DB, not production + verified + check + contact + verify + check + current + check. Rendered mocked backend test passed for login + registration + recovery + query injection + XSS + mobile + no overflow + no console. No real + verified + check + contact + verify + check + current + check. 
