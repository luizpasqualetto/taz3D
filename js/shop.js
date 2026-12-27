/* Where products come from.
   With no Shopify address in catalog.js, the sample products are shown.
   With one, products, prices and stock are read from that store, and the cart is handed to
   Shopify's own checkout. Only public product data is read, so there is no key or password here.
   Never add one: this file is visible to everyone who opens the site. */
window.openShop = async lang => {
  const TAZ = window.TAZ, domain = (TAZ.shopify || '').trim();
  const t = window.makeText(lang);
  const isColour = name => /^(colou?rs?|cor|cores)$/i.test(name);
  // 'fits a 9 cm pot' is looked up as 'fits a {n} cm pot', and a bare '10 cm' needs no translation
  const size = note => { const n = note.match(/^\D*(\d+)/)?.[1]; return /^[\d ×]+cm$/.test(note) ? note : t(note.replace(n, '{n}'), { n }); };
  const TILE = '#3b2e47';

  if (!domain) {
    const products = TAZ.products.map(p => {
      const options = [
        { name: t('Colour'), colour: true, values: p.colors.map(c => ({ name: t(TAZ.colors[c].name), hex: TAZ.colors[c].hex })) },
        { name: t('Size'), values: p.sizes.map(s => ({ name: t(s[0]), note: size(s[1]) })) }
      ];
      const variants = p.colors.flatMap(c => p.sizes.map((s, i) => ({ id: `${p.id}/${c}/${i}`, picks: [t(TAZ.colors[c].name), t(s[0])], price: Math.round(p.price * s[2]), available: true })));
      return { ...p, key: p.id, name: t(p.name), cat: t(p.cat), blurb: t(p.blurb), detail: t(p.detail), options, variants, dots: p.colors.map(c => TAZ.colors[c].hex), img: `img/${p.id}.webp`, from: p.sizes.length > 1, available: true, model: true };
    });
    return { live: false, currency: TAZ.currency, products, categories: TAZ.categories.map(c => t(c)), details: async p => p };
  }

  // The address decides who gets the customer's cart, so accept nothing but a Shopify one.
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(domain)) throw new Error('catalog.js: shopify must look like your-store.myshopify.com');

  async function ask(query, variables) {
    const res = await fetch(`https://${domain}/api/2026-10/graphql.json`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'omit',
      body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(12000)
    });
    if (!res.ok) throw new Error(`Shopify answered ${res.status}`);
    const { data, errors } = await res.json();
    if (errors?.length || !data) throw new Error(errors?.[0]?.message || 'Shopify sent no data');
    return data;
  }
  const https = url => (/^https:\/\//.test(url || '') ? url : '');
  const hexOf = v => {
    const hex = v.swatch?.color || Object.values(TAZ.colors).find(c => [c.name, t(c.name)].some(n => n.toLowerCase() === v.name.toLowerCase()))?.hex;
    return /^#[0-9a-f]{3,8}$/i.test(hex || '') ? hex : '';
  };
  // Shopify answers in this language where the store has a translation, and in its main language otherwise.
  const IN = `@inContext(language: ${lang.toUpperCase().replace('-', '_')})`;
  const IMAGE = 'url(transform: { maxWidth: 1000 })';

  const found = [];
  let after = null, currency = TAZ.currency, picks = [];
  do {
    const data = await ask(`query List($after: String) ${IN} {
      products(first: 50, after: $after) {
        pageInfo { hasNextPage endCursor }
        nodes { id handle title productType description availableForSale featuredImage { ${IMAGE} }
          options { name optionValues { name swatch { color } } }
          priceRange { minVariantPrice { amount currencyCode } maxVariantPrice { amount } } }
      }
      ${after ? '' : 'collection(handle: "featured") { products(first: 12) { nodes { handle } } }'}
    }`, { after });
    found.push(...data.products.nodes);
    if (!after) picks = data.collection?.products.nodes.map(n => n.handle) || [];
    after = data.products.pageInfo.hasNextPage ? data.products.pageInfo.endCursor : null;
  } while (after);

  const products = found.map(n => {
    const { minVariantPrice: min, maxVariantPrice: max } = n.priceRange;
    currency = min.currencyCode;
    const shades = n.options.filter(o => isColour(o.name)).flatMap(o => o.optionValues.map(hexOf));
    return { id: n.handle, key: n.id, name: n.title, cat: n.productType || t('Other pieces'), blurb: n.description, price: +min.amount, from: +min.amount !== +max.amount,
      available: n.availableForSale, img: https(n.featuredImage?.url), bg: TILE, dots: shades.every(Boolean) ? shades : [], featured: picks.includes(n.handle) };
  });
  if (!products.some(p => p.featured)) products.slice(0, 6).forEach(p => { p.featured = true; });

  /* Options and variants are only read when a product is opened or sits in the cart. */
  async function details(p) {
    if (p.variants) return p;
    const variants = []; let options, after = null;
    do {
      const { product } = await ask(`query Piece($id: ID!, $after: String) ${IN} {
        product(id: $id) {
          options { name optionValues { name swatch { color } } }
          variants(first: 100, after: $after) {
            pageInfo { hasNextPage endCursor }
            nodes { id availableForSale price { amount } selectedOptions { name value } image { ${IMAGE} } }
          }
        }
      }`, { id: p.key, after });
      if (!product) return null;
      options = product.options; variants.push(...product.variants.nodes);
      after = product.variants.pageInfo.hasNextPage ? product.variants.pageInfo.endCursor : null;
    } while (after);
    // A piece with nothing to choose has a single hidden option called "Default Title".
    if (variants.length === 1 && variants[0].selectedOptions.every(o => o.value === 'Default Title')) options = [];
    p.options = options.map(o => {
      const values = o.optionValues.map(v => ({ name: v.name, hex: hexOf(v) }));
      return { name: o.name, values, colour: isColour(o.name) && values.every(v => v.hex) };
    });
    p.variants = variants.map(v => ({ id: v.id, price: +v.price.amount, available: v.availableForSale, img: https(v.image?.url),
      picks: options.map(o => v.selectedOptions.find(s => s.name === o.name)?.value) }));
    return p;
  }

  /* Hands variant ids and quantities to Shopify, which sets the prices itself. */
  async function checkout(lines) {
    const { cartCreate } = await ask(`mutation Checkout($input: CartInput!) ${IN} {
      cartCreate(input: $input) { cart { id checkoutUrl totalQuantity } userErrors { message } }
    }`, { input: { lines: lines.map(l => ({ merchandiseId: l.variant, quantity: l.qty })) } });
    const cart = cartCreate.cart;
    if (cartCreate.userErrors.length || !https(cart?.checkoutUrl)) throw new Error(cartCreate.userErrors[0]?.message || 'No checkout address');
    return { id: cart.id, url: cart.checkoutUrl, count: cart.totalQuantity };
  }
  // Shopify stops returning a cart once it has been paid for.
  const paid = async id => !(await ask('query Cart($id: ID!) { cart(id: $id) { id } }', { id })).cart;

  return { live: true, currency, products, categories: [...new Set(products.map(p => p.cat))].sort(), details, checkout, paid };
};
