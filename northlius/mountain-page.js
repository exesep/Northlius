(() => {
  'use strict';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('.reveal').forEach((el) => { if (reduceMotion || !('IntersectionObserver' in window)) el.classList.add('is-visible'); });
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); } }), { threshold: .12 });
    document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));
  }
  const progress = document.getElementById('scroll-progress');
  function update() { const d=document.documentElement; const max=d.scrollHeight-d.clientHeight; if(progress)progress.style.transform=`scaleX(${max ? d.scrollTop/max : 0})`; }
  window.addEventListener('scroll',update,{passive:true}); update();

  // Collapsible page menu: mountain atlas, checklist, readiness, route map + other page links.
  const menuToggle = document.getElementById('mountain-nav-toggle');
  const menu = document.getElementById('mountain-nav-links');
  function setMenuOpen(open) {
    if (!menuToggle || !menu) return;
    menuToggle.setAttribute('aria-expanded',String(open)); menuToggle.setAttribute('aria-label',open ? 'Close menu' : 'Open menu'); menu.classList.toggle('is-open',open);
  }
  menuToggle?.addEventListener('click',()=>setMenuOpen(menuToggle.getAttribute('aria-expanded') !== 'true'));
  menu?.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>setMenuOpen(false)));
  document.addEventListener('keydown',event=>{ if(event.key==='Escape' && menuToggle?.getAttribute('aria-expanded')==='true'){setMenuOpen(false);menuToggle.focus();} });
  document.addEventListener('click',event=>{ if(menuToggle?.getAttribute('aria-expanded')!=='true')return; if(menu?.contains(event.target)||menuToggle.contains(event.target))return; setMenuOpen(false); });

  // Click mountain photo to view it full-frame.
  const photo = document.querySelector('.mountain-hero-media img');
  const dialog = document.getElementById('mountain-lightbox');
  const viewer = document.getElementById('mountain-lightbox-image');
  if (photo && dialog && viewer) {
    photo.setAttribute('role','button'); photo.setAttribute('aria-label',`View larger image: ${photo.alt}`); photo.tabIndex=0; photo.draggable=false;
    function open(){ viewer.src=photo.currentSrc || photo.src; viewer.alt=photo.alt; if(typeof dialog.showModal==='function')dialog.showModal(); else dialog.setAttribute('open',''); }
    photo.addEventListener('click',open); photo.addEventListener('keydown',(e)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}});
    document.getElementById('mountain-lightbox-close')?.addEventListener('click',()=>dialog.close()); dialog.addEventListener('click',(e)=>{if(e.target===dialog)dialog.close();});
  }
})();
