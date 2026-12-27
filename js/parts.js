/* Links, page titles and the markup for products. The browser (js/app.js) and the page builder
   (tools/build.js) both use this file, so what Google reads and what customers see stay the same.
   `root` is '/' on the built site, where pages live at /product/gyroid/ and /en/product/gyroid/. It is undefined when
   index.html is opened unbuilt, where they live at #product-gyroid. */
window.makeParts = (shop, root, lang) => {
  const { name: SITE, area } = window.TAZ.site, t = window.makeText(lang);
  const { live, products, categories, currency } = shop;
  const built = root !== undefined, home = built && root + window.langFolder(lang);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const money = n => new Intl.NumberFormat(lang, { style: 'currency', currency, minimumFractionDigits: n % 1 ? undefined : 0 }).format(n);
  const slug = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, '-');
  const link = (view, rest = '') => built ? home + (view === 'home' ? '' : [view, rest].filter(Boolean).map(s => encodeURIComponent(s) + '/').join(''))
    : '#' + view + (rest && '-' + rest);
  const file = src => /^https:/.test(src) ? src : (root ?? '') + src;
  const pic = (src, alt = '', more = '') => src ? `<img src="${esc(file(src))}" alt="${esc(alt)}"${more}>` : '';
  const BIG = ' width="1000" height="1000" loading="lazy"';
  const tile = p => `style="--c:${p.bg}"`, tone = p => (p.glow ? ' glow' : '') + (live ? ' photo' : '') + (['#fff3e0', '#ff4b2e'].includes(p.bg) ? ' light' : '');

  const card = p => `<a class="card" href="${esc(link('product', p.id))}"><div class="pic${tone(p)}" ${tile(p)}>${pic(p.img, '', BIG)}</div><div><h3>${esc(p.name)}<small>${esc(p.cat)}</small></h3><span>${p.available ? p.from ? t('From {price}', { price: money(p.price) }) : money(p.price) : t('Sold out')}</span></div></a>`;
  const featured = () => products.filter(p => p.featured).map(card).join('');
  const kinds = () => categories.map(c => { const p = products.filter(p => p.cat === c).at(-1); return `<a class="${tone(p)}" ${tile(p)} href="${esc(link('shop', slug(c)))}">${esc(c)}${pic(p.img, '', BIG)}</a>`; }).join('');
  const footcats = () => categories.map(c => `<a href="${esc(link('shop', slug(c)))}">${esc(c)}</a>`).join('');
  const chips = cat => ['', ...categories].map(c => `<a href="${esc(link('shop', c && slug(c)))}"${c === cat ? ' aria-current="true"' : ''}>${esc(c || t('Everything'))}</a>`).join('');
  const count = n => t(n === 1 ? '{n} piece' : '{n} pieces', { n });
  const heading = cat => cat ? t('3D printed {cat}', { cat: cat.toLowerCase(), Cat: cat }) : t('All pieces');

  /* A product and the choices it opens with. The button stays off until app.js takes over. */
  const variantKey = v => v.id.startsWith('gid:') ? v.id.split('/').pop() : v.id.split('/').slice(1).join('-');
  const opening = (p, key) => p.variants.find(v => key && variantKey(v) === key) || p.variants.find(v => v.available) || p.variants[0];
  const priceText = v => v ? v.available ? money(v.price) : t('{price}, sold out', { price: money(v.price) }) : t('Not made in this combination');
  function product(p, start = opening(p)) {
    const group = (o, i) => `<fieldset class="opts"><legend>${esc(o.name)}${o.colour ? `: <span data-name="${i}">${esc(start.picks[i])}</span>` : ''}</legend><div>${o.values.map(v => {
      const input = `<input type="radio" name="o${i}" value="${esc(v.name)}" ${v.name === start.picks[i] ? 'checked' : ''}`;
      return o.colour ? `<label class="sw">${input} aria-label="${esc(v.name)}"><i style="--s:${v.hex}"></i></label>` : `<label class="sz">${input}><span>${esc(v.name)}${v.note ? `<small>${esc(v.note)}</small>` : ''}</span></label>`;
    }).join('')}</div></fieldset>`;
    const facts = [p.detail && `<div><dt>${t('Details')}</dt><dd>${esc(p.detail)}</dd></div>`, p.material && `<div><dt>${t('Material')}</dt><dd>${esc(p.material)}. <a href="${link('about')}">${t('About our plastics')}</a></dd></div>`].filter(Boolean).join('');
    return `<div class="band item">
      <a class="back" href="${esc(link('shop', slug(p.cat)))}">${esc(t('Back to {cat}', { cat: p.cat.toLowerCase() }))}</a>
      <div class="shot${tone(p)}" ${tile(p)}>${pic(start.img || p.img, p.name, ' width="1000" height="1000"')}<canvas hidden tabindex="0" role="img" aria-label="${esc(t('{name} in 3D. Use the left and right arrow keys to turn it.', { name: p.name }))}"></canvas><p hidden>${t('Drag to turn it around')}</p></div>
      <form><h1>${esc(p.name)}</h1><p class="price" role="status">${priceText(start)}</p><p class="blurb">${esc(p.blurb)}</p>
        ${p.options.map(group).join('')}
        <div class="buy"><div class="qty"><button type="button" data-d="-1" aria-label="${t('One fewer')}">−</button><output>1</output><button type="button" data-d="1" aria-label="${t('One more')}">+</button></div><button class="btn" disabled>${t('Add to cart')}</button></div>
        <dl class="facts">${facts}<div><dt>${t('Change it')}</dt><dd>${t('Need another size or colour?')} <a href="${link('custom')}">${t('Ask for a custom version')}</a>.</dd></div></dl>
      </form></div>
      <div class="band"><h2>${t('You might also like')}</h2><div class="grid">${products.filter(o => o !== p).sort((a, b) => (b.cat === p.cat) - (a.cat === p.cat)).slice(0, 3).map(card).join('')}</div></div>`;
  }

  /* The title and description Google shows for each page. Site-wide wording lives here. */
  const where = area ? t(' in {area}', { area }) : '';
  const short = s => { s = s.replace(/\s+/g, ' ').trim(); return s.length <= 155 ? s : s.slice(0, 154).replace(/\s+\S*$/, '') + '…'; };
  function meta(view, { product: p, cat } = {}) {
    if (p) return { title: `${p.name} | ${heading(p.cat)} | ${SITE}`, desc: short(p.blurb || t('{name}, a 3D printed piece from {site}.', { name: p.name, site: SITE })) };
    if (view === 'shop' && cat) return { title: `${heading(cat)} | ${SITE}`, desc: short(t('Shop {heading} from {site}: {names}.', { heading: heading(cat), site: SITE, names: products.filter(o => o.cat === cat).map(o => o.name).join(', ') })) };
    const [title, desc] = {
      home: ['3D printed art and custom pieces{where}', '3D printed vases, lamps, sculpture and wall art{where}, plus custom pieces made from your own idea.'],
      shop: ['Shop 3D printed art', 'Browse every 3D printed piece from {site}, by kind, colour and size.'],
      custom: ['Custom 3D printed art{where}', 'Send a sketch, photo or idea and get a quote for a custom 3D printed piece{where}: pets, gifts, props, signs and more.'],
      about: ['How our 3D printed art is made', 'How {site} pieces are printed layer by layer, and what PLA and PETG are good for.'],
      help: ['Shipping, care and returns', 'Answers about {site} orders: printing time, shipping, cleaning a 3D print and returns.'],
      cart: ['Your cart', ''], checkout: ['Checkout', ''], thanks: ['Order placed', ''], missing: ['Page not found', '']
    }[view];
    const put = { where, site: SITE };
    return { title: `${t(title, put)} | ${SITE}`, desc: desc && t(desc, put) };
  }
  return { t, home, built, esc, money, slug, link, file, pic, tile, tone, card, featured, kinds, footcats, chips, count, heading, variantKey, opening, priceText, product, meta };
};
