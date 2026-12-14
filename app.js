(() => {
  'use strict';

  const SOURCE_PRICE_AMOUNT = 2109;
  const SOURCE_CURRENCY = 'CHF';
  const FX_ENDPOINT = 'https://open.er-api.com/v6/latest/CHF';
  const FX_SOURCE = 'https://open.er-api.com';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const snapshot = window.NORTHLIUS_FX_SNAPSHOT || { rates: { CHF: 1 }, date: '', source: FX_SOURCE };
  const countries = Array.isArray(window.NORTHLIUS_COUNTRIES) ? window.NORTHLIUS_COUNTRIES : [];
  let rates = { ...(snapshot.rates || {}), CHF: 1 };
  let fxDate = snapshot.date || '';
  let fxLive = false;

  const $ = (id) => document.getElementById(id);
  const countrySelect = $('country-select');
  const heroCountry = $('hero-country');
  const countryFilter = $('country-filter');
  const resultAmount = $('result-amount');
  const resultCurrency = $('result-currency');
  const resultNote = $('result-note');
  const tableBody = $('price-table-body');
  const tableCount = $('table-count');

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);

  function validCurrency(code) {
    return typeof code === 'string' && /^[A-Z]{3}$/.test(code);
  }

  function formatCurrency(amount, currency) {
    if (!Number.isFinite(amount)) return '—';
    if (!validCurrency(currency)) return `${amount.toFixed(2)} ${currency || ''}`.trim();
    try {
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency,
        currencyDisplay: 'code',
        maximumFractionDigits: amount !== 0 && Math.abs(amount) < 1 ? 4 : undefined
      }).format(amount);
    } catch {
      return `${currency} ${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(amount)}`;
    }
  }

  function formatRate(value) {
    if (!Number.isFinite(value)) return '—';
    const maximumFractionDigits = value < 0.001 ? 8 : value < 1 ? 6 : value < 100 ? 4 : 2;
    return new Intl.NumberFormat('en-US', { maximumFractionDigits }).format(value);
  }

  function formatFxDate(value) {
    if (!value) return 'No exchange-rate timestamp; current rates have not loaded.';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return `Exchange-rate snapshot: ${value}`;
    return `Exchange rate ${fxLive ? 'updated' : 'snapshot'}: ${date.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}`;
  }

  function findCountry(code) {
    return countries.find((country) => country.code === code) || countries.find((country) => country.code === 'ID') || countries[0];
  }

  function conversionFor(country) {
    const currency = country?.currency;
    const rate = currency ? Number(rates[currency]) : NaN;
    if (!currency || !Number.isFinite(rate) || rate <= 0) return null;
    return { amount: SOURCE_PRICE_AMOUNT * rate, rate, currency };
  }

  function selectedCountry() {
    return findCountry(countrySelect?.value || heroCountry?.value || 'ID');
  }

  function renderResult() {
    const country = selectedCountry();
    const conversion = conversionFor(country);
    const currency = country?.currency;

    if (resultAmount) {
      resultAmount.textContent = conversion
        ? formatCurrency(conversion.amount, conversion.currency)
        : formatCurrency(SOURCE_PRICE_AMOUNT, SOURCE_CURRENCY);
    }
    if (resultCurrency) {
      resultCurrency.textContent = conversion
        ? `${conversion.currency} · ${country.currencyName || 'local currency'}`
        : `${SOURCE_CURRENCY} · source currency${currency ? `; ${currency} conversion unavailable` : '; local conversion unavailable'}`;
    }
    if (resultNote) {
      resultNote.textContent = conversion
        ? `Estimated exchange rate 1 ${SOURCE_CURRENCY} = ${formatRate(conversion.rate)} ${conversion.currency}; provider price remains ${formatCurrency(SOURCE_PRICE_AMOUNT, SOURCE_CURRENCY)}.`
        : `No automatic local conversion. Source remains ${formatCurrency(SOURCE_PRICE_AMOUNT, SOURCE_CURRENCY)}; check a payment provider or current exchange rate.`;
    }
    renderHero(country, conversion);
    renderFlightLink(country);
  }

  function renderHero(country = selectedCountry(), conversion = conversionFor(country)) {
    const converted = $('hero-converted');
    const currency = $('hero-currency');
    if (converted) converted.textContent = conversion ? formatCurrency(conversion.amount, conversion.currency) : formatCurrency(SOURCE_PRICE_AMOUNT, SOURCE_CURRENCY);
    if (currency) currency.textContent = conversion?.currency || SOURCE_CURRENCY;
  }

  function renderFlightLink(country = selectedCountry()) {
    const link = $('flight-link');
    if (!link || !country) return;
    const query = `Flights from ${country.name} to Switzerland`;
    link.href = `https://www.google.com/travel/flights?q=${encodeURIComponent(query)}`;
    link.setAttribute('aria-label', `Find flights from ${country.name} to Switzerland in Google Flights`);
  }

  function renderTable() {
    if (!tableBody) return;
    const query = (countryFilter?.value || '').trim().toLocaleLowerCase('en-US');
    const supported = countries.filter((country) => country.supported && conversionFor(country));
    const filtered = supported.filter((country) => {
      if (!query) return true;
      return [country.name, country.code, country.currency, country.currencyName]
        .filter(Boolean).join(' ').toLocaleLowerCase('en-US').includes(query);
    });

    tableBody.innerHTML = filtered.length ? filtered.map((country) => {
      const conversion = conversionFor(country);
      const rate = conversion?.rate ?? NaN;
      return `<tr>
        <td><span class="flag" aria-hidden="true">${escapeHtml(country.flag)}</span>${escapeHtml(country.name)}</td>
        <td><strong>${escapeHtml(country.currency)}</strong><br><span class="unavailable">${escapeHtml(country.currencyName)}</span></td>
        <td>${formatCurrency(conversion.amount, conversion.currency)}</td>
        <td>${formatRate(rate)} ${escapeHtml(conversion.currency)}</td>
      </tr>`;
    }).join('') : '<tr><td colspan="4">No matching country or currency.</td></tr>';

    if (tableCount) tableCount.textContent = `Showing ${filtered.length} of ${supported.length} countries with conversion · ${countries.length} total selectable · source CHF`;
  }

  function populateCountrySelects() {
    const options = countries.map((country) => {
      const currency = country.currency ? ` — ${country.currency}` : ' — no local conversion';
      const flag = country.flag ? `${country.flag} ` : '';
      return `<option value="${escapeHtml(country.code)}">${escapeHtml(flag + country.name + currency)}</option>`;
    }).join('');

    [countrySelect, heroCountry].forEach((select) => {
      if (!select) return;
      const current = select.value || 'ID';
      select.innerHTML = options;
      select.value = countries.some((country) => country.code === current) ? current : 'ID';
      if (!select.value) select.value = 'ID';
    });
  }

  function renderFxStatus() {
    const status = $('fx-status');
    const source = $('fx-date');
    const message = formatFxDate(fxDate);
    if (status) status.textContent = `${message}${fxLive ? '' : ' Local snapshot used if current rates are unavailable.'}`;
    if (source) source.textContent = message;
  }

  function renderAll() {
    renderResult();
    renderTable();
    renderFxStatus();
  }

  function syncCountry(code) {
    if (countrySelect) countrySelect.value = code;
    if (heroCountry) heroCountry.value = code;
    renderResult();
  }

  async function refreshFx() {
    try {
      const response = await fetch(FX_ENDPOINT, { cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (data?.result !== 'success' || data.base_code !== SOURCE_CURRENCY || !data.rates || typeof data.rates !== 'object') throw new Error('Unrecognized exchange-rate response');
      const incoming = Object.fromEntries(Object.entries(data.rates).filter(([, value]) => Number.isFinite(Number(value)) && Number(value) > 0).map(([key, value]) => [key, Number(value)]));
      if (!Object.keys(incoming).length) throw new Error('Empty exchange-rate response');
      rates = { ...rates, ...incoming, CHF: 1 };
      countries.forEach((country) => { country.supported = Boolean(country.currency && (rates[country.currency] || country.currency === SOURCE_CURRENCY)); });
      fxDate = data.time_last_update_utc || new Date().toISOString();
      fxLive = true;
      renderAll();
    } catch {
      fxLive = false;
      renderFxStatus();
      const status = $('fx-status');
      if (status) status.textContent += ' Current update failed; showing local snapshot.';
    }
  }

  // Horizontal carousels: native scrolling + drag + arrows + draggable range slider + keyboard scrolling.
  function initCarousels() {
    document.querySelectorAll('[data-carousel]').forEach((root) => {
      const track = root.querySelector('.carousel-track');
      if (!track) return;
      const prev = root.querySelector('[data-carousel-prev]');
      const next = root.querySelector('[data-carousel-next]');
      const range = root.querySelector('.carousel-range');
      let pointerDown = false;
      let dragging = false;
      let suppressClick = false;
      let startX = 0;
      let startScroll = 0;
      const maxScroll = () => Math.max(0, track.scrollWidth - track.clientWidth);
      const scrollAmount = () => Math.max(280, track.clientWidth * 0.78);
      const scrollBehavior = () => reduceMotion ? 'auto' : 'smooth';

      const update = () => {
        const max = maxScroll();
        const ratio = max > 0 ? Math.min(1, Math.max(0, track.scrollLeft / max)) : 0;
        if (range && document.activeElement !== range) range.value = String(Math.round(ratio * 100));
        if (prev) prev.disabled = track.scrollLeft <= 2;
        if (next) next.disabled = track.scrollLeft >= max - 2;
      };

      prev?.addEventListener('click', () => track.scrollBy({ left: -scrollAmount(), behavior: scrollBehavior() }));
      next?.addEventListener('click', () => track.scrollBy({ left: scrollAmount(), behavior: scrollBehavior() }));
      range?.addEventListener('input', () => { track.scrollLeft = (Number(range.value) / 100) * maxScroll(); });
      track.addEventListener('scroll', update, { passive: true });
      window.addEventListener('resize', update, { passive: true });

      track.querySelectorAll('img').forEach((image) => { image.draggable = false; });
      track.addEventListener('dragstart', (event) => event.preventDefault());
      track.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        if (event.target.closest('button, a, input, select, textarea, .zoomable')) return;
        pointerDown = true; dragging = false; startX = event.clientX; startScroll = track.scrollLeft;
        try { track.setPointerCapture(event.pointerId); } catch { /* Pointer capture is optional. */ }
      });
      track.addEventListener('pointermove', (event) => {
        if (!pointerDown) return;
        const delta = event.clientX - startX;
        if (Math.abs(delta) > 4) { dragging = true; track.classList.add('is-dragging'); }
        if (dragging) { event.preventDefault(); track.scrollLeft = startScroll - delta; }
      });
      function endPointer() {
        if (!pointerDown) return;
        pointerDown = false;
        if (dragging) { suppressClick = true; dragging = false; track.classList.remove('is-dragging'); }
        update();
      }
      track.addEventListener('pointerup', endPointer);
      track.addEventListener('pointercancel', endPointer);
      track.addEventListener('click', (event) => {
        if (!suppressClick) return;
        event.preventDefault(); event.stopPropagation(); suppressClick = false;
      }, true);
      update();
    });
  }

  // Selected-mountain details + image lightbox.
  function renderMountainDetail(card) {
    const target = $('mountain-detail');
    if (!card || !target) return;
    const name = card.querySelector('h3')?.textContent?.trim() || 'Mountain';
    const location = card.querySelector('.mountain-location')?.textContent?.trim() || '';
    const range = card.querySelector('.mountain-card-meta span')?.textContent?.trim() || '';
    const elevation = card.querySelector('.mountain-card-meta strong')?.textContent?.trim() || '';
    const summary = card.querySelector('.mountain-summary')?.textContent?.trim() || '';
    const facts = card.querySelector('.mini-facts')?.innerHTML || '';
    const credit = card.querySelector('.card-credit')?.textContent?.trim() || '';
    const source = card.querySelector('.mountain-select')?.dataset.source || '';
    const sourceExternal = /^https?:\/\//.test(source);
    const image = card.querySelector('.mountain-card-image img');
    const imageSrc = image?.currentSrc || image?.getAttribute('src') || '';
    const imageAlt = image?.getAttribute('alt') || name;

    document.querySelectorAll('.mountain-card').forEach((item) => {
      item.classList.toggle('is-selected', item === card);
      item.querySelector('.mountain-select')?.setAttribute('aria-pressed', String(item === card));
    });

    target.innerHTML = `
      <div class="mountain-detail-media"><img class="mountain-detail-image zoomable" src="${escapeHtml(imageSrc)}" alt="${escapeHtml(imageAlt)}" width="1200" height="800"></div>
      <div class="mountain-detail-copy">
        <p class="eyebrow">Selected mountain</p>
        <h3>${escapeHtml(name)}</h3>
        <p class="mountain-location">${escapeHtml(location)}</p>
        <div class="mountain-card-meta"><span>${escapeHtml(range)}</span><strong>${escapeHtml(elevation)}</strong></div>
        <p class="mountain-detail-summary">${escapeHtml(summary)}</p>
        <div class="mini-facts">${facts}</div>
        <p class="mountain-detail-note">${escapeHtml(credit)}</p>
        <div class="mountain-detail-actions">
          ${source ? `<a class="card-link" href="${escapeHtml(source)}"${sourceExternal ? ' target="_blank" rel="noopener noreferrer"' : ''}>Source + routes ${sourceExternal ? '↗' : '→'}</a>` : ''}
          <button class="mountain-select" type="button" data-mountain-target="${escapeHtml(card.dataset.mountain || '')}">Review checklist</button>
        </div>
      </div>`;
    target.classList.add('is-visible');
    enhanceZoomableImage(target.querySelector('img'));
  }

  function initMountainDetails() {
    const cards = Array.from(document.querySelectorAll('.mountain-card'));
    cards.forEach((card) => {
      card.querySelector('.mountain-select')?.addEventListener('click', (event) => {
        event.stopPropagation(); renderMountainDetail(card);
      });
      card.addEventListener('click', (event) => {
        if (event.target.closest('img') || event.target.closest('.mountain-select') || event.target.closest('a')) return;
        renderMountainDetail(card);
      });
    });
    // Event delegation keeps the newly rendered "Review checklist" action working.
    $('mountain-detail')?.addEventListener('click', (event) => {
      if (!event.target.closest('[data-mountain-target]')) return;
      event.preventDefault(); document.getElementById('equipment')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    });
    if (cards.length) renderMountainDetail(cards[0]);
  }

  function imageCaption(img) {
    const figure = img.closest('figure');
    const title = figure?.querySelector('figcaption strong')?.textContent?.trim() || img.alt;
    const card = img.closest('.mountain-card');
    const mountainName = card?.querySelector('h3')?.textContent?.trim() || '';
    const photoCredit = card?.querySelector('.card-credit')?.textContent?.trim() || figure?.querySelector('small')?.textContent?.trim() || figure?.querySelector('figcaption span')?.textContent?.trim() || '';
    return [title, mountainName, photoCredit].filter(Boolean).join(' · ');
  }

  function openImageLightbox(img) {
    const dialog = $('image-lightbox');
    const viewerImage = $('lightbox-image');
    if (!dialog || !viewerImage || !img) return;
    viewerImage.src = img.currentSrc || img.src;
    viewerImage.alt = img.alt || 'Enlarged mountain or equipment photo';
    const caption = $('lightbox-caption');
    if (caption) caption.textContent = imageCaption(img);
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
  }

  function enhanceZoomableImage(img) {
    if (!img || img.dataset.zoomable === 'true' || !img.getAttribute('alt')) return;
    img.dataset.zoomable = 'true'; img.classList.add('zoomable'); img.tabIndex = 0; img.setAttribute('role', 'button'); img.setAttribute('aria-label', `View larger image: ${img.alt}`); img.title = 'Click to enlarge';
    img.addEventListener('click', (event) => { event.preventDefault(); event.stopPropagation(); openImageLightbox(img); });
    img.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openImageLightbox(img); } });
  }

  function initImageLightbox() {
    document.querySelectorAll('img').forEach(enhanceZoomableImage);
    const dialog = $('image-lightbox');
    $('lightbox-close')?.addEventListener('click', () => dialog?.close());
    dialog?.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
  }

  // Readiness questions: previous mountains, repeat counts, equipment, target + completion notification.
  const BASE_ALPINE_REQUIRED = ['mountaineering-boots','crampons','ice-axe','helmet','harness','rope','carabiners','belay-device','fixed-rope-short-roping','glacier-travel','crevasse-rescue','navigation','first-aid','headlamp','sun-protection','insulated-layers','shelter-sleeping'];
  const TARGET_REQUIREMENTS = {
    matterhorn: BASE_ALPINE_REQUIRED,
    k2: [...BASE_ALPINE_REQUIRED,'avalanche-rescue'],
    everest: [...BASE_ALPINE_REQUIRED,'avalanche-rescue'],
    kilimanjaro: ['mountaineering-boots','insulated-layers','sun-protection','headlamp','navigation','first-aid'],
    'mont-blanc': BASE_ALPINE_REQUIRED,
    eiger: BASE_ALPINE_REQUIRED,
    jungfrau: BASE_ALPINE_REQUIRED,
    monch: BASE_ALPINE_REQUIRED,
    denali: BASE_ALPINE_REQUIRED,
    aconcagua: BASE_ALPINE_REQUIRED,
    rainier: BASE_ALPINE_REQUIRED,
  };

  function initReadinessForm() {
    const form = $('readiness-form'); if (!form) return;
    const status = $('form-status');
    const notification = $('readiness-notification');
    const noMountains = form.querySelector('#visited-none');
    const visitedUnknown = form.querySelector('#visited-unknown');
    const visitedBoxes = Array.from(form.querySelectorAll('input[name="visited"]')).filter((input) => input.value !== 'none' && input.value !== 'unknown');
    const actualVisited = () => visitedBoxes.filter((input) => input.checked);
    const equipmentBoxes = Array.from(form.querySelectorAll('input[name="equipment"]'));
    const noEquipment = form.querySelector('input[name="equipment"][value="none"]');
    const actualEquipment = () => equipmentBoxes.filter((input) => input.checked && input.value !== 'none');

    function syncVisited() {
      const none = Boolean(noMountains?.checked); const unknown=Boolean(visitedUnknown?.checked); const blocked=none || unknown;
      visitedBoxes.forEach((input) => {
        input.disabled = blocked; if (blocked) input.checked = false;
        const times = form.querySelector(`#times-${input.value}`);
        if (times) {
          times.disabled = blocked || !input.checked;
          if (input.checked && (!Number.isFinite(Number(times.value)) || Number(times.value) < 1)) times.value = '1';
        }
      });
      const otherMountains=form.querySelector('#other-mountains');if(otherMountains)otherMountains.disabled=blocked;
    }
    function syncEquipment() {
      const none = noEquipment?.checked;
      equipmentBoxes.forEach((input) => { if (input !== noEquipment) input.disabled = Boolean(none); });
      if (none) equipmentBoxes.forEach((input) => { if (input !== noEquipment) input.checked = false; });
    }
    function clearResult() { if (notification) notification.hidden = true; if (status) { status.textContent=''; status.classList.remove('is-error'); } }
    function targetLabel() { const select=form.querySelector('#target-mountain'); return select?.selectedOptions?.[0]?.textContent?.trim() || select?.value || 'your intended mountain'; }
    function renderNotice(heading, detail, reasons, state) {
      if (notification) {
        notification.hidden=false; notification.classList.add('is-visible'); notification.classList.remove('is-not-ready','is-not-yet-able','is-ready'); notification.classList.add(state); notification.dataset.state=state;
        const paragraph=notification.querySelector('p'); let strong=notification.querySelector('#readiness-result-heading') || paragraph?.querySelector('strong'); let small=notification.querySelector('#readiness-result-detail') || paragraph?.querySelector('small'); let reasonList=notification.querySelector('#readiness-reasons');
        if (!strong) { strong=document.createElement('strong');paragraph?.append(strong); } strong.id='readiness-result-heading';
        if (!small) { small=document.createElement('small');paragraph?.append(small); } small.id='readiness-result-detail';
        if (!reasonList) { reasonList=document.createElement('ul');reasonList.className='readiness-reasons';paragraph?.append(reasonList); } reasonList.id='readiness-reasons';
        strong.textContent=heading;small.textContent=detail;reasonList.replaceChildren();(reasons || []).slice(0,12).forEach((reason)=>{const item=document.createElement('li');item.textContent=String(reason);reasonList.append(item);});reasonList.hidden=!(reasons || []).length;
      }
    }
    function showNotReady(reasons, message='You are not ready to climb your intended mountain.') {
      const list=Array.isArray(reasons)?reasons:[reasons]; const target=targetLabel(); renderNotice(message, `You are not yet able to climb ${target}.`,list,'is-not-ready'); if(status){status.textContent=`${message} You are not yet able to climb ${target}.`;status.classList.add('is-error');status.classList.remove('is-ready');}
      // Class aliases for rendered + accessibility checks.
      notification?.classList.add('is-not-yet-able');if(notification)notification.dataset.aliasState='is-not-yet-able';
    }
    function fail(message) { showNotReady([message]); }
    function showReady() { const target=targetLabel();renderNotice('You are ready to climb your intended mountain.',`Target: ${target}. All readiness questions answered and required equipment checked. Verify the current route, safety, conditions, guide, equipment, acclimatization, rescue, permits, insurance, medical, fitness, experience, emergency plan, and checklist before you go.`,[],'is-ready');if(status){status.textContent='All readiness questions answered.';status.classList.remove('is-error');status.classList.add('is-ready');} }

    noMountains?.addEventListener('change', () => { if (noMountains.checked) { visitedBoxes.forEach((input)=>{input.checked=false;});if(visitedUnknown)visitedUnknown.checked=false;} syncVisited(); clearResult(); });
    visitedUnknown?.addEventListener('change', () => { if (visitedUnknown.checked) { visitedBoxes.forEach((input)=>{input.checked=false;});if(noMountains)noMountains.checked=false;} syncVisited(); clearResult(); });
    visitedBoxes.forEach((input) => input.addEventListener('change', () => { if (input.checked && noMountains) noMountains.checked=false; if (input.checked && visitedUnknown) visitedUnknown.checked=false; syncVisited(); clearResult(); }));
    form.querySelectorAll('input[name="equipment"]').forEach((input) => input.addEventListener('change', () => {
      if (input.value === 'none') { if (input.checked) equipmentBoxes.forEach((item)=>{if(item!==input)item.checked=false;}); }
      else if (input.checked && noEquipment) noEquipment.checked=false;
      syncEquipment(); clearResult();
    }));
    form.querySelectorAll('input,select,textarea').forEach((input) => { input.addEventListener('input',clearResult); input.addEventListener('change',clearResult); });

    form.addEventListener('submit', (event) => {
      event.preventDefault(); syncVisited(); syncEquipment();
      const mountainsBlocked=Boolean(noMountains?.checked) || Boolean(visitedUnknown?.checked);
      const otherMountains = mountainsBlocked ? '' : (form.querySelector('#other-mountains')?.value?.trim() || '');
      const otherEquipment = form.querySelector('#other-equipment')?.value?.trim() || '';
      const selectedMountains = actualVisited();
      const selectedEquipment = actualEquipment();
      const selectedValues=selectedEquipment.map((input)=>input.value);
      const noneMountainsChecked = Boolean(noMountains?.checked); const visitedUnknownChecked=Boolean(visitedUnknown?.checked); const noEquipmentChecked = Boolean(noEquipment?.checked);
      const target=form.querySelector('#target-mountain')?.value || '';
      const mountainsAnswered=Boolean(selectedMountains.length || noneMountainsChecked || otherMountains || visitedUnknownChecked);
      const mountainsKnown=Boolean(selectedMountains.length); // Other, none, or can’t recall can’t prove previous experience.
      const equipmentAnswered=Boolean(selectedEquipment.length || noEquipmentChecked || otherEquipment);
      const required=TARGET_REQUIREMENTS[target] || null;
      const missingEquipment=required ? required.filter((value)=>!selectedValues.includes(value)) : [];
      const equipmentComplete=Boolean(required?.length && missingEquipment.length===0); // “No equipment,” “other,” and situational gear can’t count as complete.
      const equipmentLabel=(value)=>{const input=equipmentBoxes.find((item)=>item.value===value);return input?.closest('label')?.textContent?.replace(/\s+/g,' ').trim() || value;};
      const reasons=[];

      if (!mountainsAnswered) reasons.push('Answer which mountains you have visited, choose “No mountains yet,” list another mountain, or choose “I don’t know / can’t recall.”');
      if (visitedUnknownChecked) reasons.push('You can’t recall your previous mountains, so that experience can’t be verified for this check.');
      if (noneMountainsChecked) reasons.push('No mountains yet; there is no verified previous mountain experience for this target.');
      if (!mountainsKnown && !noneMountainsChecked && !visitedUnknownChecked) reasons.push('Previous mountain experience isn’t verified; review your route history with your guide and provider.');
      if (otherMountains) reasons.push('Mountains entered under “Other” can’t be verified; select specific visited mountains or choose “I don’t know / can’t recall.”');
      if (!noneMountainsChecked && selectedMountains.some((input) => { const value=Number(form.querySelector(`#times-${input.value}`)?.value); return !Number.isFinite(value) || value < 1 || value > 99; })) reasons.push('For each mountain selected, enter how many times from 1 to 99; choose “No mountains yet” if this is your first.');
      if (!equipmentAnswered) reasons.push('Select the equipment you have and can bring, choose “No equipment / not applicable,” or list other equipment.');
      if (noEquipmentChecked) reasons.push('No equipment / not applicable can’t prove complete required equipment for this target.');
      if (!target) reasons.push('Choose which mountain you are aiming for.');
      if (target && !required) reasons.push(`Target ${targetLabel()} has no complete verified equipment list, so this check can’t confirm it.`);
      if (required && !equipmentComplete) {
        if (missingEquipment.length) reasons.push(`Missing required equipment: ${missingEquipment.map(equipmentLabel).join(', ')}.`);
        reasons.push('Bringing the items isn’t enough: check condition, fit, practice, provider or rental, route, guide, safety, acclimatization, rescue, permits, insurance, emergency plan, medical, fitness, experience, weather, and current sources.');
      }
      if (otherEquipment) reasons.push('Other equipment listed can’t be verified; check its condition, fit, and suitability against the exact target checklist.');

      if (reasons.length || !mountainsKnown || !equipmentComplete || !target || !mountainsAnswered || !equipmentAnswered || noEquipmentChecked || noneMountainsChecked || visitedUnknownChecked || otherMountains || otherEquipment || !mountainsKnown) { showNotReady(reasons.length ? reasons : ['Complete every readiness question and required equipment check.']); }
      else { showReady(); }
      notification?.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
    });
    syncVisited(); syncEquipment();
  }

  // Smooth scroll reveal, progress, active navigation, print checklist, and mobile navigation.
  function initScroll() {
    const revealElements = Array.from(document.querySelectorAll('.reveal'));
    revealElements.forEach((element) => {
      const delay = Number(element.dataset.delay || 0);
      element.style.setProperty('--reveal-delay', `${delay}ms`);
    });

    if (reduceMotion || !('IntersectionObserver' in window)) {
      revealElements.forEach((element) => element.classList.add('is-visible'));
    } else {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      }, { threshold: 0.12, rootMargin: '0px 0px -7% 0px' });
      revealElements.forEach((element) => observer.observe(element));
    }

    const progress = $('scroll-progress');
    const header = $('site-header');
    let ticking = false;
    function updateScroll() {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      const amount = max > 0 ? Math.min(1, Math.max(0, doc.scrollTop / max)) : 0;
      if (progress) progress.style.transform = `scaleX(${amount})`;
      if (header) header.classList.toggle('is-scrolled', doc.scrollTop > 12);
      ticking = false;
    }
    window.addEventListener('scroll', () => {
      if (!ticking) { window.requestAnimationFrame(updateScroll); ticking = true; }
    }, { passive: true });
    window.addEventListener('resize', updateScroll, { passive: true });
    updateScroll();

    const sections = Array.from(document.querySelectorAll('main section[id]'));
    const navLinks = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));
    if ('IntersectionObserver' in window) {
      const sectionObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const id = entry.target.id;
          navLinks.forEach((link) => link.classList.toggle('is-active', link.getAttribute('href') === `#${id}`));
        });
      }, { rootMargin: '-30% 0px -60% 0px', threshold: 0 });
      sections.forEach((section) => sectionObserver.observe(section));
    }

    const toggle = $('nav-toggle');
    const nav = $('nav-links');
    if (toggle && nav) {
      toggle.addEventListener('click', () => {
        const open = toggle.getAttribute('aria-expanded') === 'true';
        toggle.setAttribute('aria-expanded', String(!open));
        toggle.setAttribute('aria-label', open ? 'Open navigation' : 'Close navigation');
        nav.classList.toggle('is-open', !open);
      });
      nav.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', 'Open navigation');
        nav.classList.remove('is-open');
      }));
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
          toggle.setAttribute('aria-expanded', 'false');
          nav.classList.remove('is-open');
          toggle.focus();
        }
      });
    }

    $('print-checklist')?.addEventListener('click', () => window.print());
  }

  function init() {
    populateCountrySelects();
    syncCountry('ID');
    renderFxStatus();

    countrySelect?.addEventListener('change', () => syncCountry(countrySelect.value));
    heroCountry?.addEventListener('change', () => syncCountry(heroCountry.value));
    countryFilter?.addEventListener('input', renderTable);

    const year = $('year');
    if (year) year.textContent = String(new Date().getFullYear());
    initScroll();
    initCarousels();
    initImageLightbox();
    initReadinessForm();
    refreshFx();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
