# Taz3D shop

First version of a shop for 3D printed art and custom pieces. Products, prices, shipping rates and policies are samples, and no real orders or payments happen.

## See it

Run a small web server in this folder and open the address it prints:

    python3 -m http.server 8000

It has no build step, so any static host (GitHub Pages, Netlify and so on) can serve it as is.

## Where things are

- `index.html`: all the pages and their text (home, shop, custom art, about, help, cart, checkout).
- `js/catalog.js`: products, prices, sizes and colours. Start here to change what is for sale.
- `css/site.css`: colours, type and layout.
- `js/app.js`: shop filters, cart and forms. The cart is kept in the visitor's browser.
- `js/models.js`, `js/stage.js`, `js/viewer.js`: the 3D models customers can turn around.
- `img/`: product pictures, rendered from those models by `node tools/render.js` (needs Playwright).

The logo is `img/taz3d-logo-on-dark.svg` (`img/taz3d-logo.svg` for light backgrounds), with `img/favicon*` for browser tabs and phone home screens.

## Before it can take orders

- Real products, prices and photos (or STL files)
- A payment provider and order emails
- Somewhere for custom art requests and their files to go
- Shipping rates, returns and privacy policies

`js/vendor/` holds three.js 0.170.0 under the MIT licence.
