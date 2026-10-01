# Fully Dosed — website

A static implementation of the Fully Dosed site, built directly from the brand's
design system (tokens, components and page guidelines), which is archived in
full under [`design-system/`](design-system/).

## What's here

- **Website** (repo root): `index.html` plus one HTML file per page (`shop.html`,
  `new.html`, `our-story.html`, `science.html`, `community.html`, `support.html`,
  `products/nitro-whey.html`, `legal/privacy.html`, `legal/terms.html`).
  - `css/tokens.css` — the design tokens (color, type, spacing, radius) compiled
    to CSS custom properties, generated from `design-system/tokens.json`.
  - `css/bundle.css` / `js/bundle.js` — the design system's own component kit
    (`Button`, `Tag`, `DisplayHeadline`, `NavBar`, `ProductCard`, `DoseTable`,
    `ContentPlaceholder`), copied in unmodified and loaded via React 18 (CDN,
    no build step).
  - `css/site.css` / `js/site.js` — page-level layout, the shared nav/footer,
    scroll-reveal and the film-grain overlay; one `js/<page>.js` per page that
    assembles its sections from the component kit.
  - `assets/` — the brand's logo files and font files, copied from the design
    system's asset store.
- **`design-system/`**: an unmodified, read-only copy of the design system's
  own files (brand book, tokens, component docs/previews, fonts, logos and the
  six build guideline documents) — see `design-system/README.md` to start.

## Running it locally

No build step. Serve the folder with any static file server (opening the
files directly via `file://` will block the web-font and ES module requests
in most browsers):

```bash
npx serve .
# or
python3 -m http.server 8080
```

Then open `http://localhost:<port>/`.

## What's real vs. placeholder

Per the brand's own content rule ("missing facts get a placeholder, never an
invented line"), every field this build doesn't have a verified source for —
prices, product renders, campaign photography, the two unnamed launch
products, owner bios, reviews, legal copy — renders as a dashed
`ContentPlaceholder`, not filled-in copy. Confirmed brand facts (founding
story, founder name/title, Durban ↔ Mumbai geography, the five known range
products, the positioning line) are used as supplied in
`design-system/guidelines/10-audit.md`.

## Production note

`design-system/guidelines/60-build-standards.md` specifies Next.js + GSAP +
Lenis for the production build (pinned/scrubbed scroll sequences, image
optimization, route-level code splitting). This repo is a static, dependency-free
implementation of the same tokens/components/sitemap so it can run and be
reviewed with zero setup; the pinned scroll choreography in the guidelines
(e.g. the homepage launch reveal) is simplified here to a plain reveal-on-scroll.
