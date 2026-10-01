# 02 — Sitemap & homepage architecture

## Sitemap

| URL | Page | Theme lead |
| --- | --- | --- |
| `/` | Home | Night |
| `/new` | Launch experience (two new products) | Night |
| `/shop` | The Fully Dosed System (range) | Night |
| `/shop/[category]` | Protein · Performance · Recovery · Daily Nutrition · New | Night |
| `/products/[slug]` | Product detail | Night hero → Day detail |
| `/our-story` | About / founder / owners | Day |
| `/science` | Formulation principles | Day |
| `/community` | Stay Fully Dosed | Night |
| `/support`, `/contact`, `/legal/*` | Utility | Day |

## Navigation

- Desktop: logo (left) · SHOP · NEW · PERFORMANCE · OUR STORY · SCIENCE · COMMUNITY · (right) search · account · cart with count.
- `NEW` carries a volt dot until both launch products are live.
- Transparent over the hero; after 80px of scroll it becomes `surface-raised` with a `line` hairline and shrinks from 88px to 64px tall.
- Hides on scroll-down, returns on scroll-up. A 2px `volt` scroll-progress bar runs along its bottom edge.
- Mobile: logo + cart + menu. Menu opens full-screen on `night-000`; links set in `display-l`, staggered in; utility links and Instagram at the bottom; the logo mark watermark bottom-right.

## Homepage — eleven acts

Scroll story: **reveal → launch → belief → people → origin → proof → performance → system → voices → community → shop.**

| # | Act | Theme | Content | Key motion |
| --- | --- | --- | --- | --- |
| 1 | Hero | Night / `surface-deep` | `FULLY / DOSED.` (`display-mega`) · lead "Science-driven performance nutrition. Built for those who refuse to stay average." · SHOP THE RANGE → · DISCOVER FULLY DOSED | Load sequence below |
| 2 | The launch | Night | Eyebrow `NEW DROP` · `THE NEXT LEVEL HAS ARRIVED.` · Product 01 then Product 02 as hero objects | Pinned, scroll-scrubbed product reveal |
| 3 | Manifesto | Day | `SCIENCE.` `INTEGRITY.` `PERFORMANCE.` one word per viewport-height step, then 3 lines of brand story | Word-by-word mask reveal |
| 4 | The mind behind the formula | Day | Large editorial portrait of Mario Van Biljon, title, short bio, approved quote; link to Our Story | Image mask wipe, portrait parallax 6% |
| 5 | Born from experience | Night | `BORN FROM EXPERIENCE. / BUILT FOR PERFORMANCE.` · route line DURBAN → MUMBAI → THE WORLD | SVG line draws on scroll; city labels in `meta` |
| 6 | No hype. Just formulation. | Day | Formulation principles as expandable cards: dose · transparency · formulation · testing · quality | Card expands, product responds (rotates 8°) |
| 7 | Train. Recover. Perform. Repeat. | Night | Four full-bleed campaign frames, one word each (`display-xl`) | Horizontal scroll on desktop, vertical stack on mobile |
| 8 | The Fully Dosed System | Night | Category tabs PROTEIN · PERFORMANCE · RECOVERY · DAILY NUTRITION · NEW; ProductCard rail | Hover: rotate, dose callout, background shift |
| 9 | Voices | Day | Editorial statement `BUILT FOR PEOPLE WHO TAKE THEIR PERFORMANCE SERIOUSLY.` + verified reviews / athlete content | Counters only for supplied, verified numbers |
| 10 | Stay Fully Dosed | Night | Community grid (Instagram @fullydosedindia) | Staggered masonry, slow parallax columns |
| 11 | Final CTA | Night / `surface-deep` | `READY / TO / UP YOUR GAME?` (`display-slant` on the last line) · SHOP FULLY DOSED → | Slow drifting grain + light sweep |

Then the footer (see below).

### Hero load sequence (≈ 3.2s, skippable, never blocks interaction)

| t | Beat |
| --- | --- |
| 0.0s | `night-000` screen |
| 0.2s | Logo mark fades in centre, scales 0.9 → 1 |
| 0.8s | Mark exits up; `FULLY` and `DOSED.` rise from masks (80ms stagger) |
| 1.3s | Product emerges from darkness: opacity 0 → 1, translateY 40px → 0, scale 0.94 → 1 |
| 1.8s | Light sweep: a soft diagonal highlight crosses the product (CSS gradient mask, 900ms) |
| 2.2s | Background plate (Durban coastline at dawn) resolves from 0 → 35% opacity under a black gradient |
| 2.6s | Lead line and CTAs fade up |
| 3.0s | Scroll indicator starts its loop |

The sequence plays once per session (sessionStorage flag, wrapped in try/catch); reduced motion shows the final frame immediately.

### Launch reveal (act 2)

- Section pins for ~250vh. Product 01 starts small and blurred in the background (scale 0.6, blur 8px), scales to 1 and rotates −6° → 0° as it comes forward; name, positioning line, three benefits and dose highlights reveal around it on a four-point layout.
- At 55% progress, Product 01 slides left and dims; Product 02 enters from the right and repeats the beat.
- Each product ends with DISCOVER [PRODUCT] → and its status tag (`AVAILABLE NOW` or `COMING SOON` — from real status only).
- Mobile: no pinning. Each product is a full-screen card with a simple scale-in on enter.

## Footer

- `night-000`. Logo on-dark; `UP YOUR GAME.` in `display-slant` spanning the width.
- Four columns: Shop · Support · Company (Our Story, Science, Community) · Contact.
- Two regional lines in `meta`: `INDIA — MUMBAI` and `SOUTH AFRICA — DURBAN` (addresses from the live site only).
- Newsletter field (email + → button), Instagram link, legal row in `small`.
