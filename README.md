# Taz3D shop

First version of a shop for 3D printed art and custom pieces. Products, prices, shipping rates and policies are samples, and no real orders or payments happen.

## See it

Run a small web server in this folder and open the address it prints:

    python3 -m http.server 8000

It has no build step, so any static host (GitHub Pages, Netlify and so on) can serve it as is.

## Where things are

- `index.html`: all the pages and their text (home, shop, custom art, about, help, cart, checkout).
- `js/catalog.js`: the Shopify address, plus the sample products shown until there is one.
- `js/shop.js`: reads products, prices and stock from Shopify and hands the cart to its checkout.
- `css/site.css`: colours, type and layout.
- `js/app.js`: shop filters, cart and forms. The cart is kept in the visitor's browser.
- `js/models.js`, `js/stage.js`, `js/viewer.js`: the 3D models customers can turn around.
- `img/`: product pictures, rendered from those models by `node tools/render.js` (needs Playwright).

The logo is `img/taz3d-logo-on-dark.svg` (`img/taz3d-logo.svg` for light backgrounds), with `img/favicon*` for browser tabs and phone home screens.

## Connecting Shopify

Put the store's address in `js/catalog.js`, for example `shopify: 'your-store.myshopify.com'`. The samples then disappear, and products and prices are edited in Shopify.

- The store needs a paid plan with its online store password turned off, and products must be active and published to the Online Store.
- A product's "type" becomes its category in the shop.
- Products in a collection with the handle `featured` appear on the home page. Without one, the first six do.
- An option called Color or Colour shows swatches when Shopify, or the colour list in `catalog.js`, knows every colour in it. Otherwise it shows names.

## Keeping it safe

- There is no login or admin page on this site. Changes happen in Shopify.
- This repository is public. Never commit a key, token, password or customer detail. The site needs none of them.
- Text from Shopify is always shown as text, never run as code, and the policy at the top of `index.html` blocks scripts from anywhere else.
- Shopify sets the price at checkout. The site only sends which pieces and how many.

## Before it can take orders

- A Shopify store with real products, prices, photos and payments turned on
- A full test order against that store
- Somewhere for custom art requests and their files to go
- Shipping rates, returns and privacy policies

`js/vendor/` holds three.js 0.170.0 under the MIT licence.
