"""Optional production-oriented scaffold for Northlius Google login.

Static mode (`python3 -m http.server`) does NOT verify Google tokens.
This server verifies Google ID token + creates a protected Flask session.
Required environment:
  GOOGLE_CLIENT_ID       OAuth 2.0 Web client ID (same public client id used by GIS)
  FLASK_SECRET_KEY       Long random server secret; never commit it
Optional:
  SESSION_COOKIE_SECURE  true/false (default true; set false only for localhost testing)

Install:
  pip install flask google-auth

Run:
  export GOOGLE_CLIENT_ID='...'
  export FLASK_SECRET_KEY="$(python3 -c 'import secrets; print(secrets.token_urlsafe(48))')"
  python3 server-with-google-login.py

Production checklist:
  HTTPS; allowed origins; Google Authorized JavaScript origins; CSRF; rate limiting;
  secure/httpOnly/sameSite cookies; session expiry + rotation; account status;
  verified-email policy; privacy + consent + retention; logout; no token logging;
  secrets manager; reverse proxy; Content Security Policy; Trusted Types; review Google OAuth policy.
"""

from __future__ import annotations

import hmac
import os
import secrets
from pathlib import Path

from flask import Flask, jsonify, request, session, send_from_directory
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

ROOT = Path(__file__).resolve().parent
GOOGLE_CLIENT_ID = os.environ.get('GOOGLE_CLIENT_ID', '').strip()
FLASK_SECRET_KEY = os.environ.get('FLASK_SECRET_KEY', '').strip()

if not GOOGLE_CLIENT_ID: raise RuntimeError('GOOGLE_CLIENT_ID is required')
if not FLASK_SECRET_KEY: raise RuntimeError('FLASK_SECRET_KEY is required')

app = Flask(__name__, static_folder=None)
app.secret_key = FLASK_SECRET_KEY
app.config.update(
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SECURE=os.environ.get('SESSION_COOKIE_SECURE','true').lower() != 'false',
    SESSION_COOKIE_SAMESITE='Lax',
    PERMANENT_SESSION_LIFETIME=60 * 60,
    MAX_CONTENT_LENGTH=32 * 1024,
)

def get_csrf_token() -> str:
    token = session.get('csrf_token')
    if not token:
        token = secrets.token_urlsafe(32); session['csrf_token']=token
    return token

def check_csrf() -> bool:
    supplied = request.headers.get('X-CSRF-Token','')
    expected = session.get('csrf_token','')
    return bool(supplied and expected and hmac.compare_digest(str(supplied),str(expected)))

@app.get('/api/auth/nonce')
def google_nonce():
    nonce = secrets.token_urlsafe(32); session['google_nonce']=nonce
    return jsonify(nonce=nonce)

@app.post('/api/auth/google')
def google_callback():
    if not check_csrf():
        # The bundled GIS page does not inject a server CSRF meta tag automatically.
        # Reject rather than silently weakening CSRF; inject `csrf-token` + configure GIS in production.
        return jsonify(ok=False,message='CSRF check failed. Inject server-generated CSRF token and retry.'),403
    if not request.is_json: return jsonify(ok=False,message='JSON required'),400
    credential = (request.get_json(silent=True) or {}).get('credential','')
    if not isinstance(credential,str) or not credential or len(credential) > 16_384: return jsonify(ok=False,message='Missing or invalid Google ID token'),400
    try:
        info = id_token.verify_oauth2_token(credential,google_requests.Request(),GOOGLE_CLIENT_ID)
    except ValueError:
        return jsonify(ok=False,message='Google ID token verification failed'),401
    # verify_oauth2_token checks signature, issuer, audience + expiry. Check nonce if it was used.
    expected_nonce = session.pop('google_nonce',None)
    if expected_nonce and not hmac.compare_digest(str(info.get('nonce','')),str(expected_nonce)):
        return jsonify(ok=False,message='Google nonce verification failed'),401
    if not info.get('sub'): return jsonify(ok=False,message='Google subject missing'),401
    # Change email policy according to your app. Many apps require `email_verified` for email-based linking.
    if info.get('email') and not info.get('email_verified'):
        return jsonify(ok=False,message='Verified Google email required'),401
    profile = {key:info.get(key) for key in ('sub','email','name','picture','given_name','family_name') if info.get(key)}
    session.clear(); session['user']=profile; session['csrf_token']=secrets.token_urlsafe(32); session.permanent=True
    return jsonify(ok=True,verified=True,authenticated=True,profile=profile,csrfToken=session['csrf_token'])

@app.post('/api/auth/logout')
def logout():
    if not check_csrf(): return jsonify(ok=False,message='CSRF check failed'),403
    session.clear(); return jsonify(ok=True)

@app.get('/api/auth/me')
def me():
    return jsonify(ok=bool(session.get('user')),profile=session.get('user'),csrfToken=get_csrf_token())

@app.get('/')
def index(): return send_from_directory(ROOT,'index.html')

@app.get('/login.html')
def login():
    html=(ROOT/'login.html').read_text(encoding='utf-8')
    meta=f'<meta name="csrf-token" content="{get_csrf_token()}">'
    html=html.replace('</head>',meta+'</head>',1); return html

@app.get('/<path:filename>')
def static_files(filename:str): return send_from_directory(ROOT,filename)

if __name__ == '__main__':
    app.run(host=os.environ.get('HOST','127.0.0.1'),port=int(os.environ.get('PORT','8765')),debug=False)
