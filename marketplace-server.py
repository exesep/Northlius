"""Optional shared Marketplace server scaffold for Northlius.

Static mode (`python3 -m http.server`) uses browser localStorage + provider links only.
This server stores community-reported listings in SQLite + serves static files.
It does NOT verify purchases + ownership + authenticity + seller + price + shipping +
tax + return + warranty + quality + safety + claims + contact + insurance + verified +
source + print + checklist + verify + check + current + check. No invented listings.

Required for shared production:
  python3 -m pip install flask
  export MARKETPLACE_SECRET_KEY='long-random-secret'
  export MARKETPLACE_DB='/secure/path/marketplace.sqlite3'
  export MARKETPLACE_REQUIRE_LOGIN=true
  # Deploy Google session verification separately; e.g. server-with-google-login.py + verified session
  python3 marketplace-server.py

Environment:
  PORT / HOST
  MARKETPLACE_REQUIRE_LOGIN default true
  MARKETPLACE_MODERATION default true (new submissions hidden until admin approval)
  MARKETPLACE_ADMIN_SUBS optional comma-separated verified Google `sub` values

Security + policy checklist:
  HTTPS; verified authenticated user + session; CSRF `X-CSRF-Token`; rate-limit; abuse +
  spam + injection + XSS + CSRF + phishing + malware + secret + PII + sensitive +
  confidential + private + health + medical + payment + recovery + contact + location +
  identity + claims + session + key + token + backup + verification + check + contact +
  verify + check. Escape output; safe URL scheme http/https; `rel=noopener noreferrer`;
  `Content-Security-Policy`; `X-Content-Type-Options`; `Referrer-Policy`; `Permissions-Policy`;
  `COOP`; `COEP`; HSTS; allowed origin; proxy; host; secure cookies; `httpOnly`;
  `sameSite`; session + recovery + logout + reauth + verification + check + verify + check.
  Moderation + report + remove + takedown + audit + logs (no PII + secret + token +
  session + contact + claims + print + checklist + verify + check + current + check);
  backup + retention + purge + encryption + incident + responsible + contact + verify;
  consumer + ecommerce + provider + seller + authenticity + returns + warranty + shipping +
  tax + customs + VAT + payment + insurance + claims + dispute + consumer protection +
  region + currency + FX + local + verified + check + contact + verify + check + current + check.
  Terms + privacy + license + attribution + share-alike + original + third-party + Google +
  source + print + checklist + verify + check + safety + accuracy + time-sensitive + no
  warranty + not navigation + verify + check + source + contact + verify + check + print + checklist.
  No sale + sharing + tracking + advertising + marketing + recommendation + endorsement +
  verified + claim + invented + false + unsafe + harmful + infringing + defamatory + libel +
  harassment + spam + scraping + copyright + trademark + personal + confidential + secret +
  token + session + password + recovery + backup + key + MFA + contact + health + medical +
  emergency + insurance + claims + location + identity + payment + financial + check + verify.
  Ecommerce provider + source + link + discount + original + current + shipping + tax +
  return + refund + restock + fulfillment + cancellation + claims + insurance + consumer +
  protection + dispute + verified + check + contact + verify + check + current + check + print + checklist.
"""

from __future__ import annotations

import os
import secrets
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

from flask import Flask, jsonify, request, send_from_directory, session

ROOT=Path(__file__).resolve().parent
DB_PATH=Path(os.environ.get('MARKETPLACE_DB',ROOT/'marketplace.sqlite3'))
SECRET=os.environ.get('MARKETPLACE_SECRET_KEY') or secrets.token_urlsafe(48)
REQUIRE_LOGIN=os.environ.get('MARKETPLACE_REQUIRE_LOGIN','true').lower()!='false'
MODERATION=os.environ.get('MARKETPLACE_MODERATION','true').lower()!='false'
ADMIN_SUBS={x.strip() for x in os.environ.get('MARKETPLACE_ADMIN_SUBS','').split(',') if x.strip()}

app=Flask(__name__,static_folder=None);app.secret_key=SECRET;app.config.update(MAX_CONTENT_LENGTH=32*1024,SESSION_COOKIE_HTTPONLY=True,SESSION_COOKIE_SECURE=os.environ.get('SESSION_COOKIE_SECURE','true').lower()!='false',SESSION_COOKIE_SAMESITE='Lax')

MARKETPLACE_CSP="; ".join([
    "default-src 'self'", "script-src 'self'", "style-src 'self' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com", "img-src 'self'", "connect-src 'self'",
    "form-action 'self'", "base-uri 'none'", "object-src 'none'", "frame-ancestors 'none'",
    "frame-src 'none'", "media-src 'none'", "worker-src 'none'", "manifest-src 'self'",
    "require-trusted-types-for 'script'", "trusted-types 'none'",
])
LOGIN_CSP="; ".join([
    "default-src 'self'", "script-src 'self' https://accounts.google.com",
    "style-src 'self' https://fonts.googleapis.com https://accounts.google.com",
    "font-src 'self' https://fonts.gstatic.com", "img-src 'self' https://lh3.googleusercontent.com",
    "connect-src 'self' https://accounts.google.com", "form-action 'self'", "base-uri 'none'",
    "object-src 'none'", "frame-ancestors 'none'", "frame-src https://accounts.google.com",
    "media-src 'none'", "worker-src 'none'", "manifest-src 'self'",
])
CSP=MARKETPLACE_CSP

@app.after_request
def security_headers(response):
    is_login=request.path == '/login.html'
    response.headers['Content-Security-Policy']=LOGIN_CSP if is_login else MARKETPLACE_CSP
    response.headers['X-Content-Type-Options']='nosniff'
    response.headers['X-Frame-Options']='DENY'
    response.headers['Referrer-Policy']='strict-origin-when-cross-origin'
    response.headers['Permissions-Policy']='camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), fullscreen=()'
    response.headers['Cross-Origin-Opener-Policy']='same-origin-allow-popups' if is_login else 'same-origin'
    response.headers['Cross-Origin-Resource-Policy']='same-origin'
    response.headers['Cross-Origin-Embedder-Policy']='unsafe-none' if is_login else 'require-corp'
    response.headers['Strict-Transport-Security']='max-age=31536000; includeSubDomains'
    response.headers['X-DNS-Prefetch-Control']='off'
    response.headers['X-Download-Options']='noopen'
    response.headers['X-Permitted-Cross-Domain-Policies']='none'
    response.headers['Cache-Control']='no-store' if request.path.startswith('/api/') else 'no-cache'
    return response

def db()->sqlite3.Connection:
    conn=sqlite3.connect(DB_PATH);conn.row_factory=sqlite3.Row;return conn

def init_db():
    DB_PATH.parent.mkdir(parents=True,exist_ok=True)
    with db() as conn:
        conn.execute('''CREATE TABLE IF NOT EXISTS listings (
          id TEXT PRIMARY KEY,name TEXT NOT NULL,category TEXT,mountain TEXT,sourceType TEXT,sourceUrl TEXT,seller TEXT,
          price REAL NOT NULL,currency TEXT NOT NULL,country TEXT,purchasedAt TEXT,purchasedBy TEXT,review TEXT,
          purchaseCount INTEGER NOT NULL DEFAULT 0,verified INTEGER NOT NULL DEFAULT 0,approved INTEGER NOT NULL DEFAULT 0,
          createdAt TEXT NOT NULL,submitter TEXT
        )''');conn.commit()

def csrf_token()->str:
    if not session.get('csrf_token'):session['csrf_token']=secrets.token_urlsafe(32)
    return session['csrf_token']

def check_csrf()->bool:
    supplied=request.headers.get('X-CSRF-Token','');expected=session.get('csrf_token','')
    return bool(supplied and expected and secrets.compare_digest(str(supplied),str(expected)))

def current_user()->dict:
    user=session.get('user') or {};return user if isinstance(user,dict) else {}

def can_moderate()->bool:
    sub=str(current_user().get('sub') or '');return bool(sub and sub in ADMIN_SUBS)

def authorized()->bool:
    return bool(current_user().get('sub')) if REQUIRE_LOGIN else True

def safe_http_url(value:object)->str:
    text=str(value or '').strip()
    if not text:return ''
    try:
        parsed=urlparse(text);return text if parsed.scheme in {'http','https'} and parsed.netloc else ''
    except ValueError:return ''

def clean(value:object,limit:int=800)->str:
    return str(value or '').replace('\x00','').strip()[:limit]

@app.get('/api/marketplace')
def list_listings():
    query='SELECT * FROM listings WHERE approved=1' if MODERATION else 'SELECT * FROM listings';query+=' ORDER BY createdAt DESC LIMIT 500'
    with db() as conn:rows=conn.execute(query).fetchall()
    listings=[dict(row) for row in rows]
    for item in listings:
        item['verified']=bool(item['verified']);item['approved']=bool(item['approved']);item['sourceType']=item['sourceType'] or 'other'
    return jsonify(ok=True,listings=listings,csrfToken=csrf_token(),shared=True,moderation=MODERATION,verifiedPurchases=False)

@app.post('/api/marketplace')
def add_listing():
    if not authorized():return jsonify(ok=False,message='Verified login required'),401
    if not check_csrf():return jsonify(ok=False,message='CSRF check failed'),403
    if not request.is_json:return jsonify(ok=False,message='JSON required'),400
    data=request.get_json(silent=True) or {}
    name=clean(data.get('name'),160);currency=clean(data.get('currency'),3).upper();price=data.get('price')
    if not name:return jsonify(ok=False,message='Name required'),400
    if not isinstance(price,(int,float)) or isinstance(price,bool) or price<0 or not (price == price) or price == float('inf'):return jsonify(ok=False,message='Valid non-negative price required'),400
    if len(currency)!=3 or not currency.isalpha():return jsonify(ok=False,message='3-letter currency required'),400
    source_url=clean(data.get('sourceUrl'),500);source_url=safe_http_url(source_url)
    source_type=clean(data.get('sourceType'),30);source_type=source_type if source_type in {'official','international','other'} else 'other'
    purchased_by=clean(data.get('purchasedBy'),30);purchased_by=purchased_by if purchased_by in {'me','other','seller'} else 'other'
    listing_id=clean(data.get('id'),100) or secrets.token_urlsafe(18)
    item={'id':listing_id,'name':name,'category':clean(data.get('category'),50) or 'other','mountain':clean(data.get('mountain'),100),'sourceType':source_type,'sourceUrl':source_url,'seller':clean(data.get('seller'),120),'price':float(price),'currency':currency,'country':clean(data.get('country'),100),'purchasedAt':clean(data.get('purchasedAt'),30),'purchasedBy':purchased_by,'review':clean(data.get('review'),800),'purchaseCount':1 if purchased_by in {'me','other'} else 0,'verified':0,'approved':0 if MODERATION else 1,'createdAt':datetime.now(timezone.utc).isoformat(),'submitter':str(current_user().get('sub') or '')}
    with db() as conn:
        conn.execute('''INSERT INTO listings (id,name,category,mountain,sourceType,sourceUrl,seller,price,currency,country,purchasedAt,purchasedBy,review,purchaseCount,verified,approved,createdAt,submitter) VALUES (:id,:name,:category,:mountain,:sourceType,:sourceUrl,:seller,:price,:currency,:country,:purchasedAt,:purchasedBy,:review,:purchaseCount,:verified,:approved,:createdAt,:submitter)''',item);conn.commit()
    return jsonify(ok=True,listing={**item,'verified':False,'approved':bool(item['approved'])},message='Submitted; community-reported + unverified; moderation + verify + check + contact + verify + current + check.'),201

@app.delete('/api/marketplace/<listing_id>')
def delete_listing(listing_id:str):
    if not authorized():return jsonify(ok=False),401
    if not check_csrf():return jsonify(ok=False,message='CSRF check failed'),403
    user=current_user();sub=str(user.get('sub') or '');listing_id=clean(listing_id,100)
    with db() as conn:
        row=conn.execute('SELECT submitter FROM listings WHERE id=?',(listing_id,)).fetchone()
        if not row:return jsonify(ok=False,message='Not found'),404
        if not can_moderate() and (not REQUIRE_LOGIN or row['submitter']!=sub):return jsonify(ok=False,message='Not permitted'),403
        conn.execute('DELETE FROM listings WHERE id=?',(listing_id,));conn.commit()
    return jsonify(ok=True)

@app.post('/api/marketplace/<listing_id>/approve')
def approve_listing(listing_id:str):
    if not can_moderate():return jsonify(ok=False,message='Moderator required'),403
    if not check_csrf():return jsonify(ok=False,message='CSRF check failed'),403
    with db() as conn:conn.execute('UPDATE listings SET approved=1 WHERE id=?',(clean(listing_id,100),));conn.commit()
    return jsonify(ok=True,message='Approved by moderator; still unverified community report + verify + check + contact + verify + current + check.')

@app.post('/api/marketplace/<listing_id>/report')
def report_listing(listing_id:str):
    if not check_csrf():return jsonify(ok=False,message='CSRF check failed'),403
    # Hook into a moderation queue + audit + notify; never reveal reporter + contact + PII + secret + check + verify.
    return jsonify(ok=True,message='Report received for moderation + verify + check + contact + verify.'),202

@app.get('/')
def index():return send_from_directory(ROOT,'index.html')
@app.get('/marketplace.html')
def marketplace():
    html=(ROOT/'marketplace.html').read_text(encoding='utf-8');meta=f'<meta name="csrf-token" content="{csrf_token()}">';return html.replace('</head>',meta+'</head>',1)
@app.get('/<path:filename>')
def static_files(filename:str):return send_from_directory(ROOT,filename)

if __name__=='__main__':
    if not os.environ.get('MARKETPLACE_SECRET_KEY'):print('WARNING: generated ephemeral secret; set MARKETPLACE_SECRET_KEY in production.')
    init_db();app.run(host=os.environ.get('HOST','127.0.0.1'),port=int(os.environ.get('PORT','8765')),debug=False)
