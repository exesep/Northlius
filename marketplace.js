(() => {
  'use strict';

  const MAX_QUERY_LENGTH = 160;
  const MAX_PRICE = 1e9;
  const OFFICIAL_ORIGINS = new Set(['https://www.petzl.com']);

  const $ = (id) => document.getElementById(id);
  const form = $('marketplace-form');
  const queryInput = $('market-query');
  const results = $('marketplace-results');
  const status = $('marketplace-status');
  const navToggle = $('market-nav-toggle');
  const navLinks = $('market-nav-links');

  function setMenuOpen(open) {
    if (!navToggle || !navLinks) return;
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    navLinks.classList.toggle('is-open', open);
  }

  if (navToggle && navLinks) {
    navToggle.addEventListener('click', () => setMenuOpen(navToggle.getAttribute('aria-expanded') !== 'true'));
    navLinks.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenuOpen(false)));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') setMenuOpen(false);
    });
    document.addEventListener('click', (event) => {
      if (navToggle.getAttribute('aria-expanded') === 'true' && !navToggle.contains(event.target) && !navLinks.contains(event.target)) setMenuOpen(false);
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 820) setMenuOpen(false);
    });
  }

  const escapeHtml = (value) => { try { return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[char])); } catch { return ''; } };

  function safeUrl(value) {
    try {
      const url = new URL(String(value ?? '').trim());
      if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
      if (url.username || url.password) return '';
      return url.href;
    } catch { return ''; }
  }

  function safeOfficialUrl(value) {
    try {
      const url = new URL(String(value ?? '').trim());
      if (url.protocol !== 'https:' || url.username || url.password) return '';
      if (!OFFICIAL_ORIGINS.has(url.origin)) return '';
      return url.href;
    } catch { return ''; }
  }

  function cleanQuery(value) {
    try { return String(value ?? '').replace(/\0/g,'').trim().slice(0,MAX_QUERY_LENGTH); } catch { return ''; }
  }

  function searchable(value) {
    return String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
  }

  function validPrice(value) {
    return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= MAX_PRICE;
  }

  function validCurrency(value) {
    return typeof value === 'string' && /^[A-Z]{3}$/.test(value);
  }

  function formatPrice(amount, currency) {
    if (!validPrice(amount) || !validCurrency(currency)) return '';
    try {
      return new Intl.NumberFormat('en-US',{ style:'currency', currency, currencyDisplay:'code' }).format(amount).replace(/\u00a0/g,' ');
    } catch { return `${currency} ${amount.toFixed(2)}`; }
  }

  function normalizeProduct(product) {
    if (!product || typeof product !== 'object') return null;
    const name = cleanQuery(product.name); // Same bounding rules; rendering itself uses textContent.
    const price = product.price;
    const currency = typeof product.currency === 'string' ? product.currency.toUpperCase() : '';
    const officialUrl = safeOfficialUrl(product.officialUrl || product.url);
    if (!name || !validPrice(price) || !validCurrency(currency) || !officialUrl) return null;
    const keywords = Array.isArray(product.keywords) ? product.keywords.filter((item) => typeof item === 'string').slice(0,50) : [];
    const provider = cleanQuery(product.provider || '');
    return { name, price, currency, officialUrl, provider, keywords };
  }

  const marketplaceData = window.NORTHLIUS_MARKETPLACE || {};
  const verifiedProducts = Array.isArray(marketplaceData.verifiedProducts)
    ? marketplaceData.verifiedProducts
    : (Array.isArray(window.NORTHLIUS_MARKETPLACE_PROVIDERS) ? window.NORTHLIUS_MARKETPLACE_PROVIDERS : []);
  const products = verifiedProducts.map(normalizeProduct).filter(Boolean);

  function productMatches(product, query) {
    if (!query) return false;
    const needle = searchable(query);
    const haystack = searchable([product.name,product.provider,...product.keywords].join(' '));
    return haystack.includes(needle);
  }

  function emptyState(message) {
    const element = document.createElement('p');
    element.className = 'empty-state';
    element.textContent = message;
    return element;
  }

  function resultCard(product) {
    const article = document.createElement('article');
    article.className = 'marketplace-result';

    const name = document.createElement('h3');
    name.className = 'marketplace-result-name';
    name.textContent = product.name;

    const price = document.createElement('p');
    price.className = 'marketplace-result-price';
    price.textContent = formatPrice(product.price,product.currency);

    const official = document.createElement('a');
    official.className = 'marketplace-official-link';
    official.href = product.officialUrl;
    official.target = '_blank';
    official.rel = 'noopener noreferrer';
    official.referrerPolicy = 'no-referrer';
    official.textContent = 'Official website';

    article.append(name,price,official);
    return article;
  }

  function render(queryValue) {
    if (!results || !queryInput) return;
    const query = cleanQuery(queryValue === undefined ? queryInput.value : queryValue);
    results.replaceChildren();

    if (!query) {
      results.append(emptyState('Type an item and search.'));
      if (status) status.textContent = '';
      return;
    }

    const matches = products.filter((product) => productMatches(product,query));
    if (!matches.length) {
      results.append(emptyState('No verified official item + current price match.'));
    } else {
      const fragment = document.createDocumentFragment();
      matches.forEach((product) => fragment.append(resultCard(product)));
      results.append(fragment);
    }
    if (status) status.textContent = `${matches.length} verified official result${matches.length === 1 ? '' : 's'}.`;
  }

  function addListing(event) {
    if (event) event.preventDefault();
    render();
  }

  if (form) form.addEventListener('submit',addListing);
  if (queryInput) queryInput.addEventListener('input',() => render());

  render('');

  // Internal test hooks only; no authentication or marketplace server claim.
  window.NORTHLIUS_MARKETPLACE_APP = { escapeHtml,safeUrl,safeOfficialUrl,formatPrice,render };
})();
