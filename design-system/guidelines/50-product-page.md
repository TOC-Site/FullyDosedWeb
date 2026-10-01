# 05 — Product detail page (`/products/[slug]`)

Each PDP is a mini campaign with a store bolted to it — conversion first, story second, never lost.

## Above the fold

- Left (7 cols): product on studio black, drag/hover to rotate through 3–5 angles (image sequence, not WebGL); thumbnails beneath.
- Right (5 cols, **sticky on desktop**, `surface-raised`): category eyebrow · name (`display-m`) · positioning line (`lead`) · price · flavour swatches (`radius-pill`) · size selector · quantity · **ADD TO CART** (primary) · BUY NOW (secondary) · stock state with word + `success`/`danger` · delivery note.
- Mobile: image first, then buy box; a `lift` sticky bar with price + ADD TO CART appears once the main button scrolls away.

## Story sections (in order)

1. **WHY IT EXISTS** — one `display-s` line + short paragraph.
2. **FORMULATION** — hero dose in `dose-xl`, one sentence on why that amount.
3. **INGREDIENTS** — full `DoseTable` from the approved label, per serving.
4. **HOW TO USE** — three numbered steps in `meta` + `body`.
5. **WHO IT'S FOR** — up to three training profiles with a campaign image each.
6. **SCIENCE** — expandable references (only supplied citations).
7. **REVIEWS** — verified reviews only; empty state reads "Be the first to review." not fake stars.
8. **RELATED PRODUCTS** — ProductCard rail, "Pairs with" logic from the brand.

## Structured data

`Product` + `Offer` (price, INR, availability) + `AggregateRating` only when real reviews exist + `BreadcrumbList`.
