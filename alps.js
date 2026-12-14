(() => {
  'use strict';

  const MAX_QUERY_LENGTH=160;
  const $=(id)=>document.getElementById(id);
  const form=$('alps-form');
  const queryInput=$('alps-query');
  const list=$('alps-list');
  const count=$('alps-count');
  const navToggle=$('alps-nav-toggle');
  const navLinks=$('alps-nav-links');

  const escapeHtml=(value)=>String(value ?? '').replace(/[&<>"']/g,(char)=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char])); // retained test helper; rendering uses DOM.

  function safeText(value,max=500){ try{return String(value ?? '').replace(/\0/g,'').trim().slice(0,max);}catch{return '';} }
  function safeUrl(value){ try{const url=new URL(String(value ?? '').trim());if(url.username||url.password)return '';return url.protocol==='https:'||url.protocol==='http:'?url.href:'';}catch{return '';} }
  function safeInternalUrl(value){ const text=String(value ?? '').trim();if(!text || /^[a-z]+:/i.test(text) || text.startsWith('//') || text.includes('..'))return '';return text.startsWith('mountains/') || text==='index.html#equipment' ? text : ''; }
  function searchable(value){ try{return String(value ?? '').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();}catch{return String(value ?? '').toLowerCase();} }
  function cleanQuery(value){ return safeText(value,MAX_QUERY_LENGTH); }

  const baseMountains=Array.isArray(window.NORTHLIUS_ALPS_MOUNTAINS) ? window.NORTHLIUS_ALPS_MOUNTAINS : [];
  const fourThousand=Array.isArray(window.NORTHLIUS_ALPS_FOUR_THOUSANDERS) ? window.NORTHLIUS_ALPS_FOUR_THOUSANDERS : [];

  function normalizeBase(item){
    if(!item || typeof item!=='object')return null;
    const name=safeText(item.name,180); const elevation=Number(item.elevationM); if(!name || !Number.isFinite(elevation))return null;
    return { ...item,name,elevationM:elevation,kind:item.kind || 'Alpine source listing',sourceUrl:safeUrl(item.sourceUrl),infoUrl:safeUrl(item.infoUrl),mapUrl:safeUrl(item.mapUrl),detailHref:safeInternalUrl(item.detailHref) };
  }
  function normalizeFour(item){
    if(!item || typeof item!=='object')return null;
    const name=safeText(item.name,180); const elevation=Number(item.elevationM); if(!name || !Number.isFinite(elevation))return null;
    return { ...item,name,elevationM:elevation,kind:'UIAA Alpine 4,000-metre list',sourceUrl:safeUrl(item.sourceUrl),infoUrl:safeUrl(item.infoUrl) };
  }
  function recordKey(item){ return `${searchable(item.name).replace(/[^a-z0-9]+/g,'')}|${Math.round(item.elevationM)}`; }
  function allRecords(){
    const seen=new Set(); const output=[];
    [...baseMountains.map(normalizeBase).filter(Boolean),...fourThousand.map(normalizeFour).filter(Boolean)].forEach((item)=>{ const key=recordKey(item);if(!seen.has(key)){seen.add(key);output.push(item);} });
    return output.sort((a,b)=>b.elevationM-a.elevationM || a.name.localeCompare(b.name));
  }
  const records=allRecords();

  function matches(item,query){
    if(!query)return true;
    const needle=searchable(query); if(!needle)return true;
    const aliases=Array.isArray(item.aliases)?item.aliases:[];
    const haystack=searchable([item.name,...aliases,item.range,item.region,item.country,item.sourceList,item.kind,item.location].join(' '));
    return haystack.includes(needle);
  }
  function el(tag,className,text){ const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node; }
  function externalLink(className,text,url){ const link=el('a',className,text);link.href=url;link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';return link; }
  function internalLink(className,text,url){ const link=el('a',className,text);link.href=url;return link; }

  function renderCard(item){
    const card=el('li','alpine-peak');
    const title=el('h3','alpine-name',item.name);
    const elevation=Number.isFinite(item.elevationM) ? `${new Intl.NumberFormat('en-US').format(item.elevationM)} m` : 'Elevation not supplied';
    const metaParts=[elevation,safeText(item.range,180),safeText(item.region,180),safeText(item.country,180)].filter(Boolean);
    const meta=el('p','alpine-meta',metaParts.join(' · '));
    const sourceParts=[safeText(item.sourceList,180),item.sourceRank ? `Source rank ${safeText(item.sourceRank,30)}` : '',Number.isFinite(Number(item.prominenceM)) ? `Prominence ${new Intl.NumberFormat('en-US').format(Number(item.prominenceM))} m` : ''].filter(Boolean);
    const source=el('p','alpine-source-meta',sourceParts.join(' · '));
    card.append(title,meta,source);
    const actions=el('div','alpine-actions');
    if(item.detailHref)actions.append(internalLink('alpine-link','View details',item.detailHref));
    if(item.infoUrl)actions.append(externalLink('alpine-link','Mountain information',item.infoUrl));
    if(item.sourceUrl)actions.append(externalLink('alpine-link','Source list',item.sourceUrl));
    if(item.mapUrl)actions.append(externalLink('alpine-link','Location map',item.mapUrl));
    actions.append(internalLink('alpine-link','Checklist','index.html#equipment'));
    card.append(actions);
    // Full source + current + verification + no-invention limitations are stated in the page header.
    return card;
  }

  function render(queryValue){
    if(!list)return; const query=cleanQuery(queryValue === undefined ? queryInput?.value : queryValue); list.replaceChildren(); const filtered=records.filter((item)=>matches(item,query));
    if(!filtered.length){ const empty=el('li','empty-state',records.length ? 'No matching Alpine mountain. Try another name + range + region + country + clear.' : 'No verified Alpine source data loaded.');list.append(empty); }
    else { const fragment=document.createDocumentFragment();filtered.forEach((item)=>fragment.append(renderCard(item)));list.append(fragment); }
    if(count)count.textContent=`${filtered.length} of ${records.length} verified source-listed mountains shown.`;
  }

  if(form)form.addEventListener('submit',(event)=>{event.preventDefault();render();});
  if(queryInput)queryInput.addEventListener('input',()=>render());
  if(navToggle && navLinks){
    const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function setMenuOpen(open){ navToggle.setAttribute('aria-expanded',String(open));navToggle.setAttribute('aria-label',open?'Close menu':'Open menu');navLinks.classList.toggle('is-open',open); }
    navToggle.addEventListener('click',()=>setMenuOpen(navToggle.getAttribute('aria-expanded')!=='true'));navLinks.querySelectorAll('a').forEach((link)=>link.addEventListener('click',()=>setMenuOpen(false)));document.addEventListener('keydown',(event)=>{if(event.key==='Escape')setMenuOpen(false);});document.addEventListener('click',(event)=>{if(navToggle.getAttribute('aria-expanded')==='true' && !navToggle.contains(event.target) && !navLinks.contains(event.target))setMenuOpen(false);});
    // CSS `scroll-behavior` handles smooth scrolling; reduced motion is respected.
    if(!reduceMotion){ /* Native smooth scrolling + reduced-motion check. */ }
  }
  const progress=$('scroll-progress');function updateProgress(){const doc=document.documentElement;const max=doc.scrollHeight-doc.clientHeight;if(progress)progress.style.transform=`scaleX(${max?doc.scrollTop/max:0})`;}window.addEventListener('scroll',updateProgress,{passive:true});updateProgress();

  render('');
  window.NORTHLIUS_ALPS = { escapeHtml,safeUrl,safeInternalUrl,render,records };
})();
