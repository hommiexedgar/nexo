/* NEXO: productos flotando, carrusel "Lo nuevo", círculos de categorías, texto que se ilumina,
   barra de vidrio con indicador deslizante y galería en la ficha. */
(function () {
  'use strict';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const P = {
    all: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    audio: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="14" width="5" height="7" rx="2"/><rect x="16" y="14" width="5" height="7" rx="2"/>',
    speakers: '<rect x="5" y="2" width="14" height="20" rx="4"/><circle cx="12" cy="14" r="4"/><circle cx="12" cy="6.5" r="1"/>',
    charge: '<path d="M9 2v5M15 2v5"/><path d="M6 7h12v4a6 6 0 0 1-12 0z"/><path d="M12 17v5"/>',
    cables: '<path d="M7 3v4M5 7h4v4H5z"/><path d="M7 11v3a5 5 0 0 0 10 0v-3"/><path d="M15 7h4v4h-4zM17 3v4"/>',
    power: '<rect x="2" y="7" width="18" height="10" rx="3"/><path d="M22 11v2"/><path d="M11 9l-2 3h4l-2 3"/>',
    cases: '<rect x="6" y="2" width="12" height="20" rx="3.5"/><circle cx="10" cy="6" r="1.2"/>',
    glass: '<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/>',
    holder: '<rect x="8" y="2" width="9" height="14" rx="2.5"/><path d="M12.5 16v3M8 22h9"/>',
    watch: '<rect x="6" y="6" width="12" height="12" rx="4"/><path d="M9 6l1-4h4l1 4M9 18l1 4h4l1-4"/>',
    gaming: '<path d="M6 8h12a4 4 0 0 1 4 4l-1 5a2.5 2.5 0 0 1-4.4 1L15 16H9l-1.6 2A2.5 2.5 0 0 1 3 17l-1-5a4 4 0 0 1 4-4z"/>',
    pc: '<rect x="4" y="4" width="16" height="11" rx="2"/><path d="M2 19h20"/>',
    storage: '<path d="M7 2h8l4 4v16H7z"/>',
    creator: '<circle cx="12" cy="8" r="6"/><path d="M12 14v4M12 18l-5 4M12 18l5 4"/>',
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 9.5V21h14V9.5"/>',
    gadgets: '<rect x="7" y="7" width="10" height="10" rx="2"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4"/>',
    signal: '<path d="M2 9a15 15 0 0 1 20 0"/><path d="M5 12.5a10 10 0 0 1 14 0"/><path d="M8.5 16a5 5 0 0 1 7 0"/>',
    tools: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.4 2.4-2.6-.5-.5-2.6z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    bag: '<path d="M5 8h14l-1 13H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    truck: '<path d="M2 6h12v10H2zM14 9h4l3 3v4h-7"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-5A8 8 0 1 1 21 12z"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    left: '<path d="M15 6l-6 6 6 6"/>'
  };
  const icon = (k, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k] || P.gadgets}</svg>`;
  const S = () => window.Store;

  /* ---------- Plantillas ---------- */
  const placeholder = (x, mini) => `<div class="ph${mini ? ' mini' : ''}">${icon(x.c)}<span>Foto próximamente</span></div>`;

  const card = (x, n, st) => `
    <article class="card" data-card data-open="${x.i}" tabindex="0" style="--d:${n % 36}" aria-label="${st.esc(x.n)}">
      ${x.g ? `<span class="dots" aria-hidden="true">${'<i></i>'.repeat(Math.min(4, x.g.length + 1))}</span>` : ''}
      <div class="media">${st.media(x)}${x.o ? '<span class="tag">Outlet</span>' : ''}${x.ref ? '<span class="tag ref">Imagen referencial</span>' : ''}</div>
      <div class="body">
        <div class="meta">${st.esc(x.b || st.catName[x.c])}</div>
        <h3 class="name">${st.esc(x.n)}</h3>
        <div class="row">
          <span class="price">${st.fmt(x.p)}</span>
          <button class="add" data-add="${x.i}" aria-label="Agregar ${st.esc(x.n)} al carrito">${icon('plus')}</button>
        </div>
      </div>
    </article>`;

  const detail = (x, st) => {
    const rel = st.related(x);
    const pics = x.img ? [x.img].concat(x.g || []) : [];
    return `
    <div class="detail">
      <div class="gal">
        <div class="pic">${st.media(x)}</div>
        ${pics.length > 1 ? `<div class="thumbs">${pics.map((p, i) => `<button class="thumb" type="button" data-src="${p}" aria-pressed="${i === 0}" aria-label="Foto ${i + 1}"><img src="${p}" alt=""></button>`).join('')}</div>` : ''}
      </div>
      <div class="info">
        <div class="crumbs">${st.esc(x.b || st.catName[x.c])}</div>
        <h2 id="modal-title">${st.esc(x.n)}</h2>
        <span class="price">${st.fmt(x.p)}</span>
        <dl class="spec">
          <dt>Categoría</dt><dd>${st.esc(x.s || st.catName[x.c])}</dd>
          ${x.b ? `<dt>Marca</dt><dd>${st.esc(x.b)}</dd>` : ''}
          <dt>Referencia</dt><dd>${st.esc(x.k)}</dd>
        </dl>
        ${x.ref ? '<p class="fine">La foto es referencial; el modelo es el mismo pero el empaque puede variar.</p>' : ''}
        ${!x.img ? '<p class="fine">Este producto aún no tiene foto. Escríbenos y te mandamos una por WhatsApp.</p>' : ''}
        <div class="buy">
          <div class="qty" role="group" aria-label="Cantidad">
            <button type="button" onclick="var s=this.nextElementSibling;s.textContent=Math.max(1,+s.textContent-1)" aria-label="Menos">−</button>
            <span data-q>1</span>
            <button type="button" onclick="var s=this.previousElementSibling;s.textContent=+s.textContent+1" aria-label="Más">+</button>
          </div>
          <button class="btn" data-add-modal="${x.i}">Agregar al carrito</button>
        </div>
        <ul class="perks">
          <li>${icon('chat')} Confirmas tu pedido por WhatsApp</li>
          <li>${icon('truck')} Envíos a todo Costa Rica</li>
          <li>${icon('check')} Pago por SINPE Móvil o transferencia</li>
        </ul>
      </div>
      ${rel.length ? `<div class="rel"><h4>También te puede servir</h4><div class="rel-grid">${rel.map((r) => `
        <button class="rel-item" data-open="${r.i}"><div class="rp2"><img src="${r.img}" alt="" loading="lazy"></div><span>${st.esc(r.n)}</span><b>${st.fmt(r.p)}</b></button>`).join('')}</div></div>` : ''}
    </div>`;
  };

  /* ---------- Orden "Destacados": alterna categorías ---------- */
  let newest = [];
  function feature(order) {
    const items = window.CATALOG.items, by = {}, noPhoto = [];
    newest = items.filter((x) => x.img && !x.o && !x.ref).slice().sort((a, b) => b.i - a.i);
    const outlet = [];
    items.forEach((x) => { if (!x.img) noPhoto.push(x); else if (x.o) outlet.push(x); else (by[x.c] = by[x.c] || []).push(x); });
    const keys = order.filter((k) => by[k]).concat(Object.keys(by).filter((k) => !order.includes(k)));
    const out = []; let more = true;
    for (let r = 0; more; r++) { more = false; keys.forEach((k) => { if (by[k][r]) { out.push(by[k][r]); more = true; } }); }
    window.CATALOG.items = out.concat(outlet, noPhoto); // outlet y sin foto al final
  }
  const good = (c) => S().items.filter((x) => x.img && !x.o && !x.ref && (!c || x.c === c));

  /* ---------- Productos flotando en el hero ---------- */
  function floatHero() {
    const el = $('#float'); if (!el) return;
    const st = S(); const pick = [];
    ['speakers', 'audio', 'watch', 'power', 'home'].forEach((c) => { const l = good(c).filter((x) => x.b); const x = shuffle(l.length ? l : good(c))[0]; if (x) pick.push(x); });
    const order = [pick[3], pick[0], pick[1], pick[2], pick[4]].filter(Boolean);
    el.innerHTML = order.map((x) => `<button class="fcard glass" data-open="${x.i}" tabindex="-1"><img src="${x.img}" alt=""><span>${st.esc(x.n)}</span><b>${st.fmt(x.p)}</b></button>`).join('');
    if (reduced) return;
    const cards = $$('.fcard', el); const depth = [30, 18, 10, 18, 30];
    let mx = 0, my = 0, sy = 0, q = false;
    const paint = () => {
      q = false;
      const h = $('#hero').offsetHeight || 800, p = Math.min(1, sy / (h * .8));
      $('#hero-copy').style.transform = `translateY(${p * -70}px) scale(${1 - p * .06})`;
      $('#hero-copy').style.opacity = String(1 - p * 1.2);
      el.style.transform = `translateY(${p * -40}px) scale(${1 - p * .1})`;
      cards.forEach((c, i) => { c.style.transform = `translate(${mx * depth[i]}px, ${my * depth[i]}px)`; });
    };
    const ask = () => { if (!q) { q = true; requestAnimationFrame(paint); } };
    addEventListener('scroll', () => { sy = scrollY; ask(); }, { passive: true });
    if (fine) addEventListener('pointermove', (e) => { if (scrollY > innerHeight) return; mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; ask(); }, { passive: true });
  }

  /* ---------- Lo nuevo ---------- */
  function rail() {
    const el = $('#rail'); if (!el) return;
    const st = S(); const seen = new Set(); const list = [];
    newest.forEach((x) => { const key = x.n.split(' ').slice(0, 3).join(' '); if (list.length < 14 && !seen.has(key)) { seen.add(key); list.push(x); } });
    el.innerHTML = list.map((x) => `<button class="rcard" data-open="${x.i}"><span class="rtag">Nuevo</span><h3>${st.esc(x.n)}</h3><span class="rp">${st.fmt(x.p)}</span><div class="rimg"><img src="${x.img}" alt="" loading="lazy"></div></button>`).join('');
    $$('[data-scroll]').forEach((b) => b.addEventListener('click', () => el.scrollBy({ left: +b.dataset.scroll * 640, behavior: reduced ? 'auto' : 'smooth' })));
  }

  /* ---------- Categorías en círculo ---------- */
  function circles() {
    const el = $('#circles'); if (!el) return;
    const st = S();
    el.innerHTML = st.cats.map((c) => { const x = shuffle(good(c.k))[0]; return `<button class="circ" data-jump="${c.k}"><i>${x ? `<img src="${x.img}" alt="" loading="lazy">` : ''}</i>${st.esc(c.n)}<small>${c.q}</small></button>`; }).join('');
  }

  /* ---------- Indicador deslizante ---------- */
  function moveInd() {
    const wrap = $('#cats'); if (!wrap) return;
    let ind = $('.cat-ind', wrap);
    if (!ind) { ind = document.createElement('span'); ind.className = 'cat-ind'; wrap.prepend(ind); }
    const a = $('.cat[aria-pressed="true"]', wrap); if (!a) return;
    ind.style.width = a.offsetWidth + 'px';
    ind.style.transform = `translateX(${a.offsetLeft}px)`;
    const l = a.offsetLeft - wrap.scrollLeft;
    if (l < 0 || l + a.offsetWidth > wrap.clientWidth) wrap.scrollTo({ left: a.offsetLeft - 40, behavior: reduced ? 'auto' : 'smooth' });
  }

  /* ---------- Tienda hermana ---------- */
  function sister() {
    const w = $('#sister-pics'); if (!w) return;
    const mine = window.CATALOG;
    const s = document.createElement('script'); s.src = 'data/glam.js?v=20261127c';
    s.onload = () => {
      const g = window.CATALOG; window.CATALOG = mine;
      const pics = shuffle(g.items.filter((x) => x.img && !x.o && ['premium', 'bags', 'jewelry'].includes(x.c))).slice(0, 3);
      w.innerHTML = pics.map((p) => `<img src="${p.img}" alt="" loading="lazy">`).join('');
    };
    new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); document.body.appendChild(s); } }, { rootMargin: '600px' }).observe(w);
  }

  function reveals() {
    const els = $$('.rv');
    if (reduced || !('IntersectionObserver' in window)) { els.forEach((e) => e.classList.add('in')); return; }
    const io = new IntersectionObserver((en) => en.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .2 });
    els.forEach((e) => io.observe(e));
  }

  function chrome() {
    const nav = $('#nav');
    const on = () => nav.classList.toggle('scrolled', scrollY > 20);
    addEventListener('scroll', on, { passive: true }); on();
    document.addEventListener('click', (e) => {
      const j = e.target.closest('[data-jump]');
      if (j) { const b = $(`.cat[data-c="${j.dataset.jump}"]`); if (b) b.click(); $('#catalog').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); return; }
      const t = e.target.closest('.thumb');
      if (t) {
        const img = $('#modal .pic img'); if (img) { img.src = t.dataset.src; img.style.animation = 'none'; void img.offsetWidth; img.style.animation = ''; }
        $$('#modal .thumb').forEach((b) => b.setAttribute('aria-pressed', String(b === t)));
      }
    });
    addEventListener('resize', moveInd);
    morph();
  }

  /* ---------- La foto viaja de la tarjeta a la ficha (View Transitions) ---------- */
  function morph() {
    if (reduced || !document.startViewTransition) return;
    document.addEventListener('click', (e) => {
      const o = e.target.closest('[data-open]');
      if (!o || e.target.closest('[data-add]') || e.button) return;
      e.stopPropagation(); e.preventDefault();
      const img = o.querySelector('img');
      if (img) img.style.viewTransitionName = 'prod';
      const vt = document.startViewTransition(() => {
        if (img) img.style.viewTransitionName = '';
        S().openProduct(+o.dataset.open);
        const m = $('#modal .pic img'); if (m) { m.style.animation = 'none'; m.style.viewTransitionName = 'prod'; }
      });
      vt.finished.finally(() => { const m = $('#modal .pic img'); if (m) m.style.viewTransitionName = ''; });
    }, true);
  }

  function onAdd(x, srcEl) {
    if (srcEl && srcEl.classList.contains('add')) {
      srcEl.classList.add('done'); srcEl.innerHTML = icon('check');
      setTimeout(() => { srcEl.classList.remove('done'); srcEl.innerHTML = icon('plus'); }, 1300);
    }
    const c = $('[data-cart-open]'); if (c && !reduced) setTimeout(() => { c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }, 650);
    return false;
  }

  window.addEventListener('DOMContentLoaded', () => {
    feature(['audio', 'charge', 'watch', 'speakers', 'power', 'cases', 'home', 'gaming', 'creator', 'cables', 'holder', 'pc', 'storage', 'glass', 'gadgets', 'signal', 'tools']);
    $$('[data-icon]').forEach((el) => { el.outerHTML = icon(el.dataset.icon, el.className); });
    S().init({ section: 'tech', brand: 'Nexo', card, detail, placeholder, icon: () => '', perPage: 36, allTitle: 'Todos los productos', onAdd, onApply: () => requestAnimationFrame(moveInd) });
    floatHero(); rail(); circles(); sister(); chrome(); reveals();
    if (document.fonts) document.fonts.ready.then(moveInd);
  });
})();
