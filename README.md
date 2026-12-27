# Taz3D shop

First version of a shop for 3D printed art and custom pieces. Products, prices, shipping rates and policies are samples, and no real orders or payments happen.

## See it

    node tools/build.js
    python3 -m http.server 8000 --directory dist

This makes the real site in `dist/` (Node 20 or newer, nothing to install). Opening the folder unbuilt also works for a quick look, but Google can't read separate products there.

## Where things are

- `index.html`: all the pages and their text (home, shop, custom art, about, help, cart, checkout).
- `js/catalog.js`: the Shopify address, plus the sample products shown until there is one.
- `js/shop.js`: reads products, prices and stock from Shopify and hands the cart to its checkout.
- `js/lang.js`, `js/text.js`: picking the language, and the Portuguese for every sentence.
- `js/parts.js`: product cards and pages, and the title and description Google shows for each page.
- `tools/build.js`: turns all of this into one page per product and category.
- `css/site.css`: colours, type and layout.
- `js/app.js`: shop filters, cart and forms. The cart is kept in the visitor's browser.
- `js/models.js`, `js/stage.js`, `js/viewer.js`: the 3D models customers can turn around.
- `img/`: product pictures, rendered from those models by `node tools/render.js` (needs Playwright).

The logo is `img/taz3d-logo-on-dark.svg` (`img/taz3d-logo.svg` for light backgrounds), with `img/favicon*` for browser tabs and phone home screens.

## Connecting Shopify

Put the store's address in `js/catalog.js`, for example `shopify: 'your-store.myshopify.com'`. The samples then disappear, and products and prices are edited in Shopify.

- The store needs a paid plan with its online store password turned off, and products must be active and published to the Online Store.
- A product's "type" becomes its category in the shop. Pick names that read well after "3D printed", such as Lamps or Wall art, because Google shows them that way.
- Products in a collection with the handle `featured` appear on the home page. Without one, the first six do.
- An option called Color or Colour shows swatches when Shopify, or the colour list in `catalog.js`, knows every colour in it. Otherwise it shows names.

## Being found on Google

Every product, category and section gets its own address, title, description and sharing preview. Products also carry price, stock, colour and size details in the form Google reads. `sitemap.xml` lists them all.

**Google stays blocked** until both `site.url` and `shopify` are set in `js/catalog.js`, so the sample products can't end up in search results. `site.area` is the place shown in the titles.

To go live:

1. Set `site.url` and `shopify` in `js/catalog.js`.
2. On the host, set the build command to `node tools/build.js` and the folder to publish to `dist`. It must show `404.html` for unknown addresses, which also displays products added since the last build.
3. Keep Google's copy of prices fresh: create a deploy hook on the host, then in Shopify open Settings > Notifications > Webhooks and add it for Product creation, Product update and Product deletion. Visitors always see live prices, even between builds. Treat the hook address as a password.
4. Redirect Shopify's own storefront to this site, or the same products show up at two addresses.
5. Add the site to Google Search Console and submit `sitemap.xml`, then check a product with Google's Rich Results Test.

If Shopify can't be reached, the build stops and the version already online stays.

## Two languages

Portuguese is the main language and lives at the top address. English lives under `/en/`. A first visit follows the browser's language, Portuguese for Portuguese speakers and English for everyone else, and the PT / EN switch overrides that and is remembered.

- Search engines are never moved between languages, and each page tells Google where its other version is.
- The page text is written in English in `index.html` and the scripts, with its Portuguese in `js/text.js`. The build stops and lists any sentence in `index.html` or on a built page that has no Portuguese.
- Products are translated in Shopify, with Portuguese as the store's main language and English added, for example with Shopify's Translate & Adapt app. Translate the product type too, since it becomes the category name. Anything untranslated shows in the main language.

## Keeping it safe

- There is no login or admin page on this site. Changes happen in Shopify.
- This repository is public. Never commit a key, token, password or customer detail. The site needs none of them.
- Text from Shopify is always shown as text, never run as code, and the policy at the top of `index.html` blocks scripts from anywhere else.
- Shopify sets the price at checkout. The site only sends which pieces and how many.

## Before it can take orders

- A host and a domain
- A Shopify store with real products, prices, photos and payments turned on
- A full test order against that store
- Somewhere for custom art requests and their files to go
- Shipping rates, returns and privacy policies

`js/vendor/` holds three.js 0.170.0 under the MIT licence.
