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

Launch status is a single flag in the inline script (`var STATUS =
'coming-soon'`) — flip it to `'available'` once pricing and stock are
confirmed to switch on Add to cart / Buy now across the site.
