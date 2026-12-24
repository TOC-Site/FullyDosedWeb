# Fully Dosed — website

A single-page implementation of the Fully Dosed site: `index.html` is the
entire website (home, the new-drop launch, both product detail pages, and
the brand story), client-side hash-routed, with `img/` holding its product
photography and logos. No build step, no framework — plain CSS and
vanilla JS, with GSAP (ScrollTrigger) loaded from cdnjs for the
pinned/scrubbed scroll sequences (launch reveal, horizontal performance
rail, the Durban → Mumbai route line) and Google Fonts for Barlow
Condensed / Barlow / IBM Plex Mono. Everything degrades gracefully without
JS-heavy features: no GSAP (or `prefers-reduced-motion`) swaps pinned
sections for a plain stacked layout.

All product content — names, taglines, flavours, pack sizes, per-scoop
stats and **price** — lives in [`data/products.json`](data/products.json),
fetched at runtime by `index.html`, and is editable through the
password-gated [`admin.html`](admin.html) panel (see below).

The brand's full design system — tokens, the original component kit, brand
book and build guidelines this site was built from — is archived unmodified
under [`design-system/`](design-system/README.md).

## Routes (all client-side, via `location.hash`)

| Hash | Page |
| --- | --- |
| `#home` (default) | Home — hero, launch teaser, manifesto, founder, route, science, performance, shop, community, final CTA |
| `#shop`, `#science`, `#performance`, `#community` | Scrolls to that section on the home view (the shop section also holds the Imported Internationals and Essentials sections, below) |
| `#new` | The launch campaign for both new products |
| `#iso-hydro`, `#pure-whey` | Product detail pages, with live flavour/size swatching |
| `#story` | Our Story |

## Running it locally

```bash
npx serve .
# or
python3 -m http.server 8080
```

Then open `http://localhost:<port>/`.

## What's real vs. placeholder

Per the brand's content rule ("missing facts get a placeholder, never an
invented line"): ISO HYDRO and PURE WHEY (all flavours, both sizes) use the
real pack photography and the protein/BCAA/glutamine values printed on each
label. The brand's other products live in the Essentials section, with
photography and their own product pages. Price, full back-of-pack ingredient panels, campaign
photography, the founder's portrait and the second owners' bios are still
unsupplied and shown as explicit placeholders (`.ph` blocks) or omitted.

Launch status lives in `data/products.json`'s `status` field
(`"coming-soon"` / `"available"`) — flip it (via the admin panel or
directly) once pricing and stock are confirmed, to switch on Add to cart /
Buy now across the site.

## Admin panel (`admin.html`)

Tabs are grouped in the left sidebar:

- **Products** — ISO Hydro, Pure Whey, **Essentials** (search, add, duplicate, reorder, full product-page fields) and **Existing range** (add/remove).
- **Shop page** — **Section layout**: titles, visibility and the Imported Internationals picks.
- **Site** — launch status and currency.
- **Publish** — **Review & publish** (blocking problems, every change since the last publish, publish / export / import) and help.

Reliability features: a saved draft is never overwritten until you choose Restore or Discard; Publish is blocked on empty names, invalid prices or non-http links; the confirm dialog lists what will change; a just-published version is shown as "published" while Vercel redeploys; leaving with unsaved edits warns you; Import JSON restores an exported backup; every publish is also a git commit.

A password-gated page, styled in the same design language as the site
itself, for populating price and everything else in `data/products.json`
without touching code: launch status, currency, both products' copy
(tagline, why-it-exists, callout tags, card glow colour), each pack size's
label/servings/**price**, each flavour's name/swatch colour/protein/BCAA/
glutamine, and the five existing-range products' links. A live preview
panel mirrors the real shop card and PDP price/stats as you type.

- **Password**: `FullyDosed2026!` (change it by hashing a new password with
  `sha256(text)` — e.g. in a browser console:
  `crypto.subtle.digest('SHA-256', new TextEncoder().encode('new password')).then(b=>console.log([...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')))`
  — and replacing `PW_HASH` near the top of `admin.html`'s script).
- **How publishing works**: edits autosave to a local draft in your browser
  (shown in the top bar, restorable if you navigate away and come back) and
  update the live preview instantly. Click **Publish ↑** to make them live
  immediately for every visitor — see "Auto-publish setup" below for the
  one-time configuration this needs. Until that's configured, Publish will
  tell you so and you can fall back to **Export JSON** / **Copy JSON** and
  send the result to whoever maintains the code to commit. **Reset to
  published** discards your local draft and reloads whatever is currently
  live.
- The admin panel intentionally can't add/remove flavours or change which
  product photo a flavour uses — those are tied to the actual uploaded pack
  photography in `img/`. Send new pack photos to add a flavour.

### Shop sections: Imported Internationals & Essentials

Two more admin-managed sections render on the shop section of the home page
(`#shop`), in this order: **Imported Internationals**, then **Essentials**.
Both live under `data/products.json`'s `sections` key and are editable from
the admin panel's **Shop sections** tab.

- **Imported Internationals** doesn't hold its own product data — each entry
  is a reference (`{"type":"product"|"range","id":...}`) resolved against
  the *same* `products` / `range` records the ISO Hydro, Pure Whey and
  Existing range tabs already edit, using the exact same card markup the
  main shop grid uses (`productCardHTML()` / `rangeCardHTML()` in
  `index.html`, minus the "New drop" tag). The admin panel lists every
  current product as an "Add" button; adding one appends a reference, never
  a copy. Reorder with the ↑/↓ buttons, remove with Remove.
- **Essentials** is a genuinely new, separate list (`sections.essentials.items`),
  since this is content that doesn't exist anywhere else yet — each item is
  its own record (name, category, price, optional link, visible, and an
  optional `image` pointing at `img/<name>.webp` / `img/<name>-card.webp`)
  entered directly in the admin panel via **+ Add essential product**. It
  renders with the same `.pc` card component as everything else: a real
  product photo when `image` is set, otherwise the "no photo yet" text-card
  style the Existing range products use (price shows if set, "Price at
  launch" placeholder if not, and the card is only a link if a URL is set).
  Currently populated with the 25-product Essential Series catalog
  (`img/essentials/*.webp`); prices and purchase links are not yet set for
  any of them, so they all show "Price at launch" / "Coming soon".
- Each section has its own **title** and **show this section on the site**
  toggle. A section with the toggle off is not rendered at all; a section
  that's on but has zero items (or whose items are all individually hidden)
  renders its heading with a plain "New products coming soon." message
  instead of an empty grid — never a broken layout.
- Imported Internationals starts empty until products are assigned to it via
  the admin panel.

### Auto-publish setup (one-time)

Publish works via `api/publish.js`, a Vercel serverless function that
commits the edited `data/products.json` straight to this GitHub repo (which
then triggers Vercel's normal auto-deploy — live in well under a minute).
It needs five environment variables set in **Vercel → your project →
Settings → Environment Variables** (apply to Production, and Preview if you
want Publish to work there too):

| Variable | Value |
| --- | --- |
| `GITHUB_TOKEN` | A GitHub token with write access to this repo (see below) |
| `GITHUB_OWNER` | `TOC-Site` |
| `GITHUB_REPO` | `FullyDosedWeb` |
| `GITHUB_BRANCH` | The branch Vercel deploys from (`claude/tender-hawking-70oqz8`, unless you've since merged to another branch — check Vercel → Settings → Git → Production Branch) |
| `ADMIN_PASSWORD_HASH` | `db8d17f263166f1293e8942d29a41a4bc159a633d9c52b4066f97fbdacf130c8` (matches the admin panel's current password — if you change the password in `admin.html`, update this to the new hash too) |

**Creating the GitHub token** (either works):
- **Fine-grained** (more secure, scoped to just this repo): [github.com/settings/tokens?type=beta](https://github.com/settings/tokens?type=beta) → Generate new token → Repository access → Only select repositories → `TOC-Site/FullyDosedWeb` → Permissions → Repository permissions → **Contents: Read and write** → Generate. If this repo is under an organization with restricted token policies, a fine-grained token may need an org admin to approve it.
- **Classic** (simpler, broader access): [github.com/settings/tokens/new](https://github.com/settings/tokens/new) → check the **repo** scope → Generate.

Paste the generated token as `GITHUB_TOKEN`. After adding all five variables,
redeploy once (Vercel usually prompts you to; otherwise trigger it manually
from the Deployments tab) so the function picks them up. Until this is done,
clicking Publish in the admin panel fails with a clear "isn't configured
yet" message rather than silently doing nothing.

## Store setup (accounts, checkout, orders)

Customer accounts, checkout and orders run on **Supabase** (database + login) and **Razorpay** (payments), through the serverless functions in `api/`. Until the steps below are done, the site's account/cart still load but show that the store isn't switched on.

1. **Supabase project** — create one at supabase.com. Open **SQL Editor**, paste `supabase/schema.sql` and run it once (safe to re-run).
2. **Supabase Auth settings** (Authentication → URL Configuration / Providers → Email):
   - *Site URL* = your production URL (e.g. `https://fullydosedweb.vercel.app`); add it and your preview URL under *Redirect URLs* (password-reset and confirmation links return there).
   - *Confirm email* **on** = verified customers, but they must click an email link before the first login; **off** = faster signup, unverified addresses. Either works with the site.
   - Set the minimum password length (8+ recommended).
3. **Razorpay** — create an account at razorpay.com. Start in **Test mode** and generate a Key ID + Key Secret (Settings → API Keys).
4. **Razorpay webhook** — Settings → Webhooks → add `https://<your-site>/api/razorpay-webhook`, events **payment.captured**, **order.paid**, **payment.failed**, and a secret of your choosing. The webhook is what marks an order paid if a customer closes the tab right after paying.
5. **Vercel environment variables** (Project → Settings → Environment Variables), then redeploy:

   | Variable | Value |
   | --- | --- |
   | `SUPABASE_URL` | Supabase → Settings → API → Project URL |
   | `SUPABASE_ANON_KEY` | Supabase → Settings → API → `anon` public key |
   | `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Settings → API → `service_role` key (**secret** — never put it in the browser or repo) |
   | `RAZORPAY_KEY_ID` | Razorpay Key ID |
   | `RAZORPAY_KEY_SECRET` | Razorpay Key Secret |
   | `RAZORPAY_WEBHOOK_SECRET` | the webhook secret from step 4 |

   (`ADMIN_PASSWORD_HASH` from the auto-publish setup is reused to protect the Orders/Customers admin data.)
6. **Test** with Razorpay's test cards while the keys are test keys. When happy, swap in the **live** Key ID/Secret (and a live-mode webhook with the same URL) and redeploy.
7. **Go live**: in the admin set **Launch status = Available now** and Publish. Until then checkout returns "Checkout isn't open yet."

Notes: prices, shipping and availability are always read from `data/products.json` on the server, so a customer editing the page can't change what they pay. There is no inventory tracking, no cash-on-delivery, addresses are India-only, and prices are treated as tax-inclusive. Manage orders and customers from the admin panel.

## Dealer commerce (B2B wholesale)

Approved dealers sign in on the normal storefront and see dealer prices, schemes, coupons, quick order, credit and a downloadable price list. Everything is controlled from **Admin → Dealer commerce**. Existing customer accounts, orders and the consumer checkout are untouched.

**Setup**

1. Supabase → SQL Editor → run `supabase/dealer_schema.sql` (after `schema.sql`; safe to re-run). It creates the dealer tables and the transactional stock/credit/coupon functions.
2. Optional environment variables in Vercel: `RESEND_API_KEY` + `NOTIFY_FROM` (email), `NOTIFY_WEBHOOK_URL` (a webhook that your SMS/WhatsApp provider receives; without it those channels are skipped).
3. In **Admin → Dealer commerce → Settings** set company details (invoice header, seller GST state), GST rate and pricing options. The default GST rate of 18% is an assumption: confirm it with your accountant. Starter dealer categories ship with 0% discount; set the real discounts yourself.
4. Run a Razorpay **test-mode** dealer order before going live.

**How pricing works.** The server always recomputes prices; the browser's numbers are never trusted. Default priority: dealer price override, individual dealer discount, dealer category, product/category rule, default dealer discount, standard price (reorderable in Settings). Schemes (quantity slab, order-value slab, buy X get Y, combo, category, free product), coupons and stacking rules are configured in the admin. Each order stores an immutable pricing snapshot. Stock is reserved at checkout in a single database transaction, so it cannot oversell; cancel/return restores stock, coupon use and credit.

**Staff roles.** The owner password has full access. Under Settings → Staff you can add Super Admin, Business Owner, Sales Manager, Dealer Manager, Accounts and Warehouse logins (email + password); each sees only their permitted areas.

**Tests.** `node --test tests/*.test.js` (pricing engine, API flows, permissions; uses in-memory fakes, no network).

**Known limits.** Bulk upload accepts CSV (save Excel as CSV); reports export as CSV and print-to-PDF; stock is a single pool (no per-warehouse stock); calculation order is configurable through basis and stacking switches, not fully reorderable; free goods carry no GST line; the dealer price note on product pages shows for ISO Hydro and Pure Whey only; Essentials items still have no prices, so they cannot be bought by anyone.
