# 06 — Build standards: responsive, performance, accessibility, SEO

## Stack

Next.js (App Router) · React · TypeScript · Tailwind CSS mapped to these tokens (`tokens.css` custom properties → `theme.extend`) · GSAP + ScrollTrigger for pinned/scrubbed sequences · CSS transitions for micro-interactions · Lenis for smooth scroll (disabled under reduced motion). No Three.js unless a supplied 3D product model needs it.

## Breakpoints

| Name | Min width | Gutter | Display scale |
| --- | --- | --- | --- |
| mobile | 0 | `space-4` | ×0.4 |
| tablet | 768px | `space-6` | ×0.6 |
| laptop | 1024px | `space-7` | ×0.8 |
| desktop | 1440px | `space-7` | ×1 |

Mobile is designed, not shrunk: vertical crops (4:5) of every campaign image, no pinned sections, horizontal product rails with scroll-snap, bottom-anchored primary CTAs.

## Performance budget

- LCP < 2.0s on 4G mid-range Android; CLS < 0.05; INP < 200ms.
- Initial JS < 150 KB gzipped; GSAP loaded only on routes that pin.
- Hero LCP element is the headline text (not the product image) so it paints instantly; the product image is AVIF/WebP with `fetchpriority="high"`.
- All other imagery lazy-loaded with `sizes`/`srcset` and explicit aspect ratios.
- Fonts: the nine woff2 files in `fonts/`, `font-display: swap`, preload only Barlow Condensed 900 and Barlow 400.
- Teaser videos: ≤ 3 MB, muted, poster first, only play in viewport.
- Animations use `transform`/`opacity`; `will-change` applied only during the animation.

## Accessibility

- WCAG 2.2 AA. Every text pair in tokens clears 4.5:1 in both themes.
- Visible 2px `focus` ring everywhere; skip-to-content link; nav and menu fully keyboard operable; cart drawer traps focus.
- Display headlines split for animation keep the full sentence in an `aria-label` on the parent; split spans `aria-hidden`.
- `prefers-reduced-motion` honoured as described in the README Motion section.
- Alt text describes the product and flavour, or the scene (e.g. "Runner on Durban beachfront at sunrise").

## SEO

- Per-page `metadata` (title ≤ 60 chars, description ≤ 155), Open Graph + Twitter images per product.
- JSON-LD: `Organization` (with India and South Africa `address` only from supplied data), `WebSite` + `SearchAction`, `Product`, `BreadcrumbList`.
- One `h1` per page (the hero display line); semantic landmarks.
- Clean URLs as in the sitemap; `sitemap.xml` and `robots.txt` generated at build.
