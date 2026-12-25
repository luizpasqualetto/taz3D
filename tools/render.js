// Re-renders the sample product images into img/. Usage: node tools/render.js [name ...]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), types = { '.html': 'text/html', '.js': 'text/javascript' };
(async () => {
  const srv = http.createServer((q, r) => fs.readFile(path.join(root, path.normalize(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(q.url)] || 'application/octet-stream' }); r.end(d); }));
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
  p.on('console', m => m.type() === 'error' && console.error(m.text())); p.on('pageerror', e => console.error(e));
  await p.goto(`http://127.0.0.1:${srv.address().port}/tools/render.html`); await p.waitForFunction('window.ready');
  const ids = await p.evaluate('TAZ.products.map(p=>p.id)'), jobs = [...ids.map(i => [i, `product("${i}")`]), ['hero', 'hero()'], ...[0, 1, 2].map(n => ['step-' + (n + 1), `step(${n})`])];
  const only = process.argv.slice(2);
  for (const [name, js] of jobs) if (!only.length || only.includes(name)) {
    const url = await p.evaluate(js); fs.writeFileSync(path.join(root, 'img', name + '.webp'), Buffer.from(url.split(',')[1], 'base64')); console.log(name);
  }
  await b.close(); srv.close();
})();
