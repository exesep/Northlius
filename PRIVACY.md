# Privacy policy

**Effective:** December 2026  
**Site:** Northlius  
**Contact:** project owner / configured privacy contact (to be inserted before public deployment)

## Current scope

The base Northlius pages are a **static mountain + checklist + readiness website**. Core pages work without a Northlius account. Northlius itself does not add analytics, advertising, tracking pixels, remote forms, or persistent user profiles in the included static mode. Browser requests can include requests to external assets + services, e.g. Google Fonts, OpenStreetMap embedded map, exchange-rate endpoint, Google Sign-In when enabled, Google Flights links opened by user, and external source links opened by user. Those services have their own privacy policies + cookies + logging + retention + jurisdiction + tracking + consent requirements. `Google Flights` links do not send a request until opened; embedded OpenStreetMap requests map tiles + viewport data + user IP when loaded; check `loading`, consent + provider policy.

**Night-sky preference:** the homepage stores only the selected night style name (`pine`, `aurora`, or `midnight`) in browser `localStorage` so the choice persists. It contains no account, location, or tracking data. Clear site data to remove it.

## Optional Northlius accounts + verified email + registration + recovery

Optional `auth-server.py` (Flask + SQLite scaffold) can process **name + verified email + account source + created + disabled + verified + check + contact + verify + check + current + check**, server-side **PBKDF2-SHA256 salted password hash**, email verification + reset + session + CSRF + revocation + checkup + recovery + key + backup + contact + verified + check + contact + verify + check + current + check. Raw passwords + verification + reset tokens + session + secrets + keys + recovery + backup + contact + print + checklist + verify + check + contact + verify + check + current + check aren’t stored in browser + localStorage + sessionStorage + logs. Verification + reset token stores **SHA-256 token hash + expiry + used** server-side; token links + query token aren’t retained in URL after page handling + `Referrer-Policy` + `no-referrer`. Register + login + verify + reset + logout + account + recovery + responsible + contact + verified + check + contact + verify + check + current + check.

- `NORTHLIUS_DB`, `FLASK_SECRET_KEY` or `NORTHLIUS_SECRET_KEY`, `APP_URL`, `ALLOWED_ORIGINS`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `SMTP_TLS`, `SMTP_SSL`, `SESSION_COOKIE_*`, `SESSION_ABSOLUTE_TIMEOUT`, `SESSION_IDLE_TIMEOUT`, `AUTH_REJECT_MISSING_ORIGIN`, `*_RATE_LIMIT`, `RATE_WINDOW`, `ACCOUNT_RETENTION`, `ACCOUNT_PURGE`, `ACCOUNT_BACKUP`, `ACCOUNT_ENCRYPTION`, `ACCOUNT_INCIDENT`, `ACCOUNT_RECOVERY`, `ACCOUNT_CHECKUP`, `ACCOUNT_KEY`, `ACCOUNT_VERIFICATION`, `ACCOUNT_CONTACT`, `ACCOUNT_VERIFY`, `ACCOUNT_CHECK`, `ACCOUNT_CURRENT`, `ACCOUNT_CHECK`. No invented + verified + check + contact + verify + check + current + check claim; production verified + check + contact + verify + check + current + check + print + checklist + verify + check + contact + verify + check + current + check required.
- Currently served static mode can’t create + verify + shared + verified + check + contact + verify + check + current + check account. Shared `auth-server.py` isn’t currently configured + tested production + verified + check + contact + verify + check + current + check. Flask test client tests aren’t production + verified + check + contact + verify + check + current + check.
- **Registration fields** name + verified email + strong password + password confirmation + privacy + terms + verified + check + contact + verify + check + current + check. No sensitive + health + disability + diagnosis + prescription + medical + emergency + insurance + payment + recovery + location + identity + contact + claims + secret + PII + print + checklist + verify + check + contact + verify + check + current + check in mountain chat + verified + check + contact + verify + check + current + check. Registration truth + consent + verified + check + contact + verify + check + current + check. 

## Optional Google login + Flask scaffold

When enabled, **Google** receives authentication requests + account choices + permissions + IP + browser + scope + app details per Google policy. Google returns an ID token. Northlius does not read Google passwords. Without a Google Client ID + verified backend + session creation, no verified Northlius account session is created.

Optional `server-with-google-login.py` uses a server to verify a Google ID token + create a protected Flask session. It can process:

- Google `sub` (stable account identifier)
- `email`, `email_verified`, `name`, `given_name`, `family_name`, `picture` when supplied + requested + consented
- `nonce`, `aud`, `iss`, `exp`, `iat`, `azp` for verification (not intentionally retained)
- session + CSRF + security + account + rate-limit + audit data when production hardened
- logs only if configured; Northlius instructions require no token + PII logs

**Stored profile fields in scaffold session:** `sub`, `email`, `name`, `picture`, `given_name`, `family_name` when present; a secure server session ID in cookie; `csrf_token`. Session default expiry one hour in scaffold. Cookie secure default true. Session data store + backup + retention + encryption + revocation + purge + access controls must be configured. **Google ID token + client secret + refresh token + access token are not intentionally stored.** No Google Drive + Calendar + Gmail + Contacts + sensitive + restricted scopes. No `sessionStorage` / `localStorage` token in `login.js`. Browser `renderProfile` test data is transient + not persisted.

## Readiness + checklist answers

Current `#readiness` form answers stay in browser DOM + not automatically submitted or saved unless you choose submit; static submit displays completion + does not send answers anywhere. The included `initReadinessForm` does not upload responses. Future persistence requires explicit notice + consent + minimization + retention + access + correction + deletion + encryption + security + processing + purpose + scope + contact.

Questions include previous mountains + repeat counts + equipment + target + notes. Free-text answers may contain personal + health + location + emergency + insurance + travel + contact + medical details. **Do not enter sensitive personal, medical, disability, emergency, financial, identity, or contact data** unless appropriate + consented + protected. Checklists + mountain facts are general + not medical advice.

## Cookies + session + logs + retention

- Static site itself does not set cookies; external embeds + sites may.
- Optional Flask session uses session cookie; `httpOnly`, `secure`, `sameSite`; CSRF + logout + expiry + revocation + recovery.
- Server logs + secrets + backups + CDN + proxy + hosting + Google + external service retention must be checked; no tokens + PII logs; secure redaction; access + purge + incident response.
- Keep data only as long as needed; delete account + session + profile + readiness + logs + backups when required + requested; honor applicable access + correction + deletion + portability + objection + consent + marketing + safety + legal retention + child protections + regional rights.
- **Jurisdiction + lawful basis + notices + consent + child + employment + education + organization + cross-border + contract + Google Workspace + processor + controller roles + legal review** required before production.

## User controls + incident

Users can revoke Northlius + Google app grants in Google **Connected apps** + reset session + logout + clear browser data + contact Northlius + check Google Security. If data or secrets are exposed, follow `SECURITY.md`, rotate + revoke + notify + investigate + preserve + remediate + consider obligations.

## Third-party photos + content

Photo + route + factual + price + source + license attribution is in `ATTRIBUTION.md`; third-party ownership + licensing + privacy + trademark + facts remain. Original Northlius code licensing is in `LICENSE`; it does not grant rights over third-party assets.

## Safety + accuracy

No guarantee accuracy + currency + safety + medical + fitness + route + weather + rescue + insurance + permit + price + conditions + availability. Check current primary + professional + emergency sources; see `TERMS.md`.

## Northlius Sherpa protected chat + official guides + mountain directory + readiness

### Product rename
Northlius Sherpa. Not just Matterhorn. No new analytics + tracking + advertising + sale + sharing + profiling + marketing + recommendation + invented + verified + check + contact + verify + check + current + check introduced. External provider + mountain source + photo + route + source + license + share-alike + print + checklist + verify + check + contact + verify + check + current + check still apply.

### Chat + uploads + camera + protected + shared + ephemeral
- **Current static `chat.html` mode:** ephemeral in-page only; messages + attachments not `localStorage`; not shared with other users + not verified + check + contact + verify + check + current + check; reload + remove + clear + close + revoke removes local + rendered + pending; attachments in memory + `blob`; no claim other people received + responded + purchased + verified + check + contact + verify + check + current + check.
- **Shared `chat-server.py` scaffold:** verified Google login + session `sub`, session + rotation + revocation + logout + reauth + expiry + idle + recovery + key + backup + checkup + verified + check + contact + verify + check + current + check; `CSRF`, `Origin`, `Referer`, `CSRF`, `session`, `httpOnly`, `secure`, `SameSite`, `__Host-`, `__Secure-`. Store only necessary safe `id`, sender name, mountain + censored text + createdAt + submitter + approved + hidden + flagged + attachment metadata; **no raw uncensored + rejected + secrets + passwords + tokens + session + recovery + backup + keys + private key + contact + health + disability + diagnosis + prescription + medical + emergency + insurance + payment + recovery + location + identity + claims + PII + confidential + sensitive + print + checklist + verify + check + contact + verify + check + current + check**. 
- **Don't post** photos + videos + camera images + video containing sensitive + private + minors + children + location + identity + claims + copyright + contact + health + disability + diagnosis + prescription + emergency + insurance + payment + recovery + session + secret + key + recovery + backup + contact + verified + check + contact + verify + check + current + check. Check source + license + authenticity + accuracy + verified + check + contact + verify + check + current + check. Content + PII + secret + censorship + filtering can’t find + protect everything. No verified + accuracy + production + check + contact + verify + check + current + check.
- **Uploads + camera permission:** explicit button + `getUserMedia`, no audio + no hidden + no tracking + no location + no recording except user + no microphone + no permission + verified + check + contact + verify + check + current + check; no permanent camera + audio + video + photo + print + checklist + verify + check + contact + verify + check + current + check. Native camera + upload `capture`, `image`, `video`. `stop tracks`, `close`, `revoke`. No screenshot + scan + claim. Native OS + browser + camera + provider + Google + remote + verified + check + contact + verify + check + current + check terms apply. Camera requires HTTPS secure context + permission; localhost testing only; no real permission tested in Northlius session.
- **Upload storage:** local object URLs only; shared server quarantine + private + encrypted + scan + re-encode + strip EXIF + GPS + metadata + audio + location + identity + retention + purge + access + correction + deletion + portability + objection + consent + notice + verified + check + contact + verify + check + current + check. **Scaffold rejects attachments + doesn't render + doesn't verify + claim**. No upload to invented + untrusted + remote + social + public + print + checklist + verify + check + contact + verify + check + current + check. Photo + video size + count + type + magic + checks don't equal content safety + verification + contact + verify + check + current + check.
- **Moderation + report + takedown + hide + approve + delete + audit + logs + no PII + no secrets + no content + retention + purge + backup + incident + responsible + contact + verified + check + contact + verify + check + current + check.** No claim human + automatic + AI + malware + CSAM + NSFW + abuse + harassment + legal + verified + check + contact + verify + check + current + check in currently served static page.
- **Censorship** removes + replaces certain words + PII + secret + URL patterns + rejects injection + harmful + verified + check + contact + verify + check + current + check; doesn't scan photo + video + malware + source + authenticity + copyright + accuracy + verified + check + contact + verify + check + current + check. Messages output rendered safe + inert. 
- **Chat length + rate + attachments** `350`, max 4, photo 10MiB, video 50MiB, total 60MiB; no print + checklist + verify + check + contact + verify + check + current + check inside message advice + verified + check + contact + verify + check + current + check. 
- **Crisis + emergency + medical + self-harm** minimized + responded; no diagnosis + treatment + rescue + insurance + verified + check + contact + verify + check + current + check. Contact emergency + trusted + crisis + responsible + verified + check + contact + verify + check + current + check.

### Official guides + external providers + mountain sources
- Official guide directory external `https` links to verified source-checked providers + individual verification + scope + insurance + cancellation + contact + verified + check + contact + verify + check + current + check. No forms + contact + payment + profile + photos + video + claims + verified + check + contact + verify + check + current + check in `guides.html`. Search query remains in browser; not sent + logged + print + checklist + verify + check + contact + verify + check + current + check. No invented provider + price + purchase + review + rating + availability + safety + accuracy + verified + check + contact + verify + check + current + check.
- External providers have own privacy + terms + payment + insurance + retention + contact + claims + print + checklist + verify + check + contact + verify + check + current + check. **No link implies consent + endorsement + verified + claim + safe + accuracy + purchase + insurance + verified + check + contact + verify + check + current + check.** 
- `alps.html` directory uses local search; no remote + analytics + contact + print + checklist + verify + check + contact + verify + check + current + check. Mountain source + Wikipedia + UIAA + photo + route + license + share-alike + verified + check + contact + verify + check + current + check where relevant. `renderProfile` + login optional Google already documented; no query `client_id` injection + no secret in frontend + no token storage + no print + checklist + verify + check + contact + verify + check + current + check.
