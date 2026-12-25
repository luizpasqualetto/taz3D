// Makes the real site in dist/: one complete page per product, category and section, plus
// sitemap.xml, robots.txt and 404.html. Usage: node tools/build.js. Needs Node 20+, nothing to install.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const base = path.join(__dirname, '..'), out = path.join(base, 'dist');
globalThis.window = globalThis;
for (const f of ['catalog', 'shop', 'parts']) require(`../js/${f}.js`);

(async () => {
  const { TAZ } = window, { site } = TAZ;
  const home = site.url ? new URL(site.url.replace(/\/*$/, '/')) : null;
  if (home && home.protocol !== 'https:') throw new Error('catalog.js: site.url must start with https://');
  const root = home?.pathname || '/', shop = await window.openShop();
  // Stopping here keeps the last good version of the site online.
  if (!shop.products.length) throw new Error('Shopify returned no products. Are they active and published to the Online Store?');
  for (const p of shop.products) if (!await shop.details(p)) throw new Error(`Shopify returned no details for ${p.id}`);
  // Sample products must never reach Google.
  const open = !!home && shop.live;
  const parts = window.makeParts(shop, root), { esc, link, slug } = parts;
  const full = href => new URL(href, home || 'https://address-not-set.invalid/').href;

  /* The parts of index.html that every page shares */
  const template = fs.readFileSync(path.join(base, 'index.html'), 'utf8').replace(/\r\n/g, '\n')
    .replace(/<meta name="(claude:search|robots|description)"[^>]*>\n/g, '').replace(/<!-- Taken out by [^>]*-->\n/, '')
    .replace(/<html lang="[^"]*"/, () => `<html lang="${esc(site.lang)}" data-root="${esc(root)}"`)
    .replace(/(src|href)="(?=(?:img|css|js)\/)/g, (_, a) => `${a}="${root}`)
    .replace(/href="#(home|shop|custom|about|help|cart)"/g, (_, v) => `href="${link(v)}"`)
    .replace(/<script type="importmap">(.*?)<\/script>/s, (_, map) => `<script type="importmap">${map.replace('./js/', root + 'js/')}</script>`)
    .replace('<span id="footcats"></span>', () => `<span id="footcats">${parts.footcats()}</span>`)
    .replace(/<p class="notice"/, shop.live ? '<p class="notice" hidden' : '$&');
  const hash = crypto.createHash('sha256').update(template.match(/<script type="importmap">(.*?)<\/script>/s)[1]).digest('base64');
  const shell = template.replace(/'sha256-[^']+'/, () => `'sha256-${hash}'`);

  const urls = [];
  function page(to, { view, product, cat, sections = [view], index = true, image, data = [], fill = {} }) {
    const { title, desc } = parts.meta(view, { product, cat }), url = full(to), seen = index && open;
    const pict = image || { src: full(root + 'img/share.jpg'), width: 1200, height: 630 };
    const head = [
      `<title>${esc(title)}</title>`,
      desc && `<meta name="description" content="${esc(desc)}">`,
      !seen && '<meta name="robots" content="noindex">',
      ...(index ? [
        home && `<link rel="canonical" href="${esc(url)}">`,
        `<meta property="og:site_name" content="${esc(site.name)}">`, `<meta property="og:type" content="${product ? 'product' : 'website'}">`,
        `<meta property="og:title" content="${esc(title)}">`, `<meta property="og:description" content="${esc(desc)}">`,
        // Links in shared previews and in the price details must be complete, so they wait for the address.
        home && `<meta property="og:url" content="${esc(url)}">`, home && `<meta property="og:image" content="${esc(pict.src)}">`,
        home && pict.width && `<meta property="og:image:width" content="${pict.width}">\n<meta property="og:image:height" content="${pict.height}">`,
        '<meta name="twitter:card" content="summary_large_image">',
        ...(home ? data : []).map(d => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...d }).replace(/</g, '\\u003c')}</script>`)
      ] : [])
    ].filter(Boolean).join('\n');
    let html = shell.replace(/<title>.*?<\/title>/, () => head)
      .replace(/<section class="view[^"]*" data-view="(\w+)".*?<\/section>\n*/gs, (all, v) => !sections.includes(v) ? '' : v === view && view !== 'missing' ? all.replace(' hidden>', '>') : all);
    for (const [id, inner] of Object.entries(fill)) {
      const next = html.replace(new RegExp(`(<(\\w+)[^>]* id="${id}"[^>]*>)(</\\2>)`), (_, a, tag, b) => a + inner + b);
      if (next === html) throw new Error(`index.html has no empty #${id}`); html = next;
    }
    if (cat) html = html.replace('<h1>All pieces</h1>', () => `<h1>${esc(parts.heading(cat))}</h1>`);
    const dest = to.endsWith('.html') ? path.join(out, '404.html') : path.join(out, ...to.slice(root.length).split('/').map(decodeURIComponent), 'index.html');
    if (!dest.startsWith(out + path.sep)) throw new Error(`Unsafe page address: ${to}`);
    fs.mkdirSync(path.dirname(dest), { recursive: true }); fs.writeFileSync(dest, html);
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
    const kind = p.options.map(o => /^colou?rs?$/i.test(o.name) ? 'color' : /^sizes?$/i.test(o.name) ? 'size' : /^materials?$/i.test(o.name) ? 'material' : null);
    return { '@type': 'ProductGroup', ...about, url: page, productGroupID: p.id, variesBy: kind.filter(Boolean).map(k => `https://schema.org/${k}`),
      hasVariant: p.variants.map(v => ({ '@type': 'Product', name: `${p.name}, ${v.picks.join(', ')}`, description: about.description, image: image(v.img || p.img), sku: `${p.id}-${parts.variantKey(v)}`,
        ...Object.fromEntries(kind.map((k, i) => [k, v.picks[i]]).filter(([k]) => k)), offers: offer(v, `${page}?variant=${encodeURIComponent(parts.variantKey(v))}`) })) };
  }

  fs.rmSync(out, { recursive: true, force: true });
  for (const dir of ['css', 'img', 'js']) fs.cpSync(path.join(base, dir), path.join(out, dir), { recursive: true });

  page(root, { view: 'home', fill: { featured: parts.featured(), kinds: parts.kinds() }, data: [
    { '@type': 'WebSite', name: site.name, url: full(root) },
    { '@type': 'OnlineStore', name: site.name, url: full(root), logo: full(root + 'img/favicon-180.png'), areaServed: site.area || undefined }] });
  const list = (cat, to) => {
    const some = shop.products.filter(p => !cat || p.cat === cat);
    page(to, { view: 'shop', cat, fill: { cats: parts.chips(cat), found: parts.count(some.length), list: some.map(parts.card).join('') }, data: cat ? [trail([['Shop', link('shop')], [cat, to]])] : [] });
  };
  list('', link('shop'));
  for (const c of shop.categories) list(c, link('shop', slug(c)));
  for (const p of shop.products) page(link('product', p.id), { view: 'product', product: p, image: p.img && { src: full(parts.file(p.img)) }, fill: { product: parts.product(p) },
    data: [details(p), trail([['Shop', link('shop')], [p.cat, link('shop', slug(p.cat))], [p.name, link('product', p.id)]])] });
  for (const view of ['custom', 'about', 'help']) page(link(view), { view });
  for (const view of ['cart', ...(shop.live ? [] : ['checkout', 'thanks'])]) page(link(view), { view, index: false });
  page(root + '404.html', { view: 'missing', sections: ['missing', 'shop', 'product'], index: false });

  // Pages closed to Google say so themselves (noindex), and it has to be able to read them to see that.
  fs.writeFileSync(path.join(out, 'robots.txt'), `User-agent: *\nAllow: /\n${open ? `\nSitemap: ${full(root + 'sitemap.xml')}\n` : ''}`);
  if (open) fs.writeFileSync(path.join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${esc(u)}</loc></url>`).join('\n')}\n</urlset>\n`);
  console.log(`dist/ is ready: ${shop.products.length} products, ${urls.length} pages for search.`);
  console.log(open ? `Open to Google at ${home.href}` : `Closed to Google until js/catalog.js has: ${[!home && 'site.url', !shop.live && 'shopify'].filter(Boolean).join(' and ')}.`);
})().catch(e => { console.error(`Build stopped: ${e.message}`); process.exit(1); });
