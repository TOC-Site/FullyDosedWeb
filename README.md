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
| `#shop`, `#science`, `#performance`, `#community` | Scrolls to that section on the home view |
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
label. The brand's five pre-existing products (Nitro Whey, Lean Muscle,
Ultra Mass, Creatine Monohydrate, Crea HCL) have no supplied renders, so the
shop grid links them out to their live pages on fullydosed.in instead of
fabricating a card. Price, full back-of-pack ingredient panels, campaign
photography, the founder's portrait and the second owners' bios are still
unsupplied and shown as explicit placeholders (`.ph` blocks) or omitted.

Launch status lives in `data/products.json`'s `status` field
(`"coming-soon"` / `"available"`) — flip it (via the admin panel or
directly) once pricing and stock are confirmed, to switch on Add to cart /
Buy now across the site.

## Admin panel (`admin.html`)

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
- **How publishing works**: this is a static site with no backend, so the
  admin panel can't write back to the live site by itself. Edits autosave
  to a local draft in your browser (shown in the top bar, restorable if you
  navigate away and come back) and update the live preview instantly, but
  only *your* browser sees them. When you're ready to go live, click
  **Export JSON** (downloads `products.json`) or **Copy JSON**, then send
  that to whoever maintains the code (Claude, in this session) to commit
  and push — it replaces `data/products.json` and the live site picks it up
  on the next page load, no redeploy needed beyond the git push. **Reset to
  published** discards your local draft and reloads whatever is currently
  live.
- The admin panel intentionally can't add/remove flavours or change which
  product photo a flavour uses — those are tied to the actual uploaded pack
  photography in `img/`. Send new pack photos to add a flavour.
