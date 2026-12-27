/* Picks Portuguese or English. The first language is the main one and lives at the top address;
   the others live in a folder, such as /en/. A choice made with the PT / EN switch wins and is
   remembered. Without one, the browser's own language decides. */
window.TAZ_LANGS = ['pt-BR', 'en'];
window.langFolder = lang => lang === window.TAZ_LANGS[0] ? '' : lang.split('-')[0] + '/';
if (window.document) (() => {
  const page = document.documentElement, { root, alt } = page.dataset, built = root !== undefined;
  const known = code => window.TAZ_LANGS.find(l => l.split('-')[0] === String(code).toLowerCase().split('-')[0]);
  // Listening here, not in app.js, so that a click counts while the products are still loading.
  document.addEventListener('click', e => {
    const a = e.target.closest?.('.langs a'); if (!a) return;
    try { localStorage.setItem('taz3d-lang', a.lang); } catch { /* the choice then lasts for this page only */ }
    if (!built) { e.preventDefault(); location.assign(`?lang=${a.lang}${location.hash}`); }
  });
  let saved; try { saved = known(localStorage.getItem('taz3d-lang')); } catch { /* storage is off */ }
  const wanted = saved || (navigator.languages || [navigator.language]).map(known).find(Boolean) || 'en';
  if (!built) { page.lang = known(new URLSearchParams(location.search).get('lang')) || wanted; return; }
  // Search engines mostly browse in English. Moving them would hide the Portuguese pages from Google.
  if (/bot|crawl|spider|slurp|inspectiontool|lighthouse|facebookexternalhit|whatsapp|preview/i.test(navigator.userAgent)) return;
  if (alt && wanted !== page.lang) { location.replace(alt + location.search + location.hash); return; }
  // Many hosts have a single 404 page. Under /en/ it has to be the English one.
  const folder = window.TAZ_LANGS.map(window.langFolder).find(f => f && location.pathname.startsWith(root + f)) || '';
  if (page.dataset.lost !== undefined && folder !== window.langFolder(page.lang)) location.replace(`${root + folder}404.html?at=${encodeURIComponent(location.pathname + location.search)}`);
})();
