(() => {
  'use strict';

  const status = document.getElementById('login-status');
  const googleArea = document.getElementById('google-signin');
  const fallback = document.getElementById('google-signin-fallback');
  const profileCard = document.getElementById('profile-card');
  const profilePhoto = document.getElementById('profile-photo');
  const profileName = document.getElementById('profile-name');
  const profileEmail = document.getElementById('profile-email');
  const profileNote = document.getElementById('profile-note');
  const verificationBadge = document.getElementById('verification-badge');
  const logoutButton = document.getElementById('logout-button');
  const accountStatus = document.getElementById('account-status'); const accountLoginForm=document.getElementById('northlius-login-form'); const accountRegisterForm=document.getElementById('northlius-register-form'); const accountLoginMode=document.getElementById('account-login-mode'); const accountRegisterMode=document.getElementById('account-register-mode'); const forgotPasswordForm=document.getElementById('forgot-password-form'); const resetPasswordForm=document.getElementById('reset-password-form'); const verifyEmailForm=document.getElementById('verify-email-form'); const recoveryDetails=document.getElementById('account-recovery');
  // Client IDs are public, but configuration comes only from trusted local server files or meta tags; query-string injection is refused.
  const configuredClientId = window.NORTHLIUS_GOOGLE_CLIENT_ID || document.querySelector('meta[name="google-client-id"]')?.content || '';
  const clientId = typeof configuredClientId === 'string' && /^[A-Za-z0-9._-]{1,255}$/.test(configuredClientId.trim()) ? configuredClientId.trim() : '';
  let googleReady = false;

  function setStatus(message, type = '') {
    if (!status) return;
    status.textContent = safeText(message,800); status.classList.remove('is-error','is-ready'); if (type === 'is-error' || type === 'is-ready') status.classList.add(type);
  }

  function safeText(value, maxLength = 500) {
    try { return String(value ?? '').replace(/\0/g,'').trim().slice(0,maxLength); } catch { return ''; }
  }

  function safeProfileImage(value) {
    try {
      const url = new URL(String(value ?? '').trim());
      return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
    } catch { return ''; }
  }

  function decodeJwtPayloadForDisplay(token) {
    // Display only. NEVER trust client-side decoding for authentication. Server verification is authoritative.
    try {
      if (typeof token !== 'string' || token.length === 0 || token.length > 16384) return {};
      const parts = token.split('.'); if (parts.length !== 3 || parts.some((part)=>!part)) return {};
      const part = parts[1]; if (!/^[A-Za-z0-9_-]+$/.test(part)) return {};
      const base64 = part.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(part.length / 4) * 4,'=');
      const bytes = Uint8Array.from(atob(base64),(char)=>char.charCodeAt(0));
      const payload = JSON.parse(new TextDecoder().decode(bytes));
      return payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : {};
    } catch { return {}; }
  }

  function renderProfile(profile = {}, { serverVerified = false, note = '' } = {}) {
    const safeProfile = profile && typeof profile === 'object' ? profile : {};
    const name = safeText(safeProfile.name || safeProfile.given_name || safeProfile.email || 'Google user',120);
    const email = safeText(safeProfile.email || 'No email supplied',254);
    if (profileName) profileName.textContent = name;
    if (profileEmail) profileEmail.textContent = email;
    if (profilePhoto) {
      const picture = safeProfileImage(safeProfile.picture); profilePhoto.src = picture; profilePhoto.hidden = !picture; profilePhoto.alt = picture ? `${name} profile photo` : '';
    }
    if (verificationBadge) { verificationBadge.textContent = serverVerified === true ? 'Server verified' : 'Google token received'; verificationBadge.classList.toggle('is-server-verified',serverVerified === true); }
    if (profileNote) profileNote.textContent = safeText(note || (serverVerified ? 'Server verified ID token and protected session.' : 'Token decoded in browser for display only. Server verification and session creation are still required.'),800);
    if (profileCard) profileCard.hidden = false;
    setStatus(serverVerified ? 'Google login verified on server.' : 'Google returned an ID token; server verification is not connected.', serverVerified ? 'is-ready' : 'is-error');
  }

  function setAccountStatus(message,type=''){if(accountStatus){accountStatus.textContent=safeText(message,800);accountStatus.classList.remove('is-error','is-ready');if(type==='is-error'||type==='is-ready')accountStatus.classList.add(type);}}
  function renderAccount(profile={},note='Verified Northlius Sherpa session.'){renderProfile(profile,{serverVerified:true,note});const eyebrow=profileCard?.querySelector('.eyebrow');if(eyebrow)eyebrow.textContent='Northlius Sherpa account';}
  function setAccountMode(mode){const register=mode==='register';if(accountLoginForm)accountLoginForm.hidden=register;if(accountRegisterForm)accountRegisterForm.hidden=!register;if(accountLoginMode)accountLoginMode.classList.toggle('is-active',!register);if(accountRegisterMode)accountRegisterMode.classList.toggle('is-active',register);setAccountStatus('');}
  function validEmail(value){return typeof value==='string' && value.length<=254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);}
  function safePassword(value){try{return String(value ?? '').replace(/\0/g,'').slice(0,128);}catch{return '';}}
  function validPassword(value){const password=safePassword(value);if(password.length<12 || password.length>128)return false;if(/^\s*$/.test(password))return false;const lower=password.toLowerCase();if(['password','password123','123456789012','1234567890123','qwertyuiop123','letmein12345','northlius123','northliussherpa123'].includes(lower))return false;return true;}
  function setCsrfToken(token){if(typeof token!=='string' || !token)return;let meta=document.querySelector('meta[name="csrf-token"]');if(!meta){meta=document.createElement('meta');meta.name='csrf-token';document.head.append(meta);}meta.content=safeText(token,500);}
  async function getCsrfToken(){const meta=document.querySelector('meta[name="csrf-token"]');if(meta?.content)return meta.content;try{const controller=new AbortController();const timer=window.setTimeout(()=>controller.abort(),8000);const response=await fetch('/api/auth/csrf',{credentials:'same-origin',mode:'same-origin',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal});window.clearTimeout(timer);if(!response.ok)return '';const data=await response.json();const token=data?.csrfToken || data?.csrf_token || '';setCsrfToken(token);return typeof token==='string'?token:'';}catch{return '';}}
  async function apiJson(url,{method='GET',body,timeout=10000}={}){const controller=new AbortController();const timer=window.setTimeout(()=>controller.abort(),timeout);try{const csrf=method==='GET' ? '' : await getCsrfToken();const headers={'X-CSRF-Token':csrf};if(body!==undefined)headers['Content-Type']='application/json';const response=await fetch(url,{method,headers,credentials:'same-origin',mode:'same-origin',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',...(body===undefined?{}:{body:JSON.stringify(body)}),signal:controller.signal});let data={};try{data=await response.json();}catch{data={};}if(data?.csrfToken)setCsrfToken(data.csrfToken);if(data?.csrf_token)setCsrfToken(data.csrf_token);return{ok:response.ok && data?.ok!==false,status:response.status,data};}catch{return{ok:false,status:0,data:{message:'Shared account server isn’t connected.'}};}finally{window.clearTimeout(timer);}}
  async function handleNorthliusLogin(event){event.preventDefault();if(!accountLoginForm)return;setAccountStatus('Checking secure account…');const email=safeText(accountLoginForm.querySelector('#account-login-email')?.value || '',254).toLowerCase();const password=safePassword(accountLoginForm.querySelector('#account-login-password')?.value);if(!validEmail(email)){setAccountStatus('Enter a valid email.','is-error');return;}if(!password){setAccountStatus('Enter your password.','is-error');return;}const result=await apiJson('/api/auth/login',{method:'POST',body:{email,password}});const data=result.data || {};if(result.ok && data.ok!==false){const profile=data.profile || data.user || {email,name:email};renderAccount(profile,data.message || 'Signed in with a verified Northlius Sherpa session.');setAccountStatus('Signed in.' ,'is-ready');accountLoginForm.reset();}else setAccountStatus(data.message || 'Sign in failed. Check your account or use Google.','is-error');}
  async function handleNorthliusRegister(event){event.preventDefault();if(!accountRegisterForm)return;setAccountStatus('Creating protected account…');const name=safeText(accountRegisterForm.querySelector('#account-register-name')?.value || '',120);const email=safeText(accountRegisterForm.querySelector('#account-register-email')?.value || '',254).toLowerCase();const password=safePassword(accountRegisterForm.querySelector('#account-register-password')?.value);const confirm=safePassword(accountRegisterForm.querySelector('#account-register-password-confirm')?.value);const truth=Boolean(accountRegisterForm.querySelector('#account-register-truth')?.checked);if(!name){setAccountStatus('Enter your name.','is-error');return;}if(!validEmail(email)){setAccountStatus('Enter a valid email.','is-error');return;}if(!validPassword(password)){setAccountStatus('Use a unique strong password: 12–128 characters, not blank, not common, and no NUL characters.','is-error');return;}if(password!==confirm){setAccountStatus('Passwords don’t match.','is-error');return;}if(!truth){setAccountStatus('Read and accept the privacy policy and terms.','is-error');return;}if(password.toLowerCase()===email.toLowerCase() || password.toLowerCase().includes(email.toLowerCase())){setAccountStatus('Password must not contain your email.','is-error');return;}const result=await apiJson('/api/auth/register',{method:'POST',body:{name,email,password,truth}});const data=result.data || {};if(result.ok && data.ok!==false){accountRegisterForm.reset();setAccountMode('login');setAccountStatus(data.message || 'Account request received. Check your email to verify the account.','is-ready');}else setAccountStatus(data.message || 'Account creation failed. Check your details or use Google.','is-error');}
  async function handleForgotPassword(event){event.preventDefault();if(!forgotPasswordForm)return;const email=safeText(forgotPasswordForm.querySelector('#recovery-email')?.value || '',254).toLowerCase();if(!validEmail(email)){setAccountStatus('Enter a valid recovery email.','is-error');return;}const result=await apiJson('/api/auth/forgot-password',{method:'POST',body:{email}});setAccountStatus((result.data?.message) || 'If an eligible account exists, check your email for a password-reset link.','is-ready');}
  async function handleResetPassword(event){event.preventDefault();if(!resetPasswordForm)return;const token=safeText(resetPasswordForm.querySelector('#reset-token')?.value || '',256);const password=safePassword(resetPasswordForm.querySelector('#reset-password')?.value);const confirm=safePassword(resetPasswordForm.querySelector('#reset-password-confirm')?.value);if(!token){setAccountStatus('Reset token required.','is-error');return;}if(!validPassword(password)){setAccountStatus('Use a unique strong password: 12–128 characters.','is-error');return;}if(password!==confirm){setAccountStatus('Passwords don’t match.','is-error');return;}const result=await apiJson('/api/auth/reset-password',{method:'POST',body:{token,password}});if(result.ok && result.data?.ok!==false){resetPasswordForm.reset();setAccountStatus('Password reset. Existing sessions were revoked.','is-ready');}else setAccountStatus(result.data?.message || 'Reset failed. Request a new link and try again.','is-error');}
  async function handleVerifyEmail(event,providedToken=''){if(event)event.preventDefault();const token=safeText(verifyEmailForm?.querySelector('#verify-token')?.value || providedToken || '',256);if(!token){setAccountStatus('Verification token required.','is-error');return;}const result=await apiJson('/api/auth/verify-email',{method:'POST',body:{token}});if(result.ok && result.data?.ok!==false){if(verifyEmailForm)verifyEmailForm.reset();setAccountStatus('Email verified. You can sign in now.','is-ready');}else setAccountStatus(result.data?.message || 'Verification failed. Request a new email and try again.','is-error');}

  async function verifyOnServer(credential) {
    // Optional backend: POST credential to same-origin /api/auth/google. Backend verifies Google token + creates protected session + CSRF.
    if (typeof credential !== 'string' || !credential || credential.length > 16384) return { ok:false, message:'Invalid Google ID token.' };
    const controller = new AbortController(); const timer = window.setTimeout(()=>controller.abort(),10000);
    try {
      const csrf=await getCsrfToken(); const response = await fetch('/api/auth/google', { method:'POST', headers:{'Content-Type':'application/json','X-CSRF-Token':csrf}, credentials:'same-origin', mode:'same-origin', cache:'no-store', redirect:'error', referrerPolicy:'no-referrer', body:JSON.stringify({credential}), signal:controller.signal });
      if (!response.ok) return { ok:false, message:`Server verification failed (${response.status}).` };
      const data = await response.json(); return { ok:data && (data.ok === true || data.verified === true || data.authenticated === true || data.success === true), profile:data?.profile || data?.user || data, message:safeText(data?.message || '',800), csrfToken:typeof (data?.csrfToken || data?.csrf_token) === 'string' ? (data.csrfToken || data.csrf_token) : '' };
    } catch { return { ok:false, message:'No verified backend session was created. Connect server-with-google-login.py.' }; }
    finally { window.clearTimeout(timer); }
  }

  async function handleCredentialResponse(response) {
    const credential = response?.credential;
    if (typeof credential !== 'string' || !credential || credential.length > 16384 || credential.split('.').length !== 3) return setStatus('Google did not return a valid ID token.','is-error');
    const displayProfile = decodeJwtPayloadForDisplay(credential);
    renderProfile(displayProfile,{ serverVerified:false,note:'Google token received. Checking optional server verification…' });
    const server = await verifyOnServer(credential);
    if (server.ok) { if(server.csrfToken)setCsrfToken(server.csrfToken); renderProfile(server.profile || displayProfile,{serverVerified:true,note:server.message || 'Server verified Google token and created a protected session.'}); }
    else renderProfile(displayProfile,{serverVerified:false,note:server.message || 'Token shown for display only. Server verification and a protected session were not completed.'});
  }

  function loadGoogleScript() {
    return new Promise((resolve,reject) => {
      if (window.google?.accounts?.id) return resolve(); const existing=document.querySelector('script[src="https://accounts.google.com/gsi/client"]'); if(existing){existing.addEventListener('load',()=>resolve());existing.addEventListener('error',reject);return;} const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.defer=true;script.referrerPolicy='no-referrer';script.onload=()=>resolve();script.onerror=()=>reject(new Error('Could not load Google Identity Services.'));document.head.appendChild(script);
    });
  }

  async function initGoogle() {
    if (!clientId) { if(fallback)fallback.disabled=true; setStatus('Google Client ID not configured. Add it to assets/config.js, then reload. Setup instructions are below.','is-error'); return; }
    try {
      await loadGoogleScript(); if (!window.google?.accounts?.id) throw new Error('Google Identity Services unavailable.');
      let nonce = '';
      try { const response = await fetch('/api/auth/nonce',{credentials:'same-origin',cache:'no-store',mode:'same-origin',redirect:'error',referrerPolicy:'no-referrer'}); if(response.ok){ const value=(await response.json()).nonce; if(typeof value === 'string' && value.length <= 512) nonce=value; } } catch { /* Static mode; optional backend nonce. */ }
      window.google.accounts.id.initialize({ client_id:clientId, callback:handleCredentialResponse, auto_select:false, cancel_on_tap_outside:true, ...(nonce ? {nonce} : {}) });
      const width=Math.max(240,Math.min(400,googleArea?.clientWidth || 320)); window.google.accounts.id.renderButton(googleArea,{ theme:'outline', size:'large', type:'standard', shape:'pill', text:'continue_with', logo_alignment:'left', width }); if(fallback)fallback.hidden=true; googleReady=true; setStatus('Choose your Google account.', 'is-ready');
    } catch(error){ if(fallback)fallback.disabled=false; setStatus(error.message || 'Could not load Google Sign-In.','is-error'); }
  }

  accountLoginMode?.addEventListener('click',()=>setAccountMode('login'));accountRegisterMode?.addEventListener('click',()=>setAccountMode('register'));accountLoginForm?.addEventListener('submit',handleNorthliusLogin);accountRegisterForm?.addEventListener('submit',handleNorthliusRegister);forgotPasswordForm?.addEventListener('submit',handleForgotPassword);resetPasswordForm?.addEventListener('submit',handleResetPassword);verifyEmailForm?.addEventListener('submit',handleVerifyEmail);

  logoutButton?.addEventListener('click',async()=>{ try{window.google?.accounts?.id?.disableAutoSelect();}catch{} let serverLogout=false; try { const csrf=await getCsrfToken(); const response=await fetch('/api/auth/logout',{method:'POST',headers:{'X-CSRF-Token':csrf},credentials:'same-origin',mode:'same-origin',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'}); serverLogout=response.ok; } catch { /* Static mode or backend not connected. */ } if(profileCard)profileCard.hidden=true; if(profilePhoto){profilePhoto.src='';profilePhoto.alt='';profilePhoto.hidden=true;} if(profileName)profileName.textContent='Google user'; if(profileEmail)profileEmail.textContent=''; if(profileNote)profileNote.textContent=''; if(verificationBadge){verificationBadge.textContent='Google token received';verificationBadge.classList.remove('is-server-verified');} setStatus(serverLogout ? 'Signed out; browser and server session cleared.' : googleReady ? 'Signed out in browser. Backend session logout was not confirmed.' : 'Signed out.'); });
  // Exposed only for local rendered testing, not authentication.
  window.NORTHLIUS_LOGIN = { renderProfile,renderAccount,decodeJwtPayloadForDisplay,handleCredentialResponse,clientIdConfigured:Boolean(clientId),setAccountMode,handleNorthliusLogin,handleNorthliusRegister,handleForgotPassword,handleResetPassword,handleVerifyEmail,safeText,safePassword,validEmail,validPassword,truncateTo350:value=>Array.from(String(value ?? '')).slice(0,350).join(''),CHAT_LIMIT:350 };

  async function initAccount(){
    try{const result=await apiJson('/api/auth/me');if(result.ok && result.data?.ok!==false && (result.data?.profile || result.data?.user)){renderAccount(result.data.profile || result.data.user,'Verified Northlius Sherpa session.');}}catch{/* Static + shared unavailable; no claim. */}
    try{
      const query=new URLSearchParams(window.location.search);const verificationToken=safeText(query.get('verify_email') || query.get('verify_token') || query.get('verify') || '',256);const resetToken=safeText(query.get('reset_password') || query.get('reset_token') || query.get('reset') || '',256);let scrub=false;
      if(verificationToken){if(verifyEmailForm){const input=verifyEmailForm.querySelector('#verify-token');if(input)input.value=verificationToken;}if(recoveryDetails)recoveryDetails.open=true;scrub=true;await handleVerifyEmail(null,verificationToken);}
      if(resetToken){if(resetPasswordForm){const input=resetPasswordForm.querySelector('#reset-token');if(input)input.value=resetToken;}if(recoveryDetails)recoveryDetails.open=true;scrub=true;}
      if(query.has('client_id'))scrub=true; // Query `client_id` injection is refused; only trusted client IDs are used.
      if(scrub && window.history?.replaceState)window.history.replaceState({},'',window.location.pathname); // Remove verification/reset tokens and injected `client_id` from the URL.
    }catch{/* Static + verified + check + contact + verify + check + current + check. */}
  }

  initGoogle();initAccount();
})();
