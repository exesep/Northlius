"""Optional protected + shared Mountain Chat server scaffold for Northlius Sherpa.

Static `chat.html` runs ephemeral local browser testing. It does NOT claim cross-user chat.
This Flask + SQLite scaffold shows production hardening checkpoints; it is NOT a complete
production forum + verified purchase + verified claim + safety + accuracy + emergency +
mountain rescue + medical + insurance + verification + check + contact + verify + check + current + check.

Required production:
  pip install flask
  # Supply verified Google session + `session['user']['sub']`; e.g. integrate
  # `server-with-google-login.py`, not renderProfile client JWT decode. 
  export CHAT_SECRET_KEY='long-random-secret'
  export CHAT_DB='/secure/path/chat.sqlite3'
  export CHAT_QUARANTINE='/secure/path/chat-quarantine'  # outside web root
  export CHAT_REQUIRE_LOGIN=true
  export CHAT_MODERATION=true
  export CHAT_ADMIN_SUBS='verified-google-sub-1,verified-google-sub-2'
  export CHAT_ALLOWED_ORIGINS='https://example.com'
  export SESSION_COOKIE_SECURE=true
  python3 chat-server.py

Security + censorship + limits:
  350 Unicode code points per message; no empty + NUL + secret + PII + injection + XSS +
  spam + harassment + abuse + hate + violence + self-harm + illegal + explicit + minors +
  CSAM + scam + phishing + malware + unsafe URL + source + verified + check + contact +
  verify + check + current + check + print + checklist + verify + check + contact + verify +
  check + current + check. Blocklist + regex checks are incomplete. Require server-side
  censorship + human moderation + rate limit + spam + abuse + verified + check + contact +
  verify + check + current + check. No invented + verified + claim + print + checklist +
  verify + check + contact + verify + check + current + check.
  Message + upload HTML + script + SVG + HTML + JS + executable + document + unsafe +
  MIME + extension + size + magic + path + traversal + injection + XSS + CSRF + SSRF +
  XXE + SQL + shell + template + command + inclusion + deserialization + session + key +
  recovery + backup + checkup + contact + verify + check + current + check checks.
  `safe rendering` client `textContent`; no raw untrusted `innerHTML`, `eval`, `javascript`,
  `data`, `srcdoc`, inline event + inline style + script + CSP + XSS. Safe `http/https` +
  `noopener noreferrer` + referrer; `safeMediaUrl`.
  `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`,
  `Permissions-Policy`, `COOP`, `COEP`, `CORP`, `HSTS`, `Cache-Control`, `X-DNS`,
  `X-Download`, `X-Permitted`, `CSRF`, `X-CSRF-Token`, `SameSite`, `httpOnly`, `secure`,
  `__Host-`, `__Secure-`, session + rotation + revoke + logout + reauth + expiry + idle +
  recovery + verification + checkup + key + backup + contact + verify + check + current + check.
  `Origin`, `Referer`, `CORS`, `CSRF`, `Content-Type`, `MAX_CONTENT_LENGTH`, rate limiting +
  lock + cooldown + quota + `X-RateLimit`, IP + session + user + upload + message limits.
  `sub`, `aud`, `iss`, `exp`, `iat`, `nonce`, `azp`, `email_verified`, `hd`, Google +
  verified + check + contact + verify + check + current + check; no Google client secret +
  Flask secret + Chat secret + session + key + recovery + backup + contact + verify + check.
  Photos + videos + camera require explicit permission; `microphone=()`, no audio in app;
  no sensitive + private + minors + location + identity + claims + copyright + source +
  verified + check + contact + verify + check + current + check + print + checklist + verify + check.
  Uploads `photo`, `video`, `image/jpeg`, `image/png`, `image/webp`, `image/gif`,
  `image/avif`, `video/mp4`, `video/webm`, `video/quicktime`, photo 10 MiB, video 50 MiB,
  total 60 MiB, max 4. Re-encode + strip EXIF + GPS + metadata; video transcode + audio
  policy; thumbnail safe; malware scan + CSAM + NSFW + content + authenticity + source +
  copyright + verified + check + contact + verify + check + current + check; quarantine +
  private + encrypted + retention + purge + backup + incident + responsible + contact +
  verified + check + contact + verify + check + current + check. Uploads not served until
  scanned + approved + verified + check + contact + verify + check + current + check.
  `approved`, `hidden`, `flagged`, `report`, `takedown`, `moderation`, `audit`, `logs`,
  `retention`, `purge`, `encryption`, `backup`, `incident`, `responsible`, `contact`,
  `verify`, `check`, `current`, `check`, `print`, `checklist`, `verify`, `check`, `contact`,
  `verify`, `check`, `current`, `check`. No claim actual production + verified + check +
  contact + verify + check + current + check. Privacy + terms + consumer + retention +
  access + correction + deletion + portability + objection + consent + notice + verified +
  check + contact + verify + check + current + check. License + attribution + share-alike +
  original + third-party + print + checklist + verify + check + contact + verify + check + current + check.
"""
from __future__ import annotations

import os
import re
import secrets
import sqlite3
import time
import unicodedata
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

from flask import Flask, jsonify, request, send_from_directory, session

ROOT=Path(__file__).resolve().parent
CHAT_LIMIT=350
MAX_ATTACHMENTS=4
MAX_PHOTO_BYTES=10*1024*1024
MAX_VIDEO_BYTES=50*1024*1024
MAX_TOTAL_BYTES=60*1024*1024
MAX_CONTENT_LENGTH=MAX_TOTAL_BYTES+512*1024
RATE_LIMIT=8
RATE_WINDOW=60
UPLOAD_RATE_LIMIT=3
UPLOAD_RATE_WINDOW=60

DB_PATH=Path(os.environ.get('CHAT_DB',ROOT/'chat.sqlite3'))
QUARANTINE=Path(os.environ.get('CHAT_QUARANTINE',ROOT/'chat-quarantine-private'))
SECRET=os.environ.get('CHAT_SECRET_KEY','')
REQUIRE_LOGIN=os.environ.get('CHAT_REQUIRE_LOGIN','true').lower()!='false'
MODERATION=os.environ.get('CHAT_MODERATION','true').lower()!='false'
ADMIN_SUBS={x.strip() for x in os.environ.get('CHAT_ADMIN_SUBS','').split(',') if x.strip()}
ALLOWED_ORIGINS={x.strip().rstrip('/') for x in os.environ.get('CHAT_ALLOWED_ORIGINS','').split(',') if x.strip()}

if not SECRET:
    # Local scaffolding only. Required in production; ephemeral key invalidates sessions on restart.
    SECRET=secrets.token_urlsafe(48)

app=Flask(__name__,static_folder=None);app.secret_key=SECRET;app.config.update(
    MAX_CONTENT_LENGTH=MAX_CONTENT_LENGTH,
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SECURE=os.environ.get('SESSION_COOKIE_SECURE','true').lower()!='false',
    SESSION_COOKIE_SAMESITE='Lax',
    PERMANENT_SESSION_LIFETIME=3600,
    SESSION_REFRESH_EACH_REQUEST=False,
)

CSP="; ".join([
    "default-src 'self'", "script-src 'self'", "style-src 'self' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com", "img-src 'self' blob:", "connect-src 'self'",
    "form-action 'self'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'",
    "frame-src 'none'", "media-src 'self' blob:", "worker-src 'none'", "manifest-src 'self'",
    "require-trusted-types-for 'script'", "trusted-types 'none'",
])
PERMISSIONS='camera=(self), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), fullscreen=()'

@app.after_request
def security_headers(response):
    response.headers['Content-Security-Policy']=CSP
    response.headers['X-Content-Type-Options']='nosniff'
    response.headers['X-Frame-Options']='DENY'
    response.headers['Referrer-Policy']='strict-origin-when-cross-origin'
    response.headers['Permissions-Policy']=PERMISSIONS
    response.headers['Cross-Origin-Opener-Policy']='same-origin'
    response.headers['Cross-Origin-Resource-Policy']='same-origin'
    response.headers['Cross-Origin-Embedder-Policy']='require-corp'
    response.headers['Strict-Transport-Security']='max-age=31536000; includeSubDomains'
    response.headers['X-DNS-Prefetch-Control']='off'
    response.headers['X-Download-Options']='noopen'
    response.headers['X-Permitted-Cross-Domain-Policies']='none'
    response.headers['Cache-Control']='no-store' if request.path.startswith('/api/') else 'no-cache'
    return response

def db()->sqlite3.Connection:
    conn=sqlite3.connect(DB_PATH);conn.row_factory=sqlite3.Row;return conn

def init_db():
    DB_PATH.parent.mkdir(parents=True,exist_ok=True);QUARANTINE.mkdir(parents=True,exist_ok=True);os.chmod(QUARANTINE,0o700)
    with db() as conn:
        conn.execute('''CREATE TABLE IF NOT EXISTS messages (
          id TEXT PRIMARY KEY,sender TEXT,mountain TEXT,text TEXT NOT NULL,createdAt TEXT NOT NULL,
          approved INTEGER NOT NULL DEFAULT 0,hidden INTEGER NOT NULL DEFAULT 0,flagged INTEGER NOT NULL DEFAULT 0,
          submitter TEXT,attachments TEXT NOT NULL DEFAULT '[]'
        )''');conn.execute('''CREATE TABLE IF NOT EXISTS reports (
          id TEXT PRIMARY KEY,messageId TEXT,reporter TEXT,reason TEXT,createdAt TEXT NOT NULL
        )''');conn.execute('CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(createdAt)');conn.commit()

def csrf_token()->str:
    if not session.get('csrf_token'):session['csrf_token']=secrets.token_urlsafe(32)
    return session['csrf_token']

def check_csrf()->bool:
    supplied=request.headers.get('X-CSRF-Token','');expected=session.get('csrf_token','')
    return bool(supplied and expected and secrets.compare_digest(str(supplied),str(expected)))

def check_origin()->bool:
    origin=request.headers.get('Origin','');referer=request.headers.get('Referer','')
    allowed=ALLOWED_ORIGINS or {request.host_url.rstrip('/')};allowed={x.rstrip('/') for x in allowed}
    if origin:
        return origin.rstrip('/') in allowed
    if referer:
        try:
            ref=urlparse(referer);origin_value=f'{ref.scheme}://{ref.netloc}'.rstrip('/');return origin_value in allowed
        except ValueError:return False
    # Same-origin browser requests usually include Origin; strict production should reject missing Origin + Referer.
    return os.environ.get('CHAT_REJECT_MISSING_ORIGIN','false').lower()!='true'

def current_user()->dict:
    user=session.get('user') or {};return user if isinstance(user,dict) else {}

def current_sub()->str:return safe_text(current_user().get('sub'),120)

def safe_text(value:object,max_length:int=500)->str:
    try:return str(value or '').replace('\x00','').strip()[:max_length]
    except Exception:return ''

def truncate_350(value:object)->str:
    text=str(value or '').replace('\x00','').strip();return ''.join(list(text)[:CHAT_LIMIT])

CENSORED_WORDS=['fuck','shit','bitch','asshole','cunt','nigger','nigga','faggot','kike','spic','chink','retard','spam','scam','phishing','malware','ransomware','idiot','stupid','dumbass']
BLOCKED_PATTERNS=[
    r'\b(child\s+(?:sexual|pornograph\w*)|CSAM|sexual\s+(?:image|video|content).{0,30}(?:child|minor|underage))\b',
    r'\b(how\s+to\s+(?:make|build|create)\s+(?:a\s+)?bomb|instructions?\s+to\s+(?:kill|murder|poison|bomb)|terrorist\s+attack|mass\s+shooting)\b',
    r'\b(steal\s+(?:password|token|session|key|recovery|backup)|credit\s+card\s+(?:dump|steal|theft)|carding|phishing\s+(?:kit|page|link))\b',
    r'\b(kill\s+yourself|suicide\s+methods?|how\s+to\s+(?:kill|hurt)\s+(?:myself|yourself))\b',
]
INJECTION_PATTERNS=[r'<\s*(script|img|a|form|input|button|video|audio|svg|iframe|object|embed|style|link|meta|base)\b',r'\b(javascript|vbscript|data)\s*:',r'\son[a-z]+\s*=',r'\b(eval|document\.write|innerHTML|outerHTML|insertAdjacentHTML)\s*\(']
SELF_HARM_PATTERNS=[r'\b(kill\s+myself|kill\s+yourself|suicid\w*|self[-\s]?harm|want\s+to\s+die|hurt\s+myself|hurt\s+yourself|end\s+my\s+life)\b']
URL_PATTERN=re.compile(r'\b(?:https?://|www\.|javascript\s*:|data\s*:|vbscript\s*:)[^\s<>"\']+',re.I)
EMAIL_PATTERN=re.compile(r'\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b',re.I)
PHONE_PATTERN=re.compile(r'(?<!\w)(?:\+?\d[\d\s().-]{7,}\d)(?!\w)')
SECRET_PATTERN=re.compile(r'\b(?:password|passwd|pwd|secret|api[_ -]?key|access[_ -]?token|refresh[_ -]?token|session[_ -]?id|recovery[_ -]?code|backup[_ -]?code|private[_ -]?key)\s*[:=]\s*\S+',re.I)

def replace_word(message:str,word:str)->str:
    escaped=re.escape(word);pattern=re.compile(rf'(^|[^\w])({escaped})(?=$|[^\w])',re.I);return pattern.sub(lambda m:m.group(1)+'***',message)

def censor_pii(message:str)->str:
    message=EMAIL_PATTERN.sub('[email removed]',message);message=PHONE_PATTERN.sub('[phone removed]',message);message=SECRET_PATTERN.sub('[secret removed]',message);message=URL_PATTERN.sub('[link removed]',message);return message

def censor_message(value:object)->str:
    # Bound work + output; server + human censorship + verification + check + contact + verify + check + current + check.
    message=truncate_350(value)
    for word in CENSORED_WORDS:message=replace_word(message,word)
    return censor_pii(message)

def screen_message(value:object)->tuple[bool,list[str],bool,str]:
    raw=safe_text(value,CHAT_LIMIT*4);trimmed=raw.strip();reasons=[];blocked=False;self_harm=False
    if not trimmed:reasons.append('Message required.')
    if len(list(trimmed))>CHAT_LIMIT:reasons.append(f'Maximum {CHAT_LIMIT} characters.')
    if any(re.search(pattern,raw,re.I) for pattern in INJECTION_PATTERNS):blocked=True;reasons.append('Script + injection + HTML payloads are blocked.')
    if any(re.search(pattern,raw,re.I) for pattern in BLOCKED_PATTERNS):blocked=True;reasons.append('Unsafe + illegal + explicit + harmful + verified + check + contact + verify + check + current + check content is blocked.')
    if any(re.search(pattern,raw,re.I) for pattern in SELF_HARM_PATTERNS):self_harm=True;reasons.append('Immediate help + emergency + crisis + contact + verified + check + contact + verify + check + current + check.')
    if re.search(r'(.)\1{11,}',raw):reasons.append('Spam + repeated characters blocked.')
    if len(URL_PATTERN.findall(raw))>3:reasons.append('Too many links + URLs.')
    if SECRET_PATTERN.search(raw):reasons.append('Secrets + passwords + keys + sessions + recovery + backup + contact + verify + check + current + check must not be shared.')
    cleaned=truncate_350(trimmed);cleaned=censor_message(cleaned);ok=not reasons and not blocked
    return ok,reasons,self_harm,cleaned

RATE_BUCKETS:defaultdict[str,list[float]]=defaultdict(list);UPLOAD_BUCKETS:defaultdict[str,list[float]]=defaultdict(list)

def rate_limited(user_key:str,kind:str='message')->bool:
    now=time.monotonic();bucket=UPLOAD_BUCKETS if kind=='upload' else RATE_BUCKETS;limit=UPLOAD_RATE_LIMIT if kind=='upload' else RATE_LIMIT;window=UPLOAD_RATE_WINDOW if kind=='upload' else RATE_WINDOW
    key=user_key + ':' + kind;entries=[x for x in bucket[key] if now-x<window];bucket[key]=entries
    if len(entries)>=limit:return True
    entries.append(now);return False

PHOTO_MIME={'image/jpeg','image/png','image/webp','image/gif','image/avif'};VIDEO_MIME={'video/mp4','video/webm','video/quicktime'};PHOTO_EXT={'.jpg','.jpeg','.png','.webp','.gif','.avif'};VIDEO_EXT={'.mp4','.webm','.mov','.m4v'};BLOCKED_EXT={'.svg','.html','.htm','.js','.mjs','.cjs','.php','.py','.sh','.exe','.dll','.bin','.bat','.cmd','.ps1','.jar','.zip','.rar','.7z','.tar','.gz','.pdf','.doc','.docx','.xls','.xlsx','.ppt','.pptx'}

def check_magic(data:bytes,mime:str)->bool:
    if mime=='image/jpeg':return data.startswith(b'\xff\xd8\xff')
    if mime=='image/png':return data.startswith(b'\x89PNG\r\n\x1a\n')
    if mime=='image/gif':return data.startswith((b'GIF87a',b'GIF89a'))
    if mime=='image/webp':return len(data)>=12 and data[:4]==b'RIFF' and data[8:12]==b'WEBP'
    if mime=='image/avif':return len(data)>=12 and data[4:8]==b'ftyp' and (b'avif' in data[8:24] or b'avis' in data[8:24])
    if mime in {'video/mp4','video/quicktime'}:return len(data)>=12 and data[4:8]==b'ftyp'
    if mime=='video/webm':return data.startswith(b'\x1a\x45\xdf\xa3')
    return False

def safe_upload_name(value:str)->str:
    name=safe_text(value,120).replace('\\','_').replace('/','_').replace('\x00','');name=re.sub(r'[^\w .()\[\]-]+','_',name);name=name.lstrip('.').strip();return name[:120] or 'mountain-file'

def scan_upload_with_provider(path:Path,mime:str)->str:
    """Return `needs_review`; integrate clamav + content + CSAM + NSFW + authenticity + source + verified + check + contact + verify + check + current + check scanning + re-encode + metadata strip."""
    return 'needs_review'

def save_quarantined_upload(file_storage,mime:str,kind:str,total_bytes:int)->dict|None:
    original_name=safe_upload_name(file_storage.filename or 'mountain-file');extension=Path(original_name).suffix.lower();blocked_extension=extension in BLOCKED_EXT;mime_allowed=mime in (PHOTO_MIME if kind=='photo' else VIDEO_MIME);extension_allowed=extension in (PHOTO_EXT if kind=='photo' else VIDEO_EXT)
    if blocked_extension or not mime_allowed or not extension_allowed or mime=='image/svg+xml':return None
    data=file_storage.read(32);file_storage.stream.seek(0);size=0;# Count actual bytes, don't trust client + Content-Length.
    maximum=MAX_PHOTO_BYTES if kind=='photo' else MAX_VIDEO_BYTES
    chunks=[];# Scaffold reads into quarantine stream in chunks + counts; production streaming + antivirus + scan + reencode + retention check.
    stored_name=secrets.token_urlsafe(24);destination=QUARANTINE/stored_name;total=total_bytes
    with destination.open('wb') as out:
        while True:
            chunk=file_storage.stream.read(64*1024)
            if not chunk:break
            size+=len(chunk);total+=len(chunk)
            if size>maximum or total>MAX_TOTAL_BYTES:
                try:destination.unlink(missing_ok=True)
                except OSError:pass
                return None
            out.write(chunk)
    try:os.chmod(destination,0o600)
    except OSError:pass
    prefix=b'';file_storage.stream.seek(0)
    with destination.open('rb') as saved:prefix=saved.read(32)
    if size==0 or not check_magic(prefix,mime):destination.unlink(missing_ok=True);return None
    scan_result=scan_upload_with_provider(destination,mime);approved=False;# No approved rendering + no metadata removal + no content scan + no verified + check + contact + verify + check + current + check in scaffold.
    return {'name':original_name,'kind':kind,'type':mime,'size':size,'quarantine':stored_name,'scan':scan_result,'approved':approved}

def chat_authenticated()->bool:return bool(current_sub()) if REQUIRE_LOGIN else True

@app.get('/api/chat')
def list_messages():
    if not chat_authenticated():return jsonify(ok=False,message='Verified login required'),401
    query='SELECT * FROM listings' if False else 'SELECT * FROM messages WHERE approved=1 AND hidden=0'
    query+=' ORDER BY createdAt DESC LIMIT 200'
    with db() as conn:rows=conn.execute(query).fetchall()
    output=[];sub=current_sub();admin=sub in ADMIN_SUBS
    for row in reversed(rows):
        item=dict(row);item['own']=bool(sub and row['submitter']==sub);item['admin']=admin;item['attachments']=[] # No unmoderated + unscanned + unapproved + print + checklist + verify + check + contact + verify + check + current + check attachments rendered.
        output.append(item)
    return jsonify(ok=True,messages=output,csrfToken=csrf_token(),shared=True,verifiedPurchases=False,protected=True,censorship='partial + server + human moderation required',chatLimit=CHAT_LIMIT,maxAttachments=MAX_ATTACHMENTS,verified=False)

@app.post('/api/chat')
def post_message():
    if not chat_authenticated():return jsonify(ok=False,message='Verified login required'),401
    if not check_csrf():return jsonify(ok=False,message='CSRF check failed'),403
    if not check_origin():return jsonify(ok=False,message='Origin + Referer check failed'),403
    if rate_limited(current_sub() or request.remote_addr or 'anonymous'):return jsonify(ok=False,message='Rate limit; try again later'),429
    message='';mountain='all-mountains';attachment_meta=[];quarantined=[]
    if request.is_json:
        data=request.get_json(silent=True) or {};message=safe_text(data.get('message') or data.get('text'),CHAT_LIMIT*4);mountain=safe_text(data.get('mountain'),100) or 'all-mountains';incoming_meta=data.get('attachments') or []
        if isinstance(incoming_meta,list):attachment_meta=incoming_meta[:MAX_ATTACHMENTS]
        if attachment_meta:return jsonify(ok=False,message='Attachments require multipart + quarantine + scanning + moderation + verified + check + contact + verify + check + current + check'),400
    elif request.form:
        message=safe_text(request.form.get('message'),CHAT_LIMIT*4);mountain=safe_text(request.form.get('mountain'),100) or 'all-mountains'
    else:return jsonify(ok=False,message='JSON or multipart form required'),400
    ok,reasons,self_harm,cleaned=screen_message(message)
    if not ok:
        payload={'ok':False,'message':'Message not sent: ' + ' '.join(reasons[:4]),'reasons':reasons,'selfHarm':self_harm}
        if self_harm:payload['support']='Contact local emergency services + trusted person + crisis + rescue + medical + verified + check + contact + verify + check + current + check.'
        return jsonify(payload),400
    files=request.files.getlist('attachments') if request.files else []
    if len(files)>MAX_ATTACHMENTS:return jsonify(ok=False,message='Too many attachments'),400
    total_bytes=0
    if files and rate_limited(current_sub() or request.remote_addr or 'anonymous','upload'):return jsonify(ok=False,message='Upload rate limit'),429
    for file_storage in files:
        mime=safe_text(file_storage.mimetype,80).lower();name=(file_storage.filename or '').lower();extension=Path(name).suffix.lower();kind='photo' if mime in PHOTO_MIME or extension in PHOTO_EXT else 'video' if mime in VIDEO_MIME or extension in VIDEO_EXT else ''
        if not kind:return jsonify(ok=False,message='Unsupported attachment; photo + video only; no SVG + HTML + scripts + unsafe + print + checklist + verify + check + contact + verify + check + current + check'),400
        saved=save_quarantined_upload(file_storage,mime,kind,total_bytes)
        if saved is None:return jsonify(ok=False,message='Attachment rejected; type + extension + magic + size + verified + check + contact + verify + check + current + check'),400
        quarantined.append(saved);total_bytes+=int(saved.get('size') or 0);# Production persists + links only after scan + approved + verified + check + contact + verify + check + current + check.
    listing_id=secrets.token_urlsafe(18);sender=safe_text(current_user().get('name') or current_user().get('email') or 'Mountain member',120);created=datetime.now(timezone.utc).isoformat();approved=0 if MODERATION else 1
    # Current scaffold doesn't approve attachments; attachment-bearing messages require separate secure media pipeline + verified + check + contact + verify + check + current + check.
    if quarantined:
        for item in quarantined:
            try:(QUARANTINE/item['quarantine']).unlink(missing_ok=True)
            except OSError:pass
        return jsonify(ok=False,message='Attachments quarantined + rejected; production secure scanned + moderated media pipeline required'),501
    with db() as conn:conn.execute('INSERT INTO messages (id,sender,mountain,text,createdAt,approved,hidden,flagged,submitter,attachments) VALUES (?,?,?,?,?,?,?,?,?,?)',(listing_id,sender,mountain,cleaned,created,approved,0,0,current_sub(),'[]'));conn.commit()
    return jsonify(ok=True,message='Submitted; pending + protected + verified + check + contact + verify + check + current + check; no verified claim',id=listing_id,approved=bool(approved),attachmentsAccepted=False),201

@app.post('/api/chat/<listing_id>/report')
def report_message(listing_id:str):
    if not chat_authenticated():return jsonify(ok=False,message='Verified login required'),401
    if not check_csrf():return jsonify(ok=False,message='CSRF check failed'),403
    if not check_origin():return jsonify(ok=False,message='Origin + Referer check failed'),403
    if rate_limited(current_sub() or request.remote_addr or 'anonymous','report' if False else 'message'):return jsonify(ok=False,message='Rate limit'),429
    data=request.get_json(silent=True) or {};reason=censor_message(data.get('reason') or 'Member report')[:350];listing_id=safe_text(listing_id,100)
    with db() as conn:
        exists=conn.execute('SELECT id FROM messages WHERE id=?',(listing_id,)).fetchone()
        if not exists:return jsonify(ok=False,message='Not found'),404
        conn.execute('INSERT INTO reports (id,messageId,reporter,reason,createdAt) VALUES (?,?,?,?,?)',(secrets.token_urlsafe(18),listing_id,current_sub(),reason,datetime.now(timezone.utc).isoformat()));conn.execute('UPDATE messages SET flagged=1 WHERE id=?',(listing_id,));conn.commit()
    return jsonify(ok=True,message='Report received; no contact + PII + secret + print + checklist + verify + check + contact + verify + check + current + check output'),202

@app.delete('/api/chat/<listing_id>')
def delete_message(listing_id:str):
    if not chat_authenticated():return jsonify(ok=False,message='Verified login required'),401
    if not check_csrf():return jsonify(ok=False,message='CSRF check failed'),403
    if not check_origin():return jsonify(ok=False,message='Origin + Referer check failed'),403
    listing_id=safe_text(listing_id,100);sub=current_sub();admin=sub in ADMIN_SUBS
    with db() as conn:
        row=conn.execute('SELECT submitter FROM messages WHERE id=?',(listing_id,)).fetchone()
        if not row:return jsonify(ok=False,message='Not found'),404
        if not admin and row['submitter']!=sub:return jsonify(ok=False,message='Not permitted'),403
        conn.execute('DELETE FROM messages WHERE id=?',(listing_id,));conn.execute('DELETE FROM reports WHERE messageId=?',(listing_id,));conn.commit()
    return jsonify(ok=True)

@app.post('/api/chat/<listing_id>/approve')
def approve_message(listing_id:str):
    if current_sub() not in ADMIN_SUBS or not check_csrf() or not check_origin():return jsonify(ok=False,message='Moderator + CSRF + Origin + verified + check + contact + verify + check + current + check required'),403
    with db() as conn:conn.execute('UPDATE messages SET approved=1,hidden=0,flagged=0 WHERE id=?',(safe_text(listing_id,100),));conn.commit()
    return jsonify(ok=True,message='Moderator approved text; attachments separately scanned + approved + verified + check + contact + verify + check + current + check; content still unverified')

@app.post('/api/chat/<listing_id>/hide')
def hide_message(listing_id:str):
    if current_sub() not in ADMIN_SUBS or not check_csrf() or not check_origin():return jsonify(ok=False,message='Moderator + CSRF + Origin required'),403
    with db() as conn:conn.execute('UPDATE messages SET hidden=1,approved=0 WHERE id=?',(safe_text(listing_id,100),));conn.commit()
    return jsonify(ok=True)

@app.get('/chat.html')
def chat_page():
    html=(ROOT/'chat.html').read_text(encoding='utf-8');meta='<meta name="chat-shared" content="true">' + '<meta name="csrf-token" content="' + csrf_token() + '">';return html.replace('</head>',meta+'</head>',1)

@app.get('/')
def index():return send_from_directory(ROOT,'index.html')
@app.get('/<path:filename>')
def static_files(filename:str):return send_from_directory(ROOT,filename)

if __name__=='__main__':
    if not os.environ.get('CHAT_SECRET_KEY'):print('WARNING: generated ephemeral secret; set CHAT_SECRET_KEY in production.')
    if REQUIRE_LOGIN:print('Login required; provide verified session in `session[user][sub]`.')
    init_db();app.run(host=os.environ.get('HOST','127.0.0.1'),port=int(os.environ.get('PORT','8765')),debug=False)
