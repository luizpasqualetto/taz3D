// Pages, cart and forms. No build step and no dependencies.
{
  const { products, colors, categories, shipping, currency } = window.TAZ;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const money = n => new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: n % 1 ? 2 : 0 }).format(n);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const store = (area, key, val) => { try { if (val === undefined) return JSON.parse(window[area].getItem(key)); val === null ? window[area].removeItem(key) : window[area].setItem(key, JSON.stringify(val)); } catch { return null; } };
  const slug = s => s.toLowerCase().replace(/[^a-z]+/g, '-');
  const byId = id => products.find(p => p.id === id);
  const priceOf = (p, size) => Math.round(p.price * p.sizes[size][2]);
  const tile = p => `style="--c:${p.bg}"`, tone = p => (p.glow ? ' glow' : '') + (['#fff3e0', '#ff4b2e'].includes(p.bg) ? ' light' : '');
  const HOME_TITLE = document.title;

  /* Cart: [{ id, color, size, qty }] */
  let cart = (store('localStorage', 'taz3d-cart') || []).filter(l => byId(l.id)?.sizes[l.size] && colors[l.color] && l.qty > 0);
  const totals = () => cart.reduce((s, l) => s + priceOf(byId(l.id), l.size) * l.qty, 0);
  function saveCart() { store('localStorage', 'taz3d-cart', cart); $('#count').textContent = cart.reduce((s, l) => s + l.qty, 0); }

  const card = p => `<a class="card" href="#product-${p.id}"><div class="pic${tone(p)}" ${tile(p)}><img src="img/${p.id}.webp" width="1000" height="1000" loading="lazy" alt=""></div><div><h3>${p.name}<small>${p.cat}</small></h3><span>${p.sizes.length > 1 ? 'From ' : ''}${money(p.price)}</span></div></a>`;

  /* Shop */
  let cat = '';
  function drawShop() {
    const q = $('#search').value.trim().toLowerCase(), sort = $('#sort').value;
    const list = products.filter(p => (!cat || p.cat === cat) && (!q || [p.name, p.cat, p.blurb, p.material, ...p.colors.map(c => colors[c].name)].join(' ').toLowerCase().includes(q)));
    if (sort) list.sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : (a.price - b.price) * (sort === 'low' ? 1 : -1));
    $('#cats').innerHTML = ['', ...categories].map(c => `<button type="button" data-cat="${c}" aria-pressed="${c === cat}">${c || 'Everything'}</button>`).join('');
    $('#found').textContent = list.length ? `${list.length} ${list.length === 1 ? 'piece' : 'pieces'}` : 'Nothing matches that. Try another word, or ask for it as custom art.';
    $('#list').innerHTML = list.map(card).join('');
  }
  $('#cats').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const c = b.dataset.cat; location.hash = c ? 'shop-' + slug(c) : 'shop'; });
  $('#search').addEventListener('input', drawShop); $('#sort').addEventListener('change', drawShop);

  /* Product page */
  let viewer = null, visit = 0;
  function drawProduct(p) {
    const pick = { color: p.colors[0], size: 0, qty: 1 }, mine = ++visit;
    $('#product').innerHTML = `<div class="band item">
      <a class="back" href="#shop-${slug(p.cat)}">Back to ${p.cat.toLowerCase()}</a>
      <div class="shot${tone(p)}" ${tile(p)}><img src="img/${p.id}.webp" width="1000" height="1000" alt="${p.name} in ${colors[pick.color].name}"><canvas hidden tabindex="0" role="img" aria-label="${p.name} in 3D. Use the left and right arrow keys to turn it."></canvas><p hidden>Drag to turn it around</p></div>
      <form><h1>${p.name}</h1><p class="price"></p><p>${p.blurb}</p>
        <fieldset class="opts"><legend>Colour: <span id="colorName"></span></legend><div>${p.colors.map((c, i) => `<label class="sw"><input type="radio" name="color" value="${c}" aria-label="${colors[c].name}" ${i ? '' : 'checked'}><i style="--s:${colors[c].hex}"></i></label>`).join('')}</div></fieldset>
        <fieldset class="opts"><legend>Size</legend><div>${p.sizes.map((s, i) => `<label class="sz"><input type="radio" name="size" value="${i}" ${i ? '' : 'checked'}><span>${s[0]}<small>${s[1]}</small></span></label>`).join('')}</div></fieldset>
        <div class="buy"><div class="qty"><button type="button" data-d="-1" aria-label="One fewer">−</button><output>1</output><button type="button" data-d="1" aria-label="One more">+</button></div><button class="btn">Add to cart</button></div>
        <dl class="facts"><div><dt>Details</dt><dd>${p.detail}</dd></div><div><dt>Material</dt><dd>${p.material}. <a href="#about">About our plastics</a></dd></div><div><dt>Change it</dt><dd>Need another size or colour? <a href="#custom">Ask for a custom version</a>.</dd></div></dl>
      </form></div>
      <div class="band"><h2>You might also like</h2><div class="grid">${products.filter(o => o !== p).sort((a, b) => (b.cat === p.cat) - (a.cat === p.cat)).slice(0, 3).map(card).join('')}</div></div>`;
    const form = $('#product form'), show = () => { form.querySelector('.price').textContent = money(priceOf(p, pick.size)); $('#colorName').textContent = colors[pick.color].name; form.querySelector('output').textContent = pick.qty; };
    show();
    form.addEventListener('change', e => { const { name, value } = e.target; if (name === 'size') pick.size = +value; if (name === 'color') { pick.color = value; viewer?.color(colors[value].hex); } show(); });
    form.addEventListener('click', e => { const d = e.target.dataset.d; if (d) { pick.qty = Math.min(20, Math.max(1, pick.qty + +d)); show(); } });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const same = cart.find(l => l.id === p.id && l.color === pick.color && l.size === pick.size);
      same ? same.qty += pick.qty : cart.push({ id: p.id, ...pick }); saveCart();
      toast(`${p.name} added to your cart.`, 'View cart', '#cart');
    });
    // The 3D view loads on top of the still picture, which stays if 3D is unavailable.
    const shot = $('#product .shot'), canvas = shot.querySelector('canvas');
    import(new URL('js/viewer.js', document.baseURI).href).then(m => {
      if (mine !== visit) return;
      canvas.hidden = false;
      viewer = m.view(canvas, p.id, colors[pick.color].hex);
      shot.querySelector('img').hidden = true; shot.querySelector('p').hidden = false;
    }).catch(() => { canvas.hidden = true; });
  }

  /* Cart and checkout */
  const sums = () => `<div><span>Pieces</span><span>${money(totals())}</span></div><div><span>Shipping (sample rate)</span><span>${money(shipping)}</span></div><div class="total"><span>Total</span><span>${money(totals() + shipping)}</span></div>`;
  function drawCart() {
    $('#cart').innerHTML = cart.length ? cart.map((l, i) => { const p = byId(l.id); return `<div class="line-item"><a class="shot${tone(p)}" ${tile(p)} href="#product-${p.id}" aria-label="${p.name}"><img src="img/${p.id}.webp" alt=""></a><div><h3>${p.name}</h3><p>${colors[l.color].name}, ${p.sizes[l.size][0].toLowerCase()}</p><button class="x" data-i="${i}" data-x aria-label="Remove ${p.name}">Remove</button></div><div class="qty"><button data-i="${i}" data-d="-1" aria-label="One fewer ${p.name}">−</button><output>${l.qty}</output><button data-i="${i}" data-d="1" aria-label="One more ${p.name}">+</button></div><b>${money(priceOf(p, l.size) * l.qty)}</b></div>`; }).join('') + `<div class="sum">${sums()}<a class="btn" href="#checkout">Go to checkout</a></div>`
      : '<p>Nothing in here yet.</p><a class="btn" href="#shop">Find something you like</a>';
  }
  $('#cart').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const { i, d } = b.dataset;
    if (d) cart[i].qty = Math.min(20, cart[i].qty + +d);
    if (!d || cart[i].qty < 1) cart.splice(i, 1);
    saveCart(); drawCart();
    ($(`#cart [data-i="${i}"]${d ? `[data-d="${d}"]` : ''}`) || $('#main')).focus();
  });
  function drawCheckout() {
    $('#summary').innerHTML = `<h2>Your order</h2>${cart.map(l => { const p = byId(l.id); return `<p><span>${l.qty} × ${p.name}, ${colors[l.color].name}, ${p.sizes[l.size][0].toLowerCase()}</span><span>${money(priceOf(p, l.size) * l.qty)}</span></p>`; }).join('')}<div class="sum">${sums()}</div>`;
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
    const h = location.hash.slice(1);
    if (h === 'main') return;
    let [view, ...rest] = h.split('-'); rest = rest.join('-'); let product;
    if (view === 'product' && !(product = byId(rest))) view = 'shop';
    if (view === 'checkout' && !cart.length) view = 'cart';
    let el = $(`[data-view="${/^[a-z]+$/.test(view) ? view : 'home'}"]`); if (!el) el = $('[data-view="home"]'); view = el.dataset.view;
    viewer?.stop(); viewer = null; visit++; if (view !== 'product') $('#product').innerHTML = ''; $('#toast').hidden = true;
    for (const v of $$('.view')) v.hidden = v !== el;
    if (view === 'shop') { cat = categories.find(c => slug(c) === rest) || ''; drawShop(); }
    if (product) drawProduct(product);
    if (view === 'cart') drawCart();
    if (view === 'checkout') drawCheckout();
    document.title = view === 'home' ? HOME_TITLE : `${product ? product.name : el.dataset.title} | Taz3D`;
    for (const a of $$('header nav a')) a.toggleAttribute('aria-current', a.hash === '#' + (product ? 'shop' : view));
    if (!first) { scrollTo(0, 0); $('#main').focus({ preventScroll: true }); } first = false;
  }
  $('#skip').addEventListener('click', e => { e.preventDefault(); $('#main').focus(); });

  $('#featured').innerHTML = products.filter(p => p.featured).map(card).join('');
  $('#kinds').innerHTML = categories.map(c => { const p = products.filter(p => p.cat === c).at(-1); return `<a class="${tone(p)}" ${tile(p)} href="#shop-${slug(c)}">${c}<img src="img/${p.id}.webp" width="1000" height="1000" loading="lazy" alt=""></a>`; }).join('');
  $('#footcats').innerHTML = categories.map(c => `<a href="#shop-${slug(c)}">${c}</a>`).join('');
  addEventListener('hashchange', route); saveCart(); route();
}
