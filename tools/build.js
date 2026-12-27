// Makes the real site in dist/: one complete page per product, category and section in each
// language, plus sitemap.xml, robots.txt and 404.html. Usage: node tools/build.js. Needs Node 20+, nothing to install.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const base = path.join(__dirname, '..'), out = path.join(base, 'dist');
globalThis.window = globalThis;
for (const f of ['lang', 'text', 'catalog', 'shop', 'parts']) require(`../js/${f}.js`);

(async () => {
  const { site } = window.TAZ;
  const home = site.url ? new URL(site.url.replace(/\/*$/, '/')) : null;
  if (home && home.protocol !== 'https:') throw new Error('catalog.js: site.url must start with https://');
  const root = home?.pathname || '/', langs = window.TAZ_LANGS;
  const missing = new Set(); window.missingText = text => missing.add(text);
  const full = href => new URL(href, home || 'https://address-not-set.invalid/').href;
  const source = fs.readFileSync(path.join(base, 'index.html'), 'utf8').replace(/\r\n/g, '\n');
  const urls = [], files = new Map();
  let open;

  // Each language is prepared first, so that every page can point to its twin in the other one.
  const sites = [];
  for (const lang of langs) sites.push(await prepare(lang));
  for (const one of sites) build(one);
  if (missing.size) throw new Error(`js/text.js has no translation for:\n${[...missing].map(m => `  ${m}`).join('\n')}`);

  async function prepare(lang) {
    const shop = await window.openShop(lang);
    // Stopping here keeps the last good version of the site online.
    if (!shop.products.length) throw new Error('Shopify returned no products. Are they active and published to the Online Store?');
    for (const p of shop.products) if (!await shop.details(p)) throw new Error(`Shopify returned no details for ${p.id}`);
    // Sample products must never reach Google.
    open = !!home && shop.live;
    const parts = window.makeParts(shop, root, lang), { link, slug } = parts;
    // Where each page lives, under a name that is the same in every language. A category is named after its first product.
    const catKey = c => 'cat ' + shop.products.find(p => p.cat === c).key;
    const to = new Map([['home', link('home')], ...['shop', 'custom', 'about', 'help', 'cart', 'checkout', 'thanks'].map(v => [v, link(v)]),
      ...shop.categories.map(c => [catKey(c), link('shop', slug(c))]), ...shop.products.map(p => [p.key, link('product', p.id)])]);
    return { lang, shop, parts, catKey, to };
  }

  function build({ lang, shop, parts, catKey, to: places }) {
    const { t, esc, link, slug } = parts;
    const say = text => text.replace(/\S.*\S|\S/s, x => /\p{L}/u.test(x) ? t(x) : x);

    /* The parts of index.html that every page shares, in this language */
    const [top, ...rest] = source.split('<body>');
    const body = rest.join('<body>').replace(/>([^<>]+)</g, (_, text) => `>${say(text)}<`)
      .replace(/ (alt|placeholder|aria-label)="([^"]+)"/g, (_, name, text) => ` ${name}="${say(text)}"`);
    const template = (top + '<body>' + body)
      .replace(/<meta name="(claude:search|robots|description)"[^>]*>\n/g, '').replace(/<!-- Taken out by [^>]*-->\n/, '')
      .replace(/<html lang="[^"]*"/, () => `<html lang="${lang}" data-root="${esc(root)}"`)
      .replace(/(src|href)="(?=(?:img|css|js)\/)/g, (_, a) => `${a}="${root}`)
      .replace(/href="#(home|shop|custom|about|help|cart)"/g, (_, v) => `href="${link(v)}"`)
      .replace(/<script type="importmap">(.*?)<\/script>/s, (_, map) => `<script type="importmap">${map.replace('./js/', root + 'js/')}</script>`)
      .replace('<span id="footcats"></span>', () => `<span id="footcats">${parts.footcats()}</span>`)
      .replace(/<p class="notice"/, shop.live ? '<p class="notice" hidden' : '$&');
    const hash = crypto.createHash('sha256').update(template.match(/<script type="importmap">(.*?)<\/script>/s)[1]).digest('base64');
    const shell = template.replace(/'sha256-[^']+'/, () => `'sha256-${hash}'`);

    function page(key, { view, product, cat, sections = [view], index = true, image, data = [], fill = {} }) {
      const to = places.get(key), lost = view === 'missing', dest = lost ? link('home') + '404.html' : to;
      const { title, desc } = parts.meta(view, { product, cat }), url = full(dest), seen = index && open;
      // Pages in the other language, itself included. Only complete sets are announced to Google.
      const found = lost ? [] : sites.map(x => ({ lang: x.lang, to: x.to.get(key) })), twins = found.every(x => x.to) ? found : [];
      const other = l => (twins.find(x => x.lang === l) || { to: sites.find(x => x.lang === l).to.get(product || cat || lost ? 'shop' : 'home') }).to;
      const pict = image || { src: full(root + 'img/share.jpg'), width: 1200, height: 630 };
      const head = [
        `<title>${esc(title)}</title>`,
        desc && `<meta name="description" content="${esc(desc)}">`,
        !seen && '<meta name="robots" content="noindex">',
        ...(index ? [
          home && `<link rel="canonical" href="${esc(url)}">`,
          ...(home ? twins.flatMap(x => [x.lang, ...(x.lang === 'en' ? ['x-default'] : [])].map(l => `<link rel="alternate" hreflang="${l}" href="${esc(full(x.to))}">`)) : []),
          `<meta property="og:locale" content="${{ en: 'en_US' }[lang] || lang.replace('-', '_')}">`,
          `<meta property="og:site_name" content="${esc(site.name)}">`, `<meta property="og:type" content="${product ? 'product' : 'website'}">`,
          `<meta property="og:title" content="${esc(title)}">`, `<meta property="og:description" content="${esc(desc)}">`,
          // Links in shared previews and in the price details must be complete, so they wait for the address.
          home && `<meta property="og:url" content="${esc(url)}">`, home && `<meta property="og:image" content="${esc(pict.src)}">`,
          home && pict.width && `<meta property="og:image:width" content="${pict.width}">\n<meta property="og:image:height" content="${pict.height}">`,
          '<meta name="twitter:card" content="summary_large_image">',
          ...(home ? data : []).map(d => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...d }).replace(/</g, '\\u003c')}</script>`)
        ] : [])
      ].filter(Boolean).join('\n');
      const flip = lost ? ' data-lost' : ` data-alt="${esc(other(langs.find(l => l !== lang)))}"`;
      let html = shell.replace(/<html [^>]*/, tag => tag + flip)
        .replace(/href="\?lang=\w+" lang="([^"]+)"/g, (_, l) => `href="${esc(l === lang && !lost ? to : other(l))}" lang="${l}"${l === lang ? ' aria-current="true"' : ''}`)
        .replace(/<title>.*?<\/title>/, () => head)
        .replace(/<section class="view[^"]*" data-view="(\w+)".*?<\/section>\n*/gs, (all, v) => !sections.includes(v) ? '' : v === view && view !== 'missing' ? all.replace(' hidden>', '>') : all);
      for (const [id, inner] of Object.entries(fill)) {
        const next = html.replace(new RegExp(`(<(\\w+)[^>]* id="${id}"[^>]*>)(</\\2>)`), (_, a, tag, b) => a + inner + b);
        if (next === html) throw new Error(`index.html has no empty #${id}`); html = next;
      }
      if (cat) html = html.replace(`<h1>${t('All pieces')}</h1>`, () => `<h1>${esc(parts.heading(cat))}</h1>`);
      const file = path.join(out, ...dest.slice(root.length).split('/').map(decodeURIComponent), lost ? '' : 'index.html');
      if (!file.startsWith(out + path.sep) || files.has(file)) throw new Error(`Unsafe or repeated page address: ${dest}`);
      files.set(file, html);
      if (index) urls.push(url);
    }

    /* What Google reads for prices, stock and choices */
    const trail = steps => ({ '@type': 'BreadcrumbList', itemListElement: steps.map(([name, href], i) => ({ '@type': 'ListItem', position: i + 1, name, item: full(href) })) });
    const brand = { '@type': 'Brand', name: site.name };
    function details(p) {
      const page = full(link('product', p.id)), image = src => src ? full(parts.file(src)) : undefined;
      const about = { name: p.name, description: p.blurb || undefined, brand, category: p.cat, material: p.material };
      const offer = (v, url) => ({ '@type': 'Offer', url, price: v.price, priceCurrency: shop.currency, itemCondition: 'https://schema.org/NewCondition', availability: `https://schema.org/${v.available ? 'InStock' : 'OutOfStock'}` });
      if (p.variants.length === 1) return { '@type': 'Product', ...about, url: page, image: image(p.variants[0].img || p.img), sku: parts.variantKey(p.variants[0]), offers: offer(p.variants[0], page) };
      const kind = p.options.map(o => /^(colou?rs?|cor|cores)$/i.test(o.name) ? 'color' : /^(sizes?|tamanhos?)$/i.test(o.name) ? 'size' : /^(materials?|materiais)$/i.test(o.name) ? 'material' : null);
      return { '@type': 'ProductGroup', ...about, url: page, productGroupID: p.id, variesBy: kind.filter(Boolean).map(k => `https://schema.org/${k}`),
        hasVariant: p.variants.map(v => ({ '@type': 'Product', name: `${p.name}, ${v.picks.join(', ')}`, description: about.description, image: image(v.img || p.img), sku: `${p.id}-${parts.variantKey(v)}`,
          ...Object.fromEntries(kind.map((k, i) => [k, v.picks[i]]).filter(([k]) => k)), offers: offer(v, `${page}?variant=${encodeURIComponent(parts.variantKey(v))}`) })) };
    }

    page('home', { view: 'home', fill: { featured: parts.featured(), kinds: parts.kinds() }, data: [
      { '@type': 'WebSite', name: site.name, url: full(link('home')), inLanguage: lang },
      { '@type': 'OnlineStore', name: site.name, url: full(link('home')), logo: full(root + 'img/favicon-180.png'), address: { '@type': 'PostalAddress', ...site.address }, areaServed: { '@type': 'Country', name: site.sellsIn } }] });
    const list = (cat, key) => {
      const some = shop.products.filter(p => !cat || p.cat === cat);
      page(key, { view: 'shop', cat, fill: { cats: parts.chips(cat), found: parts.count(some.length), list: some.map(parts.card).join('') }, data: cat ? [trail([[t('Shop'), link('shop')], [cat, places.get(key)]])] : [] });
    };
    list('', 'shop');
    for (const c of shop.categories) list(c, catKey(c));
    for (const p of shop.products) page(p.key, { view: 'product', product: p, image: p.img && { src: full(parts.file(p.img)) }, fill: { product: parts.product(p) },
      data: [details(p), trail([[t('Shop'), link('shop')], [p.cat, link('shop', slug(p.cat))], [p.name, link('product', p.id)]])] });
    for (const view of ['custom', 'about', 'help']) page(view, { view });
    for (const view of ['cart', ...(shop.live ? [] : ['checkout', 'thanks'])]) page(view, { view, index: false });
    page('missing', { view: 'missing', sections: ['missing', 'shop', 'product'], index: false });
  }

  fs.rmSync(out, { recursive: true, force: true });
  for (const dir of ['css', 'img', 'js']) fs.cpSync(path.join(base, dir), path.join(out, dir), { recursive: true });
  for (const [file, html] of files) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, html); }

  // Pages closed to Google say so themselves (noindex), and it has to be able to read them to see that.
  fs.writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\n${open ? `\nSitemap: ${full(root + 'sitemap.xml')}\n` : ''}`);
  if (open) fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${u.replace(/&/g, '&amp;')}</loc></url>`).join('\n')}\n</urlset>\n`);
  console.log(`dist/ is ready: ${sites[0].shop.products.length} products in ${langs.length} languages, ${urls.length} pages for search.`);
  console.log(open ? `Open to Google at ${home.href}` : `Closed to Google until js/catalog.js has: ${[!home && 'site.url', !sites[0].shop.live && 'shopify'].filter(Boolean).join(' and ')}.`);
})().catch(e => { console.error(`Build stopped: ${e.message}`); process.exit(1); });
