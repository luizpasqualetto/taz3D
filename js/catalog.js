/* Taz3D catalogue. Every product, price and size here is a SAMPLE.
   They show only while `shopify` is empty. Once it holds the store's address, products and
   prices come from Shopify and are edited there. */
window.TAZ = {
  shopify: '', // for example 'your-store.myshopify.com'. The address only, never a key or password.
  site: {
    name: 'Taz3D',
    url: '',    // the shop's own address, for example 'https://www.example.com'. Google stays blocked until this and `shopify` are set.
    area: 'São Paulo',   // added to the titles Google shows
    address: { addressLocality: 'São Paulo', addressRegion: 'SP', addressCountry: 'BR' }, // where the seller is
    sellsIn: 'BR'
  },
  currency: 'BRL',
  shipping: 25,
  colors: {
    orange: { name: 'Hot orange', hex: '#ff4b2e' },
    maroon: { name: 'Maroon',     hex: '#8e1f2a' },
    bone:   { name: 'Bone',       hex: '#f7e8d2' },
    ink:    { name: 'Ink',        hex: '#2b2134' },
    steel:  { name: 'Steel',      hex: '#8f8799' },
    sun:    { name: 'Marigold',   hex: '#f6a609' },
    sky:    { name: 'Sky',        hex: '#4f9fe0' },
    moss:   { name: 'Moss',       hex: '#5f7a34' }
  },
  categories: ['Vases and planters', 'Lamps', 'Sculpture', 'Wall art', 'Desk pieces'],
  products: [
    { id: 'twister-vase', name: 'Twister vase', cat: 'Vases and planters', price: 240, bg: '#3b2e47', colors: ['orange', 'bone', 'maroon', 'sky'], featured: true,
      blurb: 'A funnel of eight ridges that spins a full half turn from foot to rim.',
      detail: 'Printed in one continuous spiral, so there is no seam down the side. Made for dried stems; add a glass tube for fresh flowers.',
      sizes: [['Small', '16 cm tall', 1], ['Medium', '24 cm tall', 1.5], ['Large', '32 cm tall', 2.1]], material: 'PLA' },
    { id: 'tassie-devil', name: 'Tassie devil', cat: 'Sculpture', price: 180, bg: '#fff3e0', colors: ['orange', 'ink', 'maroon', 'sun'], featured: true,
      blurb: 'The real Australian animal, white chest band and all, sitting up for a snack.',
      detail: 'The chest band, fangs, nose and eyes are printed in their own coloured filament, not painted on.',
      sizes: [['Small', '9 cm tall', 1], ['Large', '18 cm tall', 2.4]], material: 'PLA' },
    { id: 'mushroom-lamp', name: 'Mushroom lamp', cat: 'Lamps', price: 475, bg: '#3b2e47', glow: true, colors: ['orange', 'bone', 'sun', 'maroon'], featured: true,
      blurb: 'A ribbed cap that glows through its own layers.',
      detail: 'The thin shade spreads the light evenly and the layer lines become part of the glow. Shown lit. Bulb, plug and cord are still to be decided.',
      sizes: [['One size', '28 cm tall', 1]], material: 'PETG' },
    { id: 'gyroid', name: 'Gyroid', cat: 'Sculpture', price: 290, bg: '#8e1f2a', colors: ['bone', 'orange', 'steel', 'ink'], featured: true,
      blurb: 'One endless surface that divides space in two and never crosses itself.',
      detail: 'A shape that is very hard to carve or cast in one piece, and that a printer builds without any support. You can see straight through it from some angles.',
      sizes: [['Small', '10 cm', 1], ['Large', '18 cm', 2.2]], material: 'PLA' },
    { id: 'pleat-planter', name: 'Pleat planter', cat: 'Vases and planters', price: 170, bg: '#ff4b2e', colors: ['bone', 'ink', 'maroon', 'moss'],
      blurb: 'Deep folds like a paper cupcake case, with a matching saucer.',
      detail: 'Has a drainage hole and a lift-out saucer. Plant not included.',
      sizes: [['Small', 'fits a 9 cm pot', 1], ['Large', 'fits a 14 cm pot', 1.6]], material: 'PETG' },
    { id: 'whirlpool-disc', name: 'Whirlpool disc', cat: 'Wall art', price: 360, bg: '#fff3e0', colors: ['ink', 'orange', 'maroon', 'sky'], featured: true,
      blurb: 'Five arms of raised ridges that change with the light through the day.',
      detail: 'Hangs on a single hidden slot at the back. Side light brings the ridges out best.',
      sizes: [['Medium', '25 cm across', 1], ['Large', '40 cm across', 2]], material: 'PLA' },
    { id: 'flexi-wyrm', name: 'Flexi wyrm', cat: 'Sculpture', price: 140, bg: '#3b2e47', colors: ['orange', 'moss', 'sun', 'sky'], featured: true,
      blurb: 'A jointed dragon that comes off the printer already able to wriggle.',
      detail: 'Each segment is linked inside the next, printed in one go with nothing to assemble. Contains small parts.',
      sizes: [['Small', '30 cm long', 1], ['Large', '55 cm long', 1.9]], material: 'PLA' },
    { id: 'contour-panel', name: 'Contour panel', cat: 'Wall art', price: 420, bg: '#3b2e47', colors: ['maroon', 'orange', 'sky', 'moss'],
      blurb: 'Invented hills in stepped layers, like a map you can touch.',
      detail: 'Each step fades one shade lighter towards the summit. Ask through custom work if you would like a real place instead.',
      sizes: [['Medium', '24 × 24 cm', 1], ['Large', '36 × 36 cm', 1.9]], material: 'PLA' },
    { id: 'ripple-vase', name: 'Ripple vase', cat: 'Vases and planters', price: 210, bg: '#fff3e0', colors: ['maroon', 'bone', 'orange', 'steel'],
      blurb: 'A round belly with waves that cross and cancel on the way up.',
      detail: 'The wave shifts by half a step on every ring, which gives the surface a woven look. Made for dried stems.',
      sizes: [['Small', '14 cm tall', 1], ['Medium', '22 cm tall', 1.6]], material: 'PLA' },
    { id: 'column-lamp', name: 'Column lamp', cat: 'Lamps', price: 550, bg: '#3b2e47', glow: true, colors: ['bone', 'orange', 'sun', 'sky'],
      blurb: 'A twisted tower of light for a corner or a bedside.',
      detail: 'Six soft lobes turn slowly up the column. Shown lit. Bulb, plug and cord are still to be decided.',
      sizes: [['Table', '35 cm tall', 1], ['Floor', '80 cm tall', 2.6]], material: 'PETG' },
    { id: 'hex-organiser', name: 'Hex organiser', cat: 'Desk pieces', price: 130, bg: '#ff4b2e', colors: ['ink', 'bone', 'steel', 'sun'],
      blurb: 'Seven honeycomb wells at seven heights for pens, brushes and bits.',
      detail: 'Wide base, so it stays put when it is full. The low wells suit clips and erasers.',
      sizes: [['One size', '15 cm across', 1]], material: 'PLA' },
    { id: 'trefoil-knot', name: 'Trefoil knot', cat: 'Sculpture', price: 230, bg: '#fff3e0', colors: ['orange', 'maroon', 'ink', 'steel'],
      blurb: 'A ribbed loop tied into the simplest true knot, with no beginning or end.',
      detail: 'Stands on its own on a shelf or works as a paperweight.',
      sizes: [['Small', '11 cm', 1], ['Large', '20 cm', 2.1]], material: 'PLA' }
  ]
};
