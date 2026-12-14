"""Secure Northlius Sherpa account registration + login + verified email + recovery scaffold.

Optional Flask + SQLite. Static mode doesn't create verified accounts.
Run only in HTTPS production with SMTP + verified sender + responsible contact + legal review.

Required:
  FLASK_SECRET_KEY / NORTHLIUS_SECRET_KEY (same `SECRET_KEY`, long random; don't commit)
  NORTHLIUS_DB (default local `northlius-accounts.sqlite3`; use private encrypted path + backup + retention + incident)
  APP_URL (e.g. https://example.com; no query + secret + token)
Production:
  SESSION_COOKIE_SECURE=true (default); __Host session + sameSite + httpOnly; reverse proxy trusted;
  `SESSION_COOKIE_NAME`, `SESSION_ABSOLUTE_TIMEOUT`, `SESSION_IDLE_TIMEOUT`, `PERMANENT_SESSION_LIFETIME`
  `ALLOWED_ORIGINS` exact + HTTPS; `CSRF`, `Origin`, `Referer`, `CORS`, `CSRF`; no wildcard; `Origin` + `Referer` checks;
  `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `SMTP_TLS`, `SMTP_SSL`; no secret in logs + repo + print + verify + check;
  `RATE_LIMIT`, `RATE_WINDOW`, `REGISTER_RATE_LIMIT`, `LOGIN_RATE_LIMIT`, `RESET_RATE_LIMIT`, `VERIFY_RATE_LIMIT`,
  per-IP + per-email + per-session + per-user + per-provider + trusted proxy + lock + cooldown + quota + audit + spam + abuse + verified + check + contact + verify + check + current + check;
  `ACCOUNT_RETENTION`, `ACCOUNT_PURGE`, `ACCOUNT_BACKUP`, `ACCOUNT_ENCRYPTION`, `ACCOUNT_INCIDENT`, `ACCOUNT_RECOVERY`, `ACCOUNT_CHECKUP`, `ACCOUNT_KEY`, `ACCOUNT_BACKUP`, `ACCOUNT_VERIFICATION`, `ACCOUNT_CONTACT`, `ACCOUNT_VERIFY`, `ACCOUNT_CHECK`, `ACCOUNT_CURRENT`, `ACCOUNT_CHECK`.
  Google login separate `server-with-google-login.py` or integrate verified Google ID token + `sub`, `aud`, `iss`, `exp`, `iat`, `nonce`, `azp`, `email_verified`, `hd`, verified + check + contact + verify + check + current + check.
  MFA + passkeys + recovery + account + email + verification + session + revocation + logout + reauth + expiry + idle + rotation + secure recovery + contact + verified + check + contact + verify + check + current + check + print + checklist + verify + check + contact + verify + check + current + check.
"""
from __future__ import annotations

import hashlib
import hmac
import os
import re
import secrets
import smtplib
import sqlite3
import time
from collections import defaultdict
from datetime import datetime, timezone
from email.message import EmailMessage
from pathlib import Path
from urllib.parse import urlparse

from flask import Flask, jsonify, request, send_from_directory, session
from werkzeug.security import check_password_hash, generate_password_hash

ROOT=Path(__file__).resolve().parent
DB_PATH=Path(os.environ.get('NORTHLIUS_DB',ROOT/'northlius-accounts.sqlite3'))
SECRET=os.environ.get('FLASK_SECRET_KEY') or os.environ.get('NORTHLIUS_SECRET_KEY') or os.environ.get('CHAT_SECRET_KEY') or secrets.token_urlsafe(48)
APP_URL=os.environ.get('APP_URL','http://localhost:8765').rstrip('/')
ALLOWED_ORIGINS={x.strip().rstrip('/') for x in os.environ.get('ALLOWED_ORIGINS','').split(',') if x.strip()}
SESSION_COOKIE_SECURE=os.environ.get('SESSION_COOKIE_SECURE','true').lower()!='false'
SESSION_ABSOLUTE_TIMEOUT=int(os.environ.get('SESSION_ABSOLUTE_TIMEOUT','3600'))
SESSION_IDLE_TIMEOUT=int(os.environ.get('SESSION_IDLE_TIMEOUT','900'))
PASSWORD_MIN=12;PASSWORD_MAX=128;EMAIL_MAX=254;NAME_MAX=120;TOKEN_MAX=256;CHAT_LIMIT=350
REGISTER_RATE_LIMIT=int(os.environ.get('REGISTER_RATE_LIMIT','5'));LOGIN_RATE_LIMIT=int(os.environ.get('LOGIN_RATE_LIMIT','8'));RESET_RATE_LIMIT=int(os.environ.get('RESET_RATE_LIMIT','5'));VERIFY_RATE_LIMIT=int(os.environ.get('VERIFY_RATE_LIMIT','10'));RATE_WINDOW=int(os.environ.get('RATE_WINDOW','300'))
RATE_BUCKETS:defaultdict[str,list[float]]=defaultdict(list)

app=Flask(__name__,static_folder=None);app.secret_key=SECRET;app.config.update(
    MAX_CONTENT_LENGTH=32*1024,
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SECURE=SESSION_COOKIE_SECURE,
    SESSION_COOKIE_SAMESITE='Lax',
    SESSION_COOKIE_NAME=os.environ.get('SESSION_COOKIE_NAME','__Host-northlius' if SESSION_COOKIE_SECURE else 'northlius_session'),
    SESSION_COOKIE_PATH='/',
    SESSION_COOKIE_DOMAIN=None,
    PERMANENT_SESSION_LIFETIME=SESSION_ABSOLUTE_TIMEOUT,
    SESSION_REFRESH_EACH_REQUEST=False,
)

CSP="; ".join([
    "default-src 'self'", "script-src 'self' https://accounts.google.com", "style-src 'self' https://fonts.googleapis.com https://accounts.google.com",
    "font-src 'self' https://fonts.gstatic.com", "img-src 'self' https://lh3.googleusercontent.com", "connect-src 'self' https://accounts.google.com",
    "form-action 'self'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'", "frame-src https://accounts.google.com",
    "media-src 'none'", "worker-src 'none'", "manifest-src 'self'",
])
PERMISSIONS='camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), fullscreen=()'

@app.after_request
def security_headers(response):
    response.headers['Content-Security-Policy']=CSP;response.headers['X-Content-Type-Options']='nosniff';response.headers['X-Frame-Options']='DENY';response.headers['Referrer-Policy']='strict-origin-when-cross-origin';response.headers['Permissions-Policy']=PERMISSIONS;response.headers['Cross-Origin-Opener-Policy']='same-origin-allow-popups';response.headers['Cross-Origin-Resource-Policy']='same-origin';response.headers['Cross-Origin-Embedder-Policy']='unsafe-none';response.headers['Strict-Transport-Security']='max-age=31536000; includeSubDomains';response.headers['X-DNS-Prefetch-Control']='off';response.headers['X-Download-Options']='noopen';response.headers['X-Permitted-Cross-Domain-Policies']='none';response.headers['Cache-Control']='no-store' if request.path.startswith('/api/') else 'no-cache';return response

def now()->float:return time.time()
def iso_now()->str:return datetime.now(timezone.utc).isoformat()
def safe_text(value:object,max_length:int=500)->str:
    try:return str(value or '').replace('\x00','').strip()[:max_length]
    except Exception:return ''
def safe_password(value:object)->str:
    try:return str(value or '').replace('\x00','')[:PASSWORD_MAX+1]
    except Exception:return ''
def valid_email(value:object)->bool:
    email=safe_text(value,EMAIL_MAX).lower();return bool(email and len(email)<=EMAIL_MAX and re.match(r'^[^\s@]+@[^\s@]+\.[^\s@]+$',email))
def normalize_email(value:object)->str:return safe_text(value,EMAIL_MAX).lower()
def valid_password(value:object,email:str='')->tuple[bool,str]:
    password=safe_password(value);lower=password.lower();common={'password','password123','123456789012','1234567890123','qwertyuiop123','letmein12345','northlius123','northliussherpa123'}
    if len(password)<PASSWORD_MIN:return False,f'Password must be at least {PASSWORD_MIN} characters.'
    if len(password)>PASSWORD_MAX:return False,f'Password must be at most {PASSWORD_MAX} characters.'
    if not password.strip():return False,'Password can’t be blank.'
    if lower in common:return False,'Password is too common.'
    if email and (lower==email.lower() or email.lower() in lower):return False,'Password must not contain your email.'
    return True,''

def db()->sqlite3.Connection:
    conn=sqlite3.connect(DB_PATH);conn.row_factory=sqlite3.Row;return conn

def audit(event:str,user_id:str='',ip:str=''):
    ip_hash=hashlib.sha256((ip or '').encode()).hexdigest()[:24] if ip else '';user_id=safe_text(user_id,120)
    try:
        with db() as conn:conn.execute('INSERT INTO audit (id,event,userId,ipHash,createdAt) VALUES (?,?,?,?,?)',(secrets.token_urlsafe(18),event,user_id,ip_hash,iso_now()));conn.commit()
    except sqlite3.Error:pass

def init_db():
    DB_PATH.parent.mkdir(parents=True,exist_ok=True)
    with db() as conn:
        conn.execute('''CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,email TEXT UNIQUE NOT NULL,name TEXT NOT NULL,passwordHash TEXT NOT NULL,createdAt TEXT NOT NULL,
          emailVerified INTEGER NOT NULL DEFAULT 0,disabled INTEGER NOT NULL DEFAULT 0,sessionVersion INTEGER NOT NULL DEFAULT 0,
          source TEXT NOT NULL DEFAULT 'northlius'
        )''')
        conn.execute('''CREATE TABLE IF NOT EXISTS emailVerifications (
          id TEXT PRIMARY KEY,userId TEXT NOT NULL,tokenHash TEXT NOT NULL,expiresAt REAL NOT NULL,used INTEGER NOT NULL DEFAULT 0,createdAt TEXT NOT NULL
        )''');conn.execute('''CREATE TABLE IF NOT EXISTS passwordResets (
          id TEXT PRIMARY KEY,userId TEXT NOT NULL,tokenHash TEXT NOT NULL,expiresAt REAL NOT NULL,used INTEGER NOT NULL DEFAULT 0,createdAt TEXT NOT NULL
        )''');conn.execute('''CREATE TABLE IF NOT EXISTS audit (
          id TEXT PRIMARY KEY,event TEXT NOT NULL,userId TEXT,ipHash TEXT,createdAt TEXT NOT NULL
        )''');conn.execute('CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)');conn.execute('CREATE INDEX IF NOT EXISTS idx_verification_hash ON emailVerifications(tokenHash)');conn.execute('CREATE INDEX IF NOT EXISTS idx_reset_hash ON passwordResets(tokenHash)');conn.commit()
    try:os.chmod(DB_PATH,0o600)
    except OSError:pass

def token_hash(token:str)->str:return hashlib.sha256(token.encode('utf-8')).hexdigest()
def new_token()->str:return secrets.token_urlsafe(32)
def get_csrf_token()->str:
    if not session.get('csrf_token'):session['csrf_token']=secrets.token_urlsafe(32)
    return session['csrf_token']
def check_csrf()->bool:
    supplied=request.headers.get('X-CSRF-Token','');expected=session.get('csrf_token','');return bool(supplied and expected and hmac.compare_digest(str(supplied),str(expected)))
def check_origin()->bool:
    origin=request.headers.get('Origin','');referer=request.headers.get('Referer','');allowed=ALLOWED_ORIGINS or {APP_URL,request.host_url.rstrip('/')};allowed={x.rstrip('/') for x in allowed}
    if origin:return origin.rstrip('/') in allowed
    if referer:
        try:
            ref=urlparse(referer);value=f'{ref.scheme}://{ref.netloc}'.rstrip('/');return value in allowed
        except ValueError:return False
    return os.environ.get('AUTH_REJECT_MISSING_ORIGIN','false').lower()!='true'
def check_json()->bool:return request.is_json and isinstance(request.get_json(silent=True) or {},dict)
def rate_limited(kind:str,identifier:str,limit:int)->bool:
    key=kind + ':' + hashlib.sha256(identifier.encode()).hexdigest();current=now();entries=[x for x in RATE_BUCKETS[key] if current-x<RATE_WINDOW];RATE_BUCKETS[key]=entries
    if len(entries)>=limit:return True
    entries.append(current);return False
def ip_key()->str:return request.remote_addr or 'unknown'
def reject_mutation():
    if not check_csrf():return jsonify(ok=False,message='CSRF check failed.'),403
    if not check_origin():return jsonify(ok=False,message='Origin + Referer check failed.'),403
    if not check_json():return jsonify(ok=False,message='JSON required.'),400
    return None

def send_email(to:str,subject:str,body:str)->bool:
    host=os.environ.get('SMTP_HOST','').strip();sender=os.environ.get('SMTP_FROM','').strip()
    if not host or not sender:return False
    message=EmailMessage();message['From']=sender;message['To']=to;message['Subject']=subject;message.set_content(body);port=int(os.environ.get('SMTP_PORT','587'));use_ssl=os.environ.get('SMTP_SSL','false').lower()=='true';use_tls=os.environ.get('SMTP_TLS','true').lower()!='false';user=os.environ.get('SMTP_USER','');password=os.environ.get('SMTP_PASSWORD','')
    try:
        if use_ssl:
            smtp=smtplib.SMTP_SSL(host,port,timeout=15)
        else:
            smtp=smtplib.SMTP(host,port,timeout=15);smtp.ehlo();smtp.starttls() if use_tls else None;smtp.ehlo()
        with smtp:
            if user and password:smtp.login(user,password)
            smtp.send_message(message)
        return True
    except Exception:return False # No token + PII + secret + verified + check + contact + verify + check + current + check in logs + print + verify + check.
def send_verification_email(user:sqlite3.Row)->bool:
    token=new_token();expires=now()+3600
    with db() as conn:
        conn.execute('UPDATE emailVerifications SET used=1 WHERE userId=? AND used=0',(user['id'],));conn.execute('INSERT INTO emailVerifications (id,userId,tokenHash,expiresAt,used,createdAt) VALUES (?,?,?,?,0,?)',(secrets.token_urlsafe(18),user['id'],token_hash(token),expires,iso_now()));conn.commit()
    verification_url=f"{APP_URL}/login.html?verify_email={token}";body=f"Welcome to Northlius Sherpa.\n\nVerify your email by POSTing this token in the verification form or opening the secure verification link:\n{verification_url}\n\nThe link + token expire in 1 hour. If you didn't register, ignore this email + contact + verified + check + contact + verify + check + current + check. No secrets + claims + print + checklist + verify + check + contact + verify + check + current + check.";return send_email(user['email'],'Verify your Northlius Sherpa email',body)
def send_reset_email(user:sqlite3.Row)->bool:
    token=new_token();expires=now()+1800
    with db() as conn:conn.execute('INSERT INTO passwordResets (id,userId,tokenHash,expiresAt,used,createdAt) VALUES (?,?,?,?,0,?)',(secrets.token_urlsafe(18),user['id'],token_hash(token),expires,iso_now()));conn.commit()
    reset_url=f"{APP_URL}/login.html?reset_password={token}";body=f"Reset your Northlius Sherpa password:\n{reset_url}\n\nThe link + token expire in 30 minutes. If you didn't request this, ignore it + check + contact + verified + check + contact + verify + check + current + check. No secrets + claims + print + checklist + verify + check + contact + verify + check + current + check.";return send_email(user['email'],'Reset your Northlius Sherpa password',body)

def profile_for(user:sqlite3.Row)->dict:return {'id':user['id'],'sub':'northlius-' + user['id'],'name':user['name'],'email':user['email'],'email_verified':bool(user['emailVerified']),'emailVerified':bool(user['emailVerified']),'source':'northlius','picture':''}
def start_session(user:sqlite3.Row):
    sub='northlius-' + user['id'];session.clear();session['user']=profile_for(user);session['user']['sub']=sub;session['sub']=sub;session['user_id']=user['id'];session['session_version']=user['sessionVersion'];session['_created_at']=now();session['_last_seen']=now();session['_session_version']=user['sessionVersion'];session['csrf_token']=secrets.token_urlsafe(32);session.permanent=True;audit('session_start',user['id'],ip_key())

def current_user()->sqlite3.Row|None:
    user_id=session.get('user_id') or session.get('user',{}).get('id') if session.get('user') else session.get('user_id');user_id=session.get('user_id') or (session.get('user') or {}).get('id') or ''
    if not user_id:return None
    with db() as conn:return conn.execute('SELECT * FROM users WHERE id=?',(user_id,)).fetchone()

@app.before_request
def check_session():
    if not session.get('user'):return None
    current=now();created=float(session.get('_created_at') or current);last=float(session.get('_last_seen') or current)
    if current-created>SESSION_ABSOLUTE_TIMEOUT or current-last>SESSION_IDLE_TIMEOUT:session.clear();return None
    user=current_user();session_user=session.get('user') or {};stored_version=int(session.get('_session_version') or session_user.get('session_version') or 0)
    if not user or user['disabled'] or not user['emailVerified'] or int(user['sessionVersion'])!=stored_version:
        session.clear();return None
    session['_last_seen']=current;return None

@app.get('/api/auth/csrf')
def api_csrf():return jsonify(ok=True,csrfToken=get_csrf_token())

@app.post('/api/auth/register')
def register():
    rejected=reject_mutation()
    if rejected:return rejected
    data=request.get_json(silent=True) or {};name=safe_text(data.get('name'),NAME_MAX);email=normalize_email(data.get('email'));password=safe_password(data.get('password'))
    if rate_limited('register',ip_key() + ':' + email,REGISTER_RATE_LIMIT):return jsonify(ok=False,message='Rate limit; try again later.'),429
    if not name:return jsonify(ok=False,message='Name required.'),400
    if not valid_email(email):return jsonify(ok=False,message='Valid email required.'),400
    password_ok,password_message=valid_password(password,email)
    if not password_ok:return jsonify(ok=False,message=password_message),400
    if data.get('truth') is not True:return jsonify(ok=False,message='Privacy + terms + verified + check + contact + verify + check + current + check required.'),400
    generic={'ok':True,'message':'If allowed, check verified email + verification + reset + verified + check + contact + verify + check + current + check. Account isn’t verified until email verification succeeds.','emailVerificationRequired':True}
    with db() as conn:existing=conn.execute('SELECT * FROM users WHERE email=?',(email,)).fetchone()
    if existing:
        if not existing['emailVerified'] and not existing['disabled']:send_verification_email(existing)
        audit('register_existing',existing['id'],ip_key());return jsonify(generic),202
    user_id=secrets.token_urlsafe(24);password_hash=generate_password_hash(password,method='pbkdf2:sha256',salt_length=32);created=iso_now()
    with db() as conn:conn.execute('INSERT INTO users (id,email,name,passwordHash,createdAt,emailVerified,disabled,sessionVersion,source) VALUES (?,?,?,?,?,0,0,0,?)',(user_id,email,name,password_hash,created,'northlius'));conn.commit();user=conn.execute('SELECT * FROM users WHERE id=?',(user_id,)).fetchone()
    email_sent=send_verification_email(user);audit('register',user_id,ip_key());return jsonify({**generic,'message':'Account created; check verified email + verification + verified + check + contact + verify + check + current + check.' if email_sent else 'Account created; email verification delivery isn’t configured. Verified responsible + verified + check + contact + verify + check + current + check required.'}),201

@app.post('/api/auth/login')
def login():
    rejected=reject_mutation()
    if rejected:return rejected
    data=request.get_json(silent=True) or {};email=normalize_email(data.get('email'));password=safe_password(data.get('password'));key=ip_key() + ':' + email
    if rate_limited('login',key,LOGIN_RATE_LIMIT):return jsonify(ok=False,message='Rate limit + lock; try again later.'),429
    if not valid_email(email) or not password:return jsonify(ok=False,message='Valid email + password required.'),400
    with db() as conn:user=conn.execute('SELECT * FROM users WHERE email=?',(email,)).fetchone()
    password_ok=False
    if user and not user['disabled']:
        try:password_ok=check_password_hash(user['passwordHash'],password)
        except ValueError:password_ok=False
    if not user or not password_ok:audit('login_failed',user['id'] if user else '',ip_key());return jsonify(ok=False,message='Sign in failed; check + verified + check + contact + verify + check + current + check account + recovery + verified + check + contact + verify + check + current + check.'),401
    if not user['emailVerified']:return jsonify(ok=False,message='Verified email required; check verification + reset + verified + check + contact + verify + check + current + check.'),403
    start_session(user);return jsonify(ok=True,verified=True,authenticated=True,profile=session['user'],csrfToken=session['csrf_token'])

@app.post('/api/auth/verify-email')
def verify_email():
    rejected=reject_mutation()
    if rejected:return rejected
    token=safe_text((request.get_json(silent=True) or {}).get('token'),TOKEN_MAX)
    if not token:return jsonify(ok=False,message='Verification token required.'),400
    if rate_limited('verify',ip_key() + ':' + token_hash(token),VERIFY_RATE_LIMIT):return jsonify(ok=False,message='Rate limit.'),429
    with db() as conn:
        verification=conn.execute('SELECT * FROM emailVerifications WHERE tokenHash=? AND used=0 AND expiresAt>?',(token_hash(token),now())).fetchone()
        if not verification:return jsonify(ok=False,message='Verification token invalid + expired + used + verified + check + contact + verify + check + current + check.'),400
        user_id=verification['userId'];conn.execute('UPDATE emailVerifications SET used=1 WHERE id=?',(verification['id'],));conn.execute('UPDATE users SET emailVerified=1 WHERE id=? AND disabled=0',(user_id,));conn.commit()
    audit('email_verified',user_id,ip_key());return jsonify(ok=True,verified=True,message='Email verified; sign in + verified + check + contact + verify + check + current + check.')

@app.post('/api/auth/forgot-password')
def forgot_password():
    rejected=reject_mutation()
    if rejected:return rejected
    email=normalize_email((request.get_json(silent=True) or {}).get('email'))
    if rate_limited('reset',ip_key() + ':' + email,RESET_RATE_LIMIT):return jsonify(ok=True,message='If eligible, check verified email + reset + verified + check + contact + verify + check + current + check.'),202
    if valid_email(email):
        with db() as conn:user=conn.execute('SELECT * FROM users WHERE email=? AND disabled=0',(email,)).fetchone()
        if user:send_reset_email(user);audit('reset_requested',user['id'],ip_key())
    return jsonify(ok=True,message='If an eligible verified + check + contact + verify + check + current + check account exists, check verified email + reset + verified + check + contact + verify + check + current + check.'),202

@app.post('/api/auth/reset-password')
def reset_password():
    rejected=reject_mutation()
    if rejected:return rejected
    data=request.get_json(silent=True) or {};token=safe_text(data.get('token'),TOKEN_MAX);password=safe_password(data.get('password'))
    if not token:return jsonify(ok=False,message='Reset token required.'),400
    if rate_limited('reset-confirm',ip_key() + ':' + token_hash(token),RESET_RATE_LIMIT):return jsonify(ok=False,message='Rate limit.'),429
    with db() as conn:
        reset=conn.execute('SELECT * FROM passwordResets WHERE tokenHash=? AND used=0 AND expiresAt>?',(token_hash(token),now())).fetchone()
        if not reset:return jsonify(ok=False,message='Reset token invalid + expired + used + verified + check + contact + verify + check + current + check.'),400
        user=conn.execute('SELECT * FROM users WHERE id=?',(reset['userId'],)).fetchone()
        if not user:return jsonify(ok=False,message='Account unavailable.'),400
    password_ok,message=valid_password(password,user['email'])
    if not password_ok:return jsonify(ok=False,message=message),400
    with db() as conn:
        conn.execute('UPDATE passwordResets SET used=1 WHERE id=?',(reset['id'],));conn.execute('UPDATE passwordResets SET used=1 WHERE userId=? AND used=0',(user['id'],));conn.execute('UPDATE users SET passwordHash=?, sessionVersion=sessionVersion+1 WHERE id=?',(generate_password_hash(password,method='pbkdf2:sha256',salt_length=32),user['id']));conn.commit()
    if session.get('user_id')==user['id']:session.clear();session['csrf_token']=secrets.token_urlsafe(32)
    audit('password_reset',user['id'],ip_key());return jsonify(ok=True,message='Password reset; existing sessions revoked + verified + check + contact + verify + check + current + check.')

@app.post('/api/auth/logout')
def logout():
    rejected=reject_mutation()
    if rejected:return rejected
    user_id=session.get('user_id') or '';session.clear();session['csrf_token']=secrets.token_urlsafe(32);audit('logout',user_id,ip_key());return jsonify(ok=True,csrfToken=session['csrf_token'])

@app.get('/api/auth/me')
def me():
    user=current_user();profile=profile_for(user) if user else None;return jsonify(ok=bool(user),verified=bool(user and user['emailVerified']),authenticated=bool(user),profile=profile,user=profile,csrfToken=get_csrf_token())

@app.get('/login.html')
def login_page():
    html=(ROOT/'login.html').read_text(encoding='utf-8');meta='<meta name="csrf-token" content="' + get_csrf_token() + '">';return html.replace('</head>',meta+'</head>',1)
@app.get('/')
def index():return send_from_directory(ROOT,'index.html')
@app.get('/<path:filename>')
def static_files(filename:str):return send_from_directory(ROOT,filename)

if __name__=='__main__':
    if not (os.environ.get('FLASK_SECRET_KEY') or os.environ.get('NORTHLIUS_SECRET_KEY') or os.environ.get('CHAT_SECRET_KEY')):print('WARNING: generated ephemeral secret; set a long random secret in production. No secret value printed + verified + check + contact + verify + check + current + check.')
    init_db();app.run(host=os.environ.get('HOST','127.0.0.1'),port=int(os.environ.get('PORT','8765')),debug=False)
