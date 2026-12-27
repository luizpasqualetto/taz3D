// Pages, cart and forms. No build step and no dependencies.
(async () => {
  const { colors, shipping } = window.TAZ;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  let shop, down = false;
  try { shop = await window.openShop(); } catch (e) { console.error('The shop could not load.', e); down = true; shop = { live: true, currency: window.TAZ.currency, products: [], categories: [] }; }
  const { live, products, categories, currency } = shop;
  const money = n => new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: n % 1 ? undefined : 0 }).format(n);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const store = (area, key, val) => { try { if (val === undefined) return JSON.parse(window[area].getItem(key)); val === null ? window[area].removeItem(key) : window[area].setItem(key, JSON.stringify(val)); } catch { return null; } };
  const slug = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-');
  const byId = id => products.find(p => p.id === id);
  const pic = (src, alt = '', more = '') => src ? `<img src="${esc(src)}" alt="${esc(alt)}"${more}>` : '';
  const BIG = ' width="1000" height="1000" loading="lazy"';
  const tile = p => `style="--c:${p.bg}"`, tone = p => (p.glow ? ' glow' : '') + (live ? ' photo' : '') + (['#fff3e0', '#ff4b2e'].includes(p.bg) ? ' light' : '');
  const HOME_TITLE = document.title;

  /* Cart: [{ id, variant, qty }]. Prices are never stored: they come from the product each time. */
  const CART = live ? 'taz3d-cart-live' : 'taz3d-cart-sample', SENT = 'taz3d-checkout';
  const kept = store('localStorage', CART);
  let cart = (Array.isArray(kept) ? kept : []).filter(l => typeof l?.id === 'string' && typeof l.variant === 'string' && Number.isInteger(l.qty) && l.qty > 0 && l.qty <= 20);
  const variantOf = l => byId(l.id)?.variants?.find(v => v.id === l.variant);
  const label = l => esc(variantOf(l).picks.join(', '));
  const totals = () => cart.reduce((s, l) => s + variantOf(l).price * l.qty, 0);
  function showCount() { $('#count').textContent = cart.reduce((s, l) => s + l.qty, 0); }
  function saveCart() { store('localStorage', CART, cart); if (live) store('localStorage', SENT, null); showCount(); }

  const card = p => `<a class="card" href="#product-${esc(p.id)}"><div class="pic${tone(p)}" ${tile(p)}>${pic(p.img, '', BIG)}</div><div><h3>${esc(p.name)}<small>${esc(p.cat)}</small></h3><span>${p.available ? (p.from ? 'From ' : '') + money(p.price) : 'Sold out'}</span></div></a>`;

  /* Shop */
  let cat = '';
  function drawShop() {
    const q = $('#search').value.trim().toLowerCase(), sort = $('#sort').value;
    const list = products.filter(p => (!cat || p.cat === cat) && (!q || [p.name, p.cat, p.blurb, p.material || '', ...(p.options || []).flatMap(o => o.values.map(v => v.name))].join(' ').toLowerCase().includes(q)));
    if (sort) list.sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : (a.price - b.price) * (sort === 'low' ? 1 : -1));
    $('#cats').innerHTML = ['', ...categories].map(c => `<button type="button" data-cat="${esc(c)}" aria-pressed="${c === cat}">${esc(c || 'Everything')}</button>`).join('');
    $('#found').textContent = down ? 'The shop could not load just now. Please reload the page in a minute.' : list.length ? `${list.length} ${list.length === 1 ? 'piece' : 'pieces'}` : 'Nothing matches that. Try another word, or ask for it as custom art.';
    $('#list').innerHTML = list.map(card).join('');
  }
  $('#cats').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const c = b.dataset.cat; location.hash = c ? 'shop-' + slug(c) : 'shop'; });
  $('#search').addEventListener('input', drawShop); $('#sort').addEventListener('change', drawShop);

  /* Product page */
  let viewer = null, visit = 0;
  async function drawProduct(p) {
    const mine = ++visit;
    if (!p.variants) {
      $('#product').innerHTML = `<div class="band"><h1>${esc(p.name)}</h1><p role="status">Loading…</p></div>`;
      const ok = await shop.details(p).catch(e => { console.error(e); });
      if (mine !== visit) return;
      if (!ok) { $('#product [role=status]').textContent = 'This piece could not load just now. Please reload the page in a minute.'; return; }
    }
    const start = p.variants.find(v => v.available) || p.variants[0], picks = [...start.picks];
    let qty = 1;
    const chosen = () => p.variants.find(v => v.picks.every((x, i) => x === picks[i]));
    const group = (o, i) => `<fieldset class="opts"><legend>${esc(o.name)}${o.colour ? `: <span data-name="${i}"></span>` : ''}</legend><div>${o.values.map(v => {
      const input = `<input type="radio" name="o${i}" value="${esc(v.name)}" ${v.name === picks[i] ? 'checked' : ''}`;
      return o.colour ? `<label class="sw">${input} aria-label="${esc(v.name)}"><i style="--s:${v.hex}"></i></label>` : `<label class="sz">${input}><span>${esc(v.name)}${v.note ? `<small>${esc(v.note)}</small>` : ''}</span></label>`;
    }).join('')}</div></fieldset>`;
    const facts = [p.detail && `<div><dt>Details</dt><dd>${esc(p.detail)}</dd></div>`, p.material && `<div><dt>Material</dt><dd>${esc(p.material)}. <a href="#about">About our plastics</a></dd></div>`].filter(Boolean).join('');
    $('#product').innerHTML = `<div class="band item">
      <a class="back" href="#shop-${esc(slug(p.cat))}">Back to ${esc(p.cat.toLowerCase())}</a>
      <div class="shot${tone(p)}" ${tile(p)}>${pic(start.img || p.img, p.name, ' width="1000" height="1000"')}<canvas hidden tabindex="0" role="img" aria-label="${esc(p.name)} in 3D. Use the left and right arrow keys to turn it."></canvas><p hidden>Drag to turn it around</p></div>
      <form><h1>${esc(p.name)}</h1><p class="price" role="status"></p><p class="blurb">${esc(p.blurb)}</p>
        ${p.options.map(group).join('')}
        <div class="buy"><div class="qty"><button type="button" data-d="-1" aria-label="One fewer">−</button><output>1</output><button type="button" data-d="1" aria-label="One more">+</button></div><button class="btn">Add to cart</button></div>
        <dl class="facts">${facts}<div><dt>Change it</dt><dd>Need another size or colour? <a href="#custom">Ask for a custom version</a>.</dd></div></dl>
      </form></div>
      <div class="band"><h2>You might also like</h2><div class="grid">${products.filter(o => o !== p).sort((a, b) => (b.cat === p.cat) - (a.cat === p.cat)).slice(0, 3).map(card).join('')}</div></div>`;
    const form = $('#product form'), colour = p.options.findIndex(o => o.colour), hex = () => p.options[colour]?.values.find(v => v.name === picks[colour]).hex;
    const show = () => {
      const v = chosen(), can = !!v?.available, btn = form.querySelector('.btn');
      form.querySelector('.price').textContent = v ? money(v.price) + (can ? '' : ', sold out') : 'Not made in this combination';
      btn.disabled = !can; btn.textContent = can ? 'Add to cart' : v ? 'Sold out' : 'Not available';
      for (const el of form.querySelectorAll('[data-name]')) el.textContent = picks[el.dataset.name];
      form.querySelector('output').textContent = qty;
      const img = $('#product .shot img'), src = v?.img || p.img; if (img && src && img.getAttribute('src') !== src) img.src = src;
    };
    show();
    form.addEventListener('change', e => { const i = +e.target.name.slice(1); picks[i] = e.target.value; if (i === colour) viewer?.color(hex()); show(); });
    form.addEventListener('click', e => { const d = e.target.dataset.d; if (d) { qty = Math.min(20, Math.max(1, qty + +d)); show(); } });
    form.addEventListener('submit', e => {
      e.preventDefault(); const v = chosen(); if (!v?.available) return;
      const same = cart.find(l => l.variant === v.id);
      same ? same.qty = Math.min(20, same.qty + qty) : cart.push({ id: p.id, variant: v.id, qty }); saveCart();
      toast(`${esc(p.name)} added to your cart.`, 'View cart', '#cart');
    });
    if (!p.model) return;
    // The 3D view loads on top of the still picture, which stays if 3D is unavailable.
    const shot = $('#product .shot'), canvas = shot.querySelector('canvas');
    import(new URL('js/viewer.js', document.baseURI).href).then(m => {
      if (mine !== visit) return;
      canvas.hidden = false;
      viewer = m.view(canvas, p.id, hex());
      shot.querySelector('img').hidden = true; shot.querySelector('p').hidden = false;
    }).catch(() => { canvas.hidden = true; });
  }

  /* Cart and checkout */
  const sums = () => live ? `<div class="total"><span>Pieces</span><span>${money(totals())}</span></div><p>Shipping and any taxes are added at checkout.</p>`
    : `<div><span>Pieces</span><span>${money(totals())}</span></div><div><span>Shipping (sample rate)</span><span>${money(shipping)}</span></div><div class="total"><span>Total</span><span>${money(totals() + shipping)}</span></div>`;
  async function openCart() {
    const mine = visit, need = [...new Set(cart.map(l => l.id))].map(byId).filter(p => p && !p.variants);
    let trouble = down;
    if (need.length) {
      $('#cart').innerHTML = '<p role="status">Loading…</p>';
      await Promise.all(need.map(p => shop.details(p))).catch(e => { console.error(e); trouble = true; });
      if (mine !== visit) return;
    }
    // Keep the cart when Shopify can't be reached; only drop pieces it says are gone.
    if (trouble && cart.length) { $('#cart').innerHTML = '<p>Your cart is saved, but the shop could not load just now. Please reload the page in a minute.</p>'; return; }
    const still = cart.filter(l => variantOf(l)?.available), gone = cart.length - still.length;
    if (gone) { cart = still; saveCart(); }
    drawCart(); if (gone) $('#cart').insertAdjacentHTML('afterbegin', '<p role="status">Something in your cart is no longer available, so it was taken out.</p>');
  }
  function drawCart() {
    $('#cart').innerHTML = cart.length ? cart.map((l, i) => { const p = byId(l.id), name = esc(p.name); return `<div class="line-item"><a class="shot${tone(p)}" ${tile(p)} href="#product-${esc(p.id)}" aria-label="${name}">${pic(variantOf(l).img || p.img)}</a><div><h3>${name}</h3><p>${p.options.length ? label(l) : ''}</p><button class="x" data-i="${i}" data-x aria-label="Remove ${name}">Remove</button></div><div class="qty"><button data-i="${i}" data-d="-1" aria-label="One fewer ${name}">−</button><output>${l.qty}</output><button data-i="${i}" data-d="1" aria-label="One more ${name}">+</button></div><b>${money(variantOf(l).price * l.qty)}</b></div>`; }).join('') + `<div class="sum">${sums()}${live ? '<p class="err" role="alert"></p><button class="btn" id="pay">Go to secure checkout</button>' : '<a class="btn" href="#checkout">Go to checkout</a>'}</div>`
      : '<p>Nothing in here yet.</p><a class="btn" href="#shop">Find something you like</a>';
  }
  async function pay(btn) {
    const err = $('#cart .err'), wanted = cart.reduce((s, l) => s + l.qty, 0), mine = visit;
    btn.disabled = true; btn.textContent = 'Opening checkout…'; err.textContent = '';
    try {
      const done = await shop.checkout(cart);
      if (mine !== visit || !btn.isConnected) return;
      if (done.count < wanted) {
        err.textContent = `Only ${done.count} of your ${wanted} pieces can be ordered right now. Lower the amounts and try again.`;
      } else { store('localStorage', SENT, done.id); location.assign(done.url); return; }
    } catch (e) { console.error(e); err.textContent = 'Checkout could not open just now. Your cart is saved, so please try again in a minute.'; }
    btn.disabled = false; btn.textContent = 'Go to secure checkout';
  }
  $('#cart').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; if (b.id === 'pay') return void pay(b); const { i, d } = b.dataset;
    if (d) cart[i].qty = Math.min(20, cart[i].qty + +d);
    if (!d || cart[i].qty < 1) cart.splice(i, 1);
    saveCart(); drawCart();
    ($(`#cart [data-i="${i}"]${d ? `[data-d="${d}"]` : ''}`) || $('#main')).focus();
  });
  function drawCheckout() {
    $('#summary').innerHTML = `<h2>Your order</h2>${cart.map(l => { const p = byId(l.id); return `<p><span>${l.qty} × ${esc(p.name)}, ${label(l)}</span><span>${money(variantOf(l).price * l.qty)}</span></p>`; }).join('')}<div class="sum">${sums()}</div>`;
  }

  /* Forms: check, remember an unfinished draft, never send */
  function valid(form) {
    const bad = [...form.elements].filter(f => { const no = f.willValidate && (!f.checkValidity() || (f.required && f.type !== 'checkbox' && !f.value.trim())); f.toggleAttribute?.('aria-invalid', false); if (no) f.setAttribute('aria-invalid', 'true'); return no; });
    const label = bad[0]?.labels[0], text = label && (label.classList.contains('check') ? 'please confirm the permission box' : label.firstChild.textContent.trim());
    form.querySelector('.err').textContent = !bad.length ? '' : bad[0].type === 'checkbox' ? `Before you go on, ${text}.` : bad[0].type === 'email' && bad[0].value ? 'That email address looks incomplete.' : `Please check this field: ${text}`;
    bad[0]?.focus(); return !bad.length;
  }
  $('#c-colors').innerHTML = Object.entries(colors).map(([k, c]) => `<label for="cc-${k}"><input type="checkbox" id="cc-${k}" data-color="${c.name}" style="--s:${c.hex}">${c.name}</label>`).join('');
  for (const form of $$('form[data-draft]')) {
    const key = 'taz3d-draft-' + form.dataset.draft, fields = () => [...form.elements].filter(f => f.id && f.type !== 'file' && f.id !== 'c-ok');
    const old = store('sessionStorage', key) || {};
    for (const f of fields()) if (f.id in old) f.type === 'checkbox' ? f.checked = old[f.id] : f.value = old[f.id];
    form.addEventListener('input', () => store('sessionStorage', key, Object.fromEntries(fields().map(f => [f.id, f.type === 'checkbox' ? f.checked : f.value]))));
  }
  $('#c-files').addEventListener('change', e => { $('#c-list').innerHTML = [...e.target.files].map(f => `<li>${esc(f.name)}</li>`).join(''); });
  $('#customForm').addEventListener('submit', e => {
    e.preventDefault(); const form = e.target; if (!valid(form)) return;
    const rows = [...form.elements].filter(f => f.name && f.value.trim()).map(f => [f.name, f.value]);
    const cols = $$('#c-colors :checked').map(c => c.dataset.color), files = [...$('#c-files').files].map(f => f.name);
    if (cols.length) rows.splice(3, 0, ['Colours', cols.join(', ')]); if (files.length) rows.push(['Files', files.join(', ')]);
    const done = $('#customDone');
    done.innerHTML = `<h2>Here is your request</h2><p>This is a preview, so it has not been sent to anyone. In the live shop it would go to the Taz3D inbox.</p><dl>${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><button class="btn line" type="button">Go back and edit</button>`;
    form.hidden = true; done.hidden = false; done.focus(); done.scrollIntoView();
    done.querySelector('button').onclick = () => { done.hidden = true; form.hidden = false; $('#c-idea').focus(); };
  });
  $('#payForm').addEventListener('submit', e => {
    e.preventDefault(); if (!valid(e.target)) return;
    e.target.reset(); store('sessionStorage', 'taz3d-draft-checkout', null); cart = []; saveCart(); location.hash = 'thanks';
  });

  let toastTimer;
  function toast(text, link, href) {
    const t = $('#toast'); t.innerHTML = `<span>${text}</span><a href="${href}">${link}</a>`; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 6000);
  }

  /* Pages live at #home, #shop, #shop-lamps, #product-gyroid and so on */
  let first = true;
  function route() {
    let h = location.hash.slice(1); try { h = decodeURIComponent(h); } catch { /* keep it as typed */ }
    if (h === 'main') return;
    let [view, ...rest] = h.split('-'); rest = rest.join('-'); let product;
    if (view === 'product' && !(product = byId(rest))) view = 'shop';
    if ((view === 'checkout' || view === 'thanks') && (live || (view === 'checkout' && !cart.length))) view = 'cart';
    let el = $(`[data-view="${/^[a-z]+$/.test(view) ? view : 'home'}"]`); if (!el) el = $('[data-view="home"]'); view = el.dataset.view;
    viewer?.stop(); viewer = null; visit++; if (view !== 'product') $('#product').innerHTML = ''; $('#toast').hidden = true;
    for (const v of $$('.view')) v.hidden = v !== el;
    if (view === 'shop') { cat = categories.find(c => slug(c) === rest) || ''; drawShop(); }
    if (product) drawProduct(product);
    if (view === 'cart') openCart();
    if (view === 'checkout') drawCheckout();
    document.title = view === 'home' ? HOME_TITLE : `${product ? product.name : el.dataset.title} | Taz3D`;
    for (const a of $$('header nav a')) a.toggleAttribute('aria-current', a.hash === '#' + (product ? 'shop' : view));
    if (!first) { scrollTo(0, 0); $('#main').focus({ preventScroll: true }); } first = false;
  }
  $('#skip').addEventListener('click', e => { e.preventDefault(); $('#main').focus(); });

  $('#featured').innerHTML = products.filter(p => p.featured).map(card).join('');
  $('#kinds').innerHTML = categories.map(c => { const p = products.filter(p => p.cat === c).at(-1); return `<a class="${tone(p)}" ${tile(p)} href="#shop-${esc(slug(c))}">${esc(c)}${pic(p.img, '', BIG)}</a>`; }).join('');
  $('#footcats').innerHTML = categories.map(c => `<a href="#shop-${esc(slug(c))}">${esc(c)}</a>`).join('');
  $('.notice').hidden = live;
  if (down) $('#featured').innerHTML = '<p>The shop could not load just now. Please reload the page in a minute.</p>';
  addEventListener('hashchange', route); showCount(); route();
  if (live && !down) {
    // After a paid order, start with an empty cart. Coming back unpaid keeps it.
    const settle = async () => {
      const id = store('localStorage', SENT); if (!id) return;
      if (await shop.paid(id).catch(() => false)) { cart = []; saveCart(); if (!$('[data-view="cart"]').hidden) drawCart(); }
    };
    addEventListener('pageshow', e => { if (e.persisted) { if (!$('[data-view="cart"]').hidden) drawCart(); settle(); } }); settle();
  }
})();
