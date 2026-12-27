// Pages, cart and forms. No build step and no dependencies.
(async () => {
  const { colors, shipping } = window.TAZ;
  const page = document.documentElement, lang = page.lang;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  let shop, down = false;
  try { shop = await window.openShop(lang); } catch (e) { console.error('The shop could not load.', e); down = true; shop = { live: true, currency: window.TAZ.currency, products: [], categories: [] }; }
  const { live, products, categories } = shop;
  const parts = window.makeParts(shop, page.dataset.root, lang);
  const { t, home, built, esc, money, slug, link, pic, tile, tone, card } = parts;
  const store = (area, key, val) => { try { if (val === undefined) return JSON.parse(window[area].getItem(key)); val === null ? window[area].removeItem(key) : window[area].setItem(key, JSON.stringify(val)); } catch { return null; } };
  if (!built) {
    // Built pages come translated. Here the English text is swapped in place.
    const swap = s => s.replace(/\S.*\S|\S/s, x => /\p{L}/u.test(x) ? t(x) : x), texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) if (!texts.currentNode.parentElement.closest('script, .langs')) texts.currentNode.data = swap(texts.currentNode.data);
    for (const name of ['alt', 'placeholder', 'aria-label']) for (const el of $$(`[${name}]:not(.langs a)`)) el.setAttribute(name, swap(el.getAttribute(name)));
  }
  for (const a of $$('.langs a')) a.toggleAttribute('aria-current', a.lang === lang);
  const byKey = key => products.find(p => p.key === key), byId = id => products.find(p => p.id === id);
  // A built page holds only its own section, so any of these may be missing.
  const on = (sel, type, run) => $(sel)?.addEventListener(type, run), fill = (sel, html) => { const el = $(sel); if (el) el.innerHTML = html; };

  /* Cart: [{ id, variant, qty }], where id is the product's `key`, the same in every language. Prices are never stored: they come from the product each time. */
  const CART = live ? 'taz3d-cart-live' : 'taz3d-cart-sample', SENT = 'taz3d-checkout', ASK = live ? 'taz3d-ask-live' : 'taz3d-ask-sample';
  const kept = store('localStorage', CART);
  let cart = (Array.isArray(kept) ? kept : []).filter(l => typeof l?.id === 'string' && typeof l.variant === 'string' && Number.isInteger(l.qty) && l.qty > 0 && l.qty <= 20);
  const variantOf = l => byKey(l.id)?.variants?.find(v => v.id === l.variant);
  const label = l => esc(variantOf(l).picks.join(', '));
  const totals = () => cart.reduce((s, l) => s + variantOf(l).price * l.qty, 0);
  function showCount() { $('#count').textContent = cart.reduce((s, l) => s + l.qty, 0); }
  function saveCart() { store('localStorage', CART, cart); if (live) store('localStorage', SENT, null); showCount(); }

  /* Shop */
  let cat = '';
  const fold = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, ''); // finds luminária when someone types luminaria
  function drawShop() {
    const q = fold($('#search').value.trim()), sort = $('#sort').value;
    const list = products.filter(p => (!cat || p.cat === cat) && (!q || fold([p.name, p.cat, p.blurb, p.material || '', ...(p.options || []).flatMap(o => o.values.map(v => v.name))].join(' ')).includes(q)));
    if (sort) list.sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : (a.price - b.price) * (sort === 'low' ? 1 : -1));
    fill('#cats', parts.chips(cat));
    const row = $('#cats'), now = row.querySelector('[aria-current]'); if (now) row.scrollLeft = now.offsetLeft - 16; // on phones the row scrolls sideways
    $('[data-view="shop"] h1').textContent = parts.heading(cat);
    $('#found').textContent = down ? t('The shop could not load just now. Please reload the page in a minute.') : list.length ? parts.count(list.length) : t('Nothing matches that. Try another word, or ask for it as custom art.');
    $('#list').innerHTML = list.map(card).join('');
  }
  on('#search', 'input', drawShop); on('#sort', 'change', drawShop);

  /* Product page */
  let viewer = null, visit = 0;
  async function drawProduct(p) {
    const mine = ++visit;
    if (!p.variants) {
      const ready = $('#product h1'); // a built page already shows the piece
      if (!ready) fill('#product', `<div class="band"><h1>${esc(p.name)}</h1><p role="status">${t('Loading…')}</p></div>`);
      const ok = await shop.details(p).catch(e => { console.error(e); });
      if (mine !== visit) return;
      if (!ok && ready) return retry();
      if (!ok) { $('#product [role=status]').textContent = t('This piece could not load just now. Please reload the page in a minute.'); return; }
    }
    const start = parts.opening(p, new URLSearchParams(location.search).get('variant')), picks = [...start.picks];
    let qty = 1;
    const chosen = () => p.variants.find(v => v.picks.every((x, i) => x === picks[i]));
    fill('#product', parts.product(p, start));
    const form = $('#product form'), colour = p.options.findIndex(o => o.colour), hex = () => p.options[colour]?.values.find(v => v.name === picks[colour]).hex;
    const show = () => {
      const v = chosen(), can = !!v?.available, btn = form.querySelector('.btn');
      form.querySelector('.price').textContent = parts.priceText(v);
      btn.disabled = !can; btn.textContent = can ? parts.addText(v, qty) : t(v ? 'Sold out' : 'Not available');
      for (const el of form.querySelectorAll('[data-name]')) el.textContent = picks[el.dataset.name];
      form.querySelector('output').textContent = qty;
      const img = $('#product .shot img'), src = parts.file(v?.img || p.img || ''); if (img && src && img.getAttribute('src') !== src) img.src = src;
    };
    show();
    form.addEventListener('change', e => { const i = +e.target.name.slice(1); picks[i] = e.target.value; if (i === colour) viewer?.color(hex()); show(); });
    form.addEventListener('click', e => { const d = e.target.dataset.d; if (d) { qty = Math.min(20, Math.max(1, qty + +d)); show(); } });
    form.querySelector('[data-ask]').addEventListener('click', () => { const v = chosen() || start; store('sessionStorage', ASK, { id: p.key, variant: v.id, qty, fresh: true, idea: store('sessionStorage', ASK)?.idea }); });
    form.addEventListener('submit', e => {
      e.preventDefault(); const v = chosen(); if (!v?.available) return;
      const same = cart.find(l => l.variant === v.id);
      same ? same.qty = Math.min(20, same.qty + qty) : cart.push({ id: p.key, variant: v.id, qty }); saveCart();
      toast(esc(t('{name} added to your cart.', { name: p.name })), t('View cart'), link('cart'));
    });
    if (!p.model) return;
    // The 3D view loads on top of the still picture, which stays if 3D is unavailable.
    const shot = $('#product .shot'), canvas = shot.querySelector('canvas');
    import(new URL(parts.file('js/viewer.js'), document.baseURI).href).then(m => {
      if (mine !== visit) return;
      canvas.hidden = false;
      viewer = m.view(canvas, p.id, hex());
      const views = $('#product .views'); views.hidden = false;
      views.onclick = e => { const b = e.target.closest('button'); if (!b) return; viewer?.look(b.dataset.look); for (const o of views.children) o.setAttribute('aria-pressed', o === b); };
      shot.querySelector('img').hidden = true; shot.querySelector('p').hidden = false;
    }).catch(() => { canvas.hidden = true; });
  }

  /* Cart and checkout */
  const sums = () => live ? `<div class="total"><span>${t('Pieces')}</span><span>${money(totals())}</span></div><p>${t('Shipping and any taxes are added at checkout.')}</p>`
    : `<div><span>${t('Pieces')}</span><span>${money(totals())}</span></div><div><span>${t('Shipping (sample rate)')}</span><span>${money(shipping)}</span></div><div class="total"><span>${t('Total')}</span><span>${money(totals() + shipping)}</span></div>`;
  async function openCart() {
    const mine = visit, need = [...new Set(cart.map(l => l.id))].map(byKey).filter(p => p && !p.variants);
    let trouble = down;
    if (need.length) {
      $('#cart').innerHTML = `<p role="status">${t('Loading…')}</p>`;
      await Promise.all(need.map(p => shop.details(p))).catch(e => { console.error(e); trouble = true; });
      if (mine !== visit) return;
    }
    // Keep the cart when Shopify can't be reached; only drop pieces it says are gone.
    if (trouble && cart.length) { $('#cart').innerHTML = `<p>${t('Your cart is saved, but the shop could not load just now. Please reload the page in a minute.')}</p>`; return; }
    const still = cart.filter(l => variantOf(l)?.available), gone = cart.length - still.length;
    if (gone) { cart = still; saveCart(); }
    drawCart(); if (gone) $('#cart').insertAdjacentHTML('afterbegin', `<p role="status">${t('Something in your cart is no longer available, so it was taken out.')}</p>`);
  }
  function drawCart() {
    $('#cart').innerHTML = cart.length ? cart.map((l, i) => { const p = byKey(l.id), name = esc(p.name); return `<div class="line-item"><a class="shot${tone(p)}" ${tile(p)} href="${esc(link('product', p.id))}" aria-label="${name}">${pic(variantOf(l).img || p.img)}</a><div><h3>${name}</h3><p>${p.options.length ? label(l) : ''}</p><button class="x" data-i="${i}" data-x aria-label="${t('Remove {name}', { name })}">${t('Remove')}</button></div><div class="qty"><button data-i="${i}" data-d="-1" aria-label="${t('One fewer {name}', { name })}">−</button><output>${l.qty}</output><button data-i="${i}" data-d="1" aria-label="${t('One more {name}', { name })}">+</button></div><b>${money(variantOf(l).price * l.qty)}</b></div>`; }).join('') + `<div class="sum">${sums()}${live ? `<p class="err" role="alert"></p><button class="btn" id="pay">${t('Go to secure checkout')}</button>` : `<a class="btn" href="${link('checkout')}">${t('Go to checkout')}</a>`}</div>`
      : `<p>${t('Nothing in here yet.')}</p><a class="btn" href="${link('shop')}">${t('Find something you like')}</a>`;
  }
  async function pay(btn) {
    const err = $('#cart .err'), wanted = cart.reduce((s, l) => s + l.qty, 0), mine = visit;
    btn.disabled = true; btn.textContent = t('Opening checkout…'); err.textContent = '';
    try {
      const done = await shop.checkout(cart);
      if (mine !== visit || !btn.isConnected) return;
      if (done.count < wanted) {
        err.textContent = t('Only {some} of your {all} pieces can be ordered right now. Lower the amounts and try again.', { some: done.count, all: wanted });
      } else { store('localStorage', SENT, done.id); location.assign(done.url); return; }
    } catch (e) { console.error(e); err.textContent = t('Checkout could not open just now. Your cart is saved, so please try again in a minute.'); }
    btn.disabled = false; btn.textContent = t('Go to secure checkout');
  }
  on('#cart', 'click', e => {
    const b = e.target.closest('button'); if (!b) return; if (b.id === 'pay') return void pay(b); const { i, d } = b.dataset;
    if (d) cart[i].qty = Math.min(20, cart[i].qty + +d);
    if (!d || cart[i].qty < 1) cart.splice(i, 1);
    saveCart(); drawCart();
    ($(`#cart [data-i="${i}"]${d ? `[data-d="${d}"]` : ''}`) || $('#main')).focus();
  });
  function drawCheckout() {
    $('#summary').innerHTML = `<h2>${t('Your order')}</h2>${cart.map(l => { const p = byKey(l.id); return `<p><span>${l.qty} × ${esc(p.name)}, ${label(l)}</span><span>${money(variantOf(l).price * l.qty)}</span></p>`; }).join('')}<div class="sum">${sums()}</div>`;
  }

  /* Forms: check, remember an unfinished draft, never send */
  function valid(form) {
    const bad = [...form.elements].filter(f => { const no = f.willValidate && (!f.checkValidity() || (f.required && f.type !== 'checkbox' && !f.value.trim())); f.toggleAttribute?.('aria-invalid', false); if (no) f.setAttribute('aria-invalid', 'true'); return no; });
    const label = bad[0]?.labels[0], text = label && label.firstChild.textContent.trim();
    form.querySelector('.err').textContent = !bad.length ? '' : bad[0].type === 'checkbox' ? t('Before you go on, please confirm the permission box.') : bad[0].type === 'email' && bad[0].value ? t('That email address looks incomplete.') : t('Please check this field: {field}', { field: text });
    bad[0]?.focus(); return !bad.length;
  }
  fill('#c-colors', Object.entries(colors).map(([k, c]) => `<label for="cc-${k}"><input type="checkbox" id="cc-${k}" data-color="${esc(t(c.name))}" style="--s:${c.hex}">${esc(t(c.name))}</label>`).join(''));
  for (const form of $$('form[data-draft]')) {
    const key = 'taz3d-draft-' + form.dataset.draft, fields = () => [...form.elements].filter(f => f.id && f.type !== 'file' && f.id !== 'c-ok');
    const old = store('sessionStorage', key) || {};
    for (const f of fields()) if (f.id in old) f.type === 'checkbox' ? f.checked = old[f.id] : f.value = old[f.id];
    for (const f of fields()) if (f.selectedIndex === -1) f.selectedIndex = 0; // chosen in the other language
    form.addEventListener('input', () => store('sessionStorage', key, Object.fromEntries(fields().map(f => [f.id, f.type === 'checkbox' ? f.checked : f.value]))));
  }
  on('#c-files', 'change', e => { $('#c-list').innerHTML = [...e.target.files].map(f => `<li>${esc(f.name)}</li>`).join(''); needOk(); });
  on('#customForm', 'submit', e => {
    e.preventDefault(); const form = e.target; if (!valid(form)) return;
    const rows = [...form.elements].filter(f => f.name && f.value.trim()).map(f => [t(f.name), f.value]);
    const cols = $$('#c-colors :checked').map(c => c.dataset.color), files = [...$('#c-files').files].map(f => f.name);
    if (cols.length) rows.splice(3, 0, [t('Colours'), cols.join(', ')]); if (files.length) rows.push([t('Files'), files.join(', ')]);
    if (ask) rows.unshift([t('Piece'), askText()]);
    const done = $('#customDone');
    done.innerHTML = `<h2>${t('Here is your request')}</h2><p>${t('This is a preview, so it has not been sent to anyone. In the live shop it would go to the Taz3D inbox.')}</p><dl>${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><button class="btn line" type="button">${t('Go back and edit')}</button>`;
    form.hidden = true; done.hidden = false; done.focus(); done.scrollIntoView();
    done.querySelector('button').onclick = () => { done.hidden = true; form.hidden = false; $('#c-idea').focus(); };
  });
  on('#payForm', 'submit', e => {
    e.preventDefault(); if (!valid(e.target)) return;
    e.target.reset(); store('sessionStorage', 'taz3d-draft-checkout', null); cart = []; saveCart(); location.assign(link('thanks'));
  });

  /* Asking about a shop piece: the custom form opens with that piece filled in.
     Kept as { id, variant, qty, lang, idea }, where idea is the sentence we wrote, so that we never replace the customer's own. */
  let ask = null;
  const KIND = [['Vases and planters', 'Vase or planter'], ['Lamps', 'Lamp'], ['Sculpture', 'A sculpture'], ['Wall art', 'Wall art or sign'], ['Desk pieces', 'Desk piece']];
  const askNotes = () => variantOf(ask).picks.map((name, i) => { const note = byKey(ask.id).options[i].values.find(v => v.name === name)?.note; return note ? `${name} (${note})` : name; }).join(', ');
  const askText = () => [byKey(ask.id).name, askNotes()].filter(Boolean).join(', ');
  function askSize() {
    // '24 × 24 cm' or '16 cm tall' say how big the piece is. 'fits a 9 cm pot' does not.
    const p = byKey(ask.id), i = p.options.findIndex(o => !o.colour), v = p.options[i]?.values.find(v => v.name === variantOf(ask).picks[i]);
    const n = Math.max(0, ...((v?.note || v?.name || '').match(/^\d[\d ×x]*(?=cm)/)?.[0].match(/\d+/g) || []).map(Number));
    return !n ? 'Not sure yet' : n <= 10 ? 'Up to 10 cm' : n <= 20 ? '10 to 20 cm' : n <= 40 ? '20 to 40 cm' : 'Bigger than 40 cm';
  }
  // The permission box is about artwork people send, so it is not needed when they only ask about our piece.
  const needOk = () => { const need = !ask || $('#c-files').files.length > 0; $('#okRow').hidden = !need; $('#c-ok').required = need; };
  function drawAsk() {
    const p = ask && byKey(ask.id), box = $('#askCard'); box.hidden = !ask; needOk();
    box.innerHTML = ask ? `<a class="shot${tone(p)}" ${tile(p)} href="${esc(link('product', p.id))}" aria-label="${esc(t('Back to {name}', { name: p.name }))}">${pic(variantOf(ask).img || p.img)}</a><div><h2>${esc(t('Asking about the {name}', { name: p.name }))}</h2><p>${esc(askNotes())}</p><button type="button" class="x">${t('Ask about something else instead')}</button></div>` : '';
  }
  async function openAsk() {
    const next = store('sessionStorage', ASK), mine = visit, p = typeof next?.id === 'string' && byKey(next.id);
    ask = null; drawAsk(); if (!p) return;
    const ok = p.variants || await shop.details(p).catch(e => { console.error(e); });
    if (mine !== visit || !ok || !variantOf(next)) return;
    ask = next;
    const idea = $('#c-idea'), form = $('#customForm');
    if (ask.fresh || ask.lang !== lang) {
      const ours = !idea.value.trim() || idea.value.trim() === ask.idea?.trim(), picks = variantOf(ask).picks;
      $('#c-kind').value = t(KIND.find(([c]) => t(c) === p.cat)?.[1] || 'Something else'); $('#c-size').value = t(askSize()); if (ask.fresh) $('#c-qty').value = ask.qty;
      for (const c of $$('#c-colors input')) c.checked = picks.includes(c.dataset.color);
      const text = t('I am interested in the {piece}.', { piece: askText() }) + ' ';
      if (ours) idea.value = text;
      const { fresh, ...rest } = ask; ask = { ...rest, lang, idea: text }; store('sessionStorage', ASK, ask);
      form.dispatchEvent(new Event('input')); drawAsk();
      if (fresh) { $('#customDone').hidden = true; form.hidden = false; $('#askCard').scrollIntoView(); idea.focus({ preventScroll: true }); idea.setSelectionRange(idea.value.length, idea.value.length); }
    } else drawAsk();
  }
  on('#askCard', 'click', e => {
    if (!e.target.closest('button')) return;
    const idea = $('#c-idea'); if (idea.value.trim() === ask.idea.trim()) idea.value = '';
    ask = null; store('sessionStorage', ASK, null); drawAsk(); $('#customForm').dispatchEvent(new Event('input')); $('#c-kind').focus();
  });

  let toastTimer;
  function toast(text, link, href) {
    const t = $('#toast'); t.innerHTML = `<span>${text}</span><a href="${href}">${link}</a>`; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 6000);
  }

  const retry = () => toast(t('The shop could not load just now.'), t('Reload'), location.pathname + location.search);

  /* Built pages live at /shop/lamps/ and /product/gyroid/. Unbuilt, they live at #shop-lamps and #product-gyroid. */
  function address() {
    const at = built ? location.pathname.slice(home.length) : location.hash.slice(1);
    let h = at; try { h = decodeURIComponent(at); } catch { /* keep it as typed */ }
    const [view, ...rest] = h.split(built ? '/' : '-'); return [view, built ? rest[0] || '' : rest.join('-')];
  }
  const show = el => { for (const v of $$('.view')) v.hidden = v !== el; };
  let first = true;
  // The host's own 404 page passes on the address that was asked for (see lang.js).
  const asked = new URLSearchParams(location.search).get('at');
  if (page.dataset.lost !== undefined && asked?.startsWith(home)) history.replaceState(null, '', asked);
  function route() {
    let [view, rest] = address(), product;
    if (!built && location.hash === '#main') return;
    if (built) {
      view = view === '' || view === 'index.html' ? 'home' : view;
      const lost = $('[data-view="missing"]'); // only on 404.html, which also serves pieces added since the last build
      const known = view === 'product' ? byId(rest) : view === 'shop' && (!rest || categories.some(c => slug(c) === rest));
      if (lost && !known) { show(lost); if (down) retry(); return; }
      if (view === 'checkout' && !cart.length) return location.replace(link('cart'));
      if (down && view !== 'cart') return retry(); // the page as built stays up
    }
    if (view === 'product' && !(product = byId(rest))) {
      if (built) { $('#product .price').textContent = t('No longer in the shop'); $('#product .btn').textContent = t('Not available'); return; }
      view = 'shop';
    }
    if ((view === 'checkout' || view === 'thanks') && (live || (view === 'checkout' && !cart.length))) view = 'cart';
    let el = $(`[data-view="${/^[a-z]+$/.test(view) && view !== 'missing' ? view : 'home'}"]`); if (!el) el = $('[data-view="home"]'); view = el.dataset.view;
    viewer?.stop(); viewer = null; visit++; if (view !== 'product') fill('#product', ''); $('#toast').hidden = true;
    show(el);
    if (view === 'shop') { cat = categories.find(c => slug(c) === rest) || ''; drawShop(); }
    if (product) drawProduct(product);
    if (view === 'cart') openCart();
    if (view === 'checkout') drawCheckout();
    document.title = parts.meta(view, { product, cat: view === 'shop' ? cat : '' }).title;
    for (const a of $$('header nav a')) a.toggleAttribute('aria-current', a.getAttribute('href') === link(product ? 'shop' : view));
    if (!first) { scrollTo(0, 0); $('#main').focus({ preventScroll: true }); } first = false;
    if (view === 'custom') openAsk(); // after the scroll to the top, because it may move to the form
  }
  $('#skip').addEventListener('click', e => { e.preventDefault(); $('#main').focus(); });

  if (!(built && down)) { fill('#featured', parts.featured()); fill('#kinds', parts.kinds()); fill('#footcats', parts.footcats()); }
  $('.notice').hidden = live;
  if (down && !built) fill('#featured', `<p>${t('The shop could not load just now. Please reload the page in a minute.')}</p>`);
  if (!built) addEventListener('hashchange', route); showCount(); route();
  if (live && !down) {
    // After a paid order, start with an empty cart. Coming back unpaid keeps it.
    const settle = async () => {
      const id = store('localStorage', SENT); if (!id) return;
      if (await shop.paid(id).catch(() => false)) { cart = []; saveCart(); if ($('[data-view="cart"]')?.hidden === false) drawCart(); }
    };
    addEventListener('pageshow', e => { if (e.persisted) { if ($('[data-view="cart"]')?.hidden === false) drawCart(); settle(); } }); settle();
  }
})();
