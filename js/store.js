/* Lógica compartida de catálogo + carrito para las dos tiendas.
   Cada página llama Store.init({ section, card, placeholder, perPage }) */
(function () {
  'use strict';
  const CFG = window.STORE_CONFIG || {};
  const CART_KEY = 'voltbot_cart_v1';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const fmt = (n) => (CFG.currency || '₡') + num(n);
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Carrito (compartido entre secciones) ---------- */
  const Cart = {
    load() { try { return JSON.parse(localStorage.getItem(CART_KEY)) || {}; } catch (e) { return {}; } },
    save(c) { try { localStorage.setItem(CART_KEY, JSON.stringify(c)); } catch (e) { /* almacenamiento bloqueado */ } Cart.mem = c; },
    get() { return Cart.mem || (Cart.mem = Cart.load()); },
    // opt: texto con la talla / diseño elegido; cada combinación es una línea distinta del carrito
    add(item, q = 1, section, opt, img) {
      const c = Cart.get(); const k = opt ? `${item.i}|${opt}` : String(item.i);
      if (c[k]) c[k].q += q; else c[k] = { i: item.i, n: item.n, p: item.p, k: item.k, img: img || item.img, c: item.c, s: section, o: opt || '', q };
      Cart.save(c);
    },
    setQty(id, q) { const c = Cart.get(); if (q <= 0) delete c[id]; else if (c[id]) c[id].q = q; Cart.save(c); },
    count() { return Object.values(Cart.get()).reduce((a, b) => a + b.q, 0); },
    total() { return Object.values(Cart.get()).reduce((a, b) => a + b.q * (b.p || 0), 0); },
    pending() { return Object.values(Cart.get()).some((b) => !b.p); }
  };
  window.addEventListener('storage', (e) => { if (e.key === CART_KEY) { Cart.mem = null; Store.renderCart(); } });

  const Store = {
    fmt, esc, Cart,
    init(opts) {
      this.o = Object.assign({ perPage: 36 }, opts);
      const data = window.CATALOG;
      this.items = data.items;
      this.cats = data.cats;
      this.byId = new Map(this.items.map((x) => [x.i, x]));
      this.catName = Object.fromEntries(this.cats.map((c) => [c.k, c.n]));
      this.items.forEach((x) => { x._q = norm(x.n + ' ' + (x.b || '') + ' ' + (x.s || '') + ' ' + this.catName[x.c] + ' ' + (x.k || '')); });
      this.state = { c: '', s: '', q: '', sort: 'new' };
      this.readHash();
      this.buildCats();
      this.bind();
      this.apply(false);
      this.renderCart();
      $$('[data-total-count]').forEach((el) => (el.textContent = num(this.items.length)));
    },

    readHash() {
      const h = new URLSearchParams(location.hash.slice(1));
      this.state.c = h.get('c') || '';
      this.state.s = h.get('s') || '';
      this.state.q = h.get('q') || '';
      this.state.sort = h.get('o') || 'new';
      const si = $('#search'); if (si) si.value = this.state.q;
      const so = $('#sort'); if (so) so.value = this.state.sort;
    },
    writeHash() {
      const h = new URLSearchParams();
      if (this.state.c) h.set('c', this.state.c);
      if (this.state.s) h.set('s', this.state.s);
      if (this.state.q) h.set('q', this.state.q);
      if (this.state.sort !== 'new') h.set('o', this.state.sort);
      const str = h.toString();
      history.replaceState(null, '', str ? '#' + str : location.pathname + location.search);
    },

    buildCats() {
      const wrap = $('#cats'); if (!wrap) return;
      const icon = this.o.icon || (() => '');
      const all = `<button class="cat" data-c="" aria-pressed="false">${icon('all')}<span class="cat-n">Todo</span><span class="cat-q">${this.items.length}</span></button>`;
      wrap.innerHTML = all + this.cats.map((c) =>
        `<button class="cat" data-c="${c.k}" aria-pressed="false">${icon(c.k)}<span class="cat-n">${esc(c.n)}</span><span class="cat-q">${c.q}</span></button>`).join('');
    },

    buildSubs() {
      const wrap = $('#subs'); if (!wrap) return;
      if (!this.state.c) { wrap.innerHTML = ''; wrap.hidden = true; return; }
      const counts = new Map();
      this.items.forEach((x) => { if (x.c === this.state.c && x.s) counts.set(x.s, (counts.get(x.s) || 0) + 1); });
      if (counts.size < 2) { wrap.innerHTML = ''; wrap.hidden = true; return; }
      wrap.hidden = false;
      const subs = [...counts.entries()].sort((a, b) => b[1] - a[1]);
      wrap.innerHTML = `<button class="sub" data-s="" aria-pressed="${!this.state.s}">Todos</button>` +
        subs.map(([s, n]) => `<button class="sub" data-s="${esc(s)}" aria-pressed="${this.state.s === s}">${esc(s)} <small>${n}</small></button>`).join('');
    },

    bind() {
      const si = $('#search');
      let t;
      if (si) si.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => { this.state.q = si.value.trim(); this.apply(true); }, 160); });
      const so = $('#sort'); if (so) so.addEventListener('change', () => { this.state.sort = so.value; this.apply(true); });
      document.addEventListener('click', (e) => {
        const cat = e.target.closest('.cat');
        if (cat) { this.state.c = cat.dataset.c; this.state.s = ''; this.apply(true, true); return; }
        const sub = e.target.closest('.sub');
        if (sub) { this.state.s = sub.dataset.s; this.apply(true); return; }
        const am = e.target.closest('[data-add-modal]');
        if (am) {
          const qs = am.closest('.buy') && am.closest('.buy').querySelector('[data-q]');
          // la página puede pedir talla/diseño antes de agregar (devuelve false si falta algo)
          const pick = this.o.pickOptions ? this.o.pickOptions(+am.dataset.addModal, $('#modal')) : {};
          if (pick === false) return;
          this.addToCart(+am.dataset.addModal, (qs && +qs.textContent) || 1, am, pick.opt, pick.img);
          this.closeProduct();
          setTimeout(() => this.toggleCart(true), reduced ? 0 : 450);
          return;
        }
        const add = e.target.closest('[data-add]');
        if (add) {
          e.stopPropagation();
          const x = this.byId.get(+add.dataset.add);
          if (x && this.o.needsOptions && this.o.needsOptions(x)) { this.openProduct(x.i); return; }
          this.addToCart(+add.dataset.add, 1, add); return;
        }
        const open = e.target.closest('[data-open]');
        if (open) { this.openProduct(+open.dataset.open); return; }
        if (e.target.closest('[data-cart-open]')) { this.toggleCart(true); return; }
        if (e.target.closest('[data-cart-close]')) { this.toggleCart(false); return; }
        if (e.target.closest('[data-modal-close]')) { this.closeProduct(); return; }
        const qb = e.target.closest('[data-qty]');
        if (qb) { const id = qb.dataset.id; const c = Cart.get()[id]; if (c) { Cart.setQty(id, c.q + (+qb.dataset.qty)); this.renderCart(); } return; }
        if (e.target.closest('[data-clear-filters]')) { this.state = { c: '', s: '', q: '', sort: this.state.sort }; const s = $('#search'); if (s) s.value = ''; this.apply(true); }
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { this.closeProduct(); this.toggleCart(false); }
        if (e.key === 'Enter' && e.target.matches('[data-open]')) { this.openProduct(+e.target.dataset.open); }
      });
      const form = $('#checkout');
      if (form) {
        const sel = form.querySelector('[name=entrega]');
        if (sel) {
          sel.innerHTML = this.delivery().map((d, n) => `<option value="${n}">${esc(d.n)} (${d.fee ? fmt(d.fee) : 'gratis'})</option>`).join('');
          sel.addEventListener('change', () => this.renderTotals());
        }
        form.addEventListener('submit', (e) => { e.preventDefault(); this.checkout(form); });
      }
      // carga progresiva
      const sent = $('#sentinel');
      if (sent && 'IntersectionObserver' in window) {
        new IntersectionObserver((en) => { if (en[0].isIntersecting) this.more(); }, { rootMargin: '900px' }).observe(sent);
      }
      const mb = $('#more'); if (mb) mb.addEventListener('click', () => this.more());
    },

    apply(write, scroll) {
      const { c, s, q, sort } = this.state;
      const terms = norm(q).split(/\s+/).filter(Boolean);
      let list = this.items.filter((x) => (!c || x.c === c) && (!s || x.s === s) && terms.every((t) => x._q.includes(t)));
      // los productos con precio por confirmar quedan al final en los dos órdenes
      if (sort === 'asc') list = list.slice().sort((a, b) => (a.p || 1e12) - (b.p || 1e12));
      else if (sort === 'desc') list = list.slice().sort((a, b) => (b.p || -1) - (a.p || -1));
      else if (sort === 'az') list = list.slice().sort((a, b) => a.n.localeCompare(b.n, 'es'));
      this.list = list; this.shown = 0;
      $('#grid').innerHTML = '';
      $$('.cat').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.c === c)));
      this.buildSubs();
      const cnt = $('#count');
      if (cnt) cnt.textContent = list.length ? `${num(list.length)} producto${list.length === 1 ? '' : 's'}` : '';
      const title = $('#results-title'); if (title) title.textContent = c ? this.catName[c] : (q ? `Resultados para “${q}”` : (this.o.allTitle || 'Todo el catálogo'));
      const empty = $('#empty'); if (empty) empty.hidden = list.length > 0;
      this.more();
      if (this.o.onApply) this.o.onApply(this.state, list, write);
      if (write) this.writeHash();
      if (scroll) { const r = $('#catalog'); if (r && r.getBoundingClientRect().top < 0) r.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); }
    },

    more() {
      if (!this.list || this.shown >= this.list.length) { const mb = $('#more'); if (mb) mb.hidden = true; return; }
      const slice = this.list.slice(this.shown, this.shown + this.o.perPage);
      const html = slice.map((x, n) => this.o.card(x, n, this)).join('');
      const grid = $('#grid'); const before = grid.children.length;
      grid.insertAdjacentHTML('beforeend', html);
      this.shown += slice.length;
      if (this.o.onMore) this.o.onMore(Array.from(grid.children).slice(before));
      const mb = $('#more'); if (mb) mb.hidden = this.shown >= this.list.length;
    },

    media(x, cls = '') {
      if (x.img) return `<img class="${cls}" src="${x.img}" alt="${esc(x.n)}" loading="lazy" decoding="async" width="520" height="520">`;
      return this.o.placeholder(x);
    },

    addToCart(id, q, srcEl, opt, img) {
      const x = this.byId.get(id); if (!x) return;
      Cart.add(x, q, this.o.section, opt, img);
      this.renderCart(true);
      if (!(this.o.onAdd && this.o.onAdd(x, srcEl, q))) this.flyToCart(srcEl, x);
      this.toast(`Agregado: ${x.n}`);
    },

    flyToCart(srcEl, x) {
      if (reduced || !srcEl) return;
      const target = $('[data-cart-open]'); if (!target) return;
      const card = srcEl.closest('[data-card]') || srcEl.closest('.modal-box');
      const img = card && card.querySelector('img');
      const from = (img || srcEl).getBoundingClientRect();
      const to = target.getBoundingClientRect();
      const ghost = document.createElement('div');
      ghost.className = 'fly-ghost';
      if (img) ghost.style.backgroundImage = `url("${img.currentSrc || img.src}")`;
      Object.assign(ghost.style, { left: from.left + from.width / 2 - 30 + 'px', top: from.top + from.height / 2 - 30 + 'px' });
      document.body.appendChild(ghost);
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + to.height / 2 - (from.top + from.height / 2);
      ghost.animate([
        { transform: 'translate(0,0) scale(1)', opacity: 1 },
        { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 80}px) scale(.8)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${dx}px, ${dy}px) scale(.2)`, opacity: 0.4 }
      ], { duration: 700, easing: 'cubic-bezier(.5,0,.2,1)' }).onfinish = () => ghost.remove();
    },

    toast(msg) {
      let t = $('#toast');
      if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
      t.textContent = msg; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
      clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('show'), 2200);
    },

    renderCart(bump) {
      const n = Cart.count();
      $$('[data-cart-count]').forEach((el) => { el.textContent = n; el.hidden = !n; if (bump && !reduced) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); } });
      const wrap = $('#cart-items'); if (!wrap) return;
      const entries = Object.entries(Cart.get());
      const items = entries.map((e) => e[1]);
      if (!items.length) {
        wrap.innerHTML = `<div class="cart-empty"><p>Tu carrito está vacío.</p><button class="btn-ghost" data-cart-close>Seguir viendo productos</button></div>`;
      } else {
        wrap.innerHTML = entries.map(([key, c]) => `
          <div class="cart-line">
            <div class="cart-thumb">${c.img ? `<img src="${c.img}" alt="" loading="lazy">` : this.o.placeholder(c, true)}</div>
            <div class="cart-info">
              <div class="cart-name">${esc(c.n)}</div>
              ${c.o ? `<div class="cart-opt">${esc(c.o)}</div>` : ''}
              <div class="cart-price">${c.p ? fmt(c.p) : 'Precio a confirmar'}${c.s && c.s !== this.o.section ? ` <span class="cart-sec">${esc((CFG.brands && CFG.brands[c.s]) || c.s)}</span>` : ''}</div>
            </div>
            <div class="qty" role="group" aria-label="Cantidad">
              <button data-qty="-1" data-id="${esc(key)}" aria-label="Quitar uno">−</button>
              <span>${c.q}</span>
              <button data-qty="1" data-id="${esc(key)}" aria-label="Agregar uno">+</button>
            </div>
          </div>`).join('');
      }
      const form = $('#checkout'); if (form) form.hidden = !items.length;
      this.renderTotals();
    },

    // Entrega: lista de {n, fee, free}. Acepta también la lista vieja de textos (sin costo definido).
    delivery() {
      const d = CFG.delivery || (CFG.deliveryOptions || []).map((n) => ({ n, fee: null }));
      return d.length ? d : [{ n: 'Envío', fee: null }];
    },
    shipping() {
      const sel = $('#checkout [name=entrega]');
      const d = this.delivery()[sel ? +sel.value || 0 : 0];
      const sub = Cart.total();
      const fee = d.fee == null ? null : (d.free && sub >= d.free ? 0 : d.fee);
      return { d, sub, fee, missing: d.free && d.fee && sub < d.free ? d.free - sub : 0 };
    },
    renderTotals() {
      const tot = $('#cart-total'); if (!tot) return;
      const box = tot.closest('.total');
      let info = $('#cart-ship');
      if (!info && box) {
        info = document.createElement('div'); info.id = 'cart-ship';
        info.innerHTML = `<div class="ship-row"><span>Subtotal</span><span data-ship="sub"></span></div>
          <div class="ship-row"><span>Envío</span><span data-ship="fee"></span></div>
          <div class="ship-goal"><p data-ship="msg"></p><div class="ship-bar"><i></i></div></div>`;
        box.parentNode.insertBefore(info, box);
      }
      const s = this.shipping();
      const pend = Cart.pending() ? ' + por confirmar' : '';
      if (info) {
        info.hidden = !Cart.count();
        const q = (k) => info.querySelector(`[data-ship=${k}]`);
        q('sub').textContent = fmt(s.sub);
        const fee = q('fee');
        fee.textContent = s.fee == null ? 'Por confirmar' : (s.fee ? fmt(s.fee) : 'Gratis');
        fee.classList.toggle('ship-free', s.fee === 0 && !!s.d.free);
        const goal = info.querySelector('.ship-goal');
        goal.hidden = !(s.d.free && s.d.fee);
        goal.classList.toggle('done', !s.missing);
        q('msg').innerHTML = s.missing ? `Te faltan <b>${fmt(s.missing)}</b> para el envío gratis en San José.` : 'Tu envío en San José es gratis.';
        info.querySelector('.ship-bar i').style.transform = `scaleX(${s.d.free ? Math.min(1, s.sub / s.d.free) : 0})`;
      }
      tot.textContent = fmt(s.sub + (s.fee || 0)) + pend;
    },

    toggleCart(open) {
      const d = $('#cart'); if (!d) return;
      d.classList.toggle('open', open);
      d.setAttribute('aria-hidden', String(!open));
      document.body.classList.toggle('lock', open || !!$('#modal.open'));
      if (open) setTimeout(() => { const b = d.querySelector('button, input'); if (b) b.focus(); }, 50);
    },

    openProduct(id) {
      const x = this.byId.get(id); if (!x) return;
      const m = $('#modal'); if (!m) return;
      m.querySelector('.modal-body').innerHTML = this.o.detail(x, this);
      m.classList.add('open'); m.setAttribute('aria-hidden', 'false');
      document.body.classList.add('lock');
      if (this.o.onOpen) this.o.onOpen(x, m);
      this._lastFocus = document.activeElement;
      setTimeout(() => { const b = m.querySelector('[data-add]'); if (b) b.focus(); }, 50);
    },
    closeProduct() {
      const m = $('#modal'); if (!m || !m.classList.contains('open')) return;
      m.classList.remove('open'); m.setAttribute('aria-hidden', 'true');
      document.body.classList.toggle('lock', !!$('#cart.open'));
      if (this._lastFocus) this._lastFocus.focus();
    },

    related(x, n = 4) {
      return this.items.filter((y) => y.c === x.c && y.i !== x.i && y.img && (y.s === x.s)).slice(0, n);
    },

    checkout(form) {
      const items = Object.values(Cart.get()); if (!items.length) return;
      const f = new FormData(form);
      const lines = items.map((c) => `• ${c.q} × ${c.n}${c.o ? ` (${c.o})` : ''}${c.k ? ` (ref ${c.k})` : ''} — ${c.p ? fmt(c.p * c.q) : 'precio a confirmar'}`);
      const s = this.shipping();
      const pend = Cart.pending() ? ' + productos con precio a confirmar' : '';
      const msg = [
        `¡Hola ${this.o.brand || CFG.name || ''}! Quiero hacer este pedido:`, '', ...lines, '',
        `Subtotal: ${fmt(s.sub)}`,
        `Envío: ${s.fee == null ? 'por confirmar' : (s.fee ? fmt(s.fee) : 'gratis')}`,
        `Total: ${fmt(s.sub + (s.fee || 0))}${pend}`, '',
        `Nombre: ${f.get('nombre')}`,
        `Teléfono: ${f.get('telefono')}`,
        `Entrega: ${s.d.n}`,
        `Dirección: ${f.get('direccion')}`,
        f.get('nota') ? `Nota: ${f.get('nota')}` : ''
      ].filter((l, i, a) => l !== '' || a[i - 1] !== '').join('\n');
      const url = `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent(msg)}`;
      window.open(url, '_blank', 'noopener');
    }
  };
  window.Store = Store;
})();
