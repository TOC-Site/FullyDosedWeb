**South African performance culture × premium sports nutrition × luxury editorial × cinematic motion.** Black, bone and one bolt of volt. Everything else is photography and the product.

The single reaction every screen must earn: **"This is a serious performance brand."**

## Brand truth

- The positioning line is **Science + Integrity = Results**. Every page is a proof of one of those three words.
- The founding idea (verified from the brand's own story): Fully Dosed exists because too many supplements use proven ingredients at ineffective doses. The brand's promise is the opposite — the dose on the label is the dose that works.
- Founder: **Mario Van Biljon**, microbiologist, South Africa. Title on the India site: *Founder & Chief Scientific Officer*.
- Geography: South African formulation roots (Durban) with an active India presence (Mumbai). Express it as a journey, never as logistics.
- Use only facts the brand has published or supplied. Missing facts get a `ContentPlaceholder`, never an invented line.

## Content fundamentals

**Voice:** short, confident, direct, intelligent. A coach who has read the research, not a hype man.

- Headlines are UPPERCASE, end with a full stop, and rarely run past five words: `UP YOUR GAME.` `NO SHORTCUTS.` `BUILT FOR THE WORK.` `KNOW WHAT'S IN YOUR SCOOP.` `PERFORMANCE DOESN'T HAPPEN BY ACCIDENT.`
- Break display lines by meaning, one idea per line: `STAY / FULLY / DOSED.`
- Body copy is sentence case, second person ("you"), present tense. One idea per sentence. Numbers as numerals with units (`5 g`, `3,000 mg`).
- The brand speaks as "we" only in the founder and About chapters.
- **Banned phrases:** "we are passionate about", "we believe in empowering", "take your fitness journey to the next level", "game-changer", "unleash", "beast mode", "revolutionary", "#1", "clinically proven" (unless a specific study is supplied and cited).
- **Never invent:** owners, credentials, certifications, awards, product or ingredient claims, customer numbers, athlete endorsements, statistics, lab claims, launch dates, reviews. Use `ContentPlaceholder` with the exact missing field.
- No emoji anywhere. No exclamation marks in headlines.

| Instead of | Write |
| --- | --- |
| Take your fitness journey to the next level! | UP YOUR GAME. |
| Our premium formula is packed with powerful ingredients | Every ingredient. Every dose. On the label. |
| Shop our amazing products | SHOP THE RANGE |
| Learn more | DISCOVER NITRO WHEY |

## Color

- The system is **black + bone + volt**. Product packaging is the only other colour on screen; let it bring the colour.
- `volt` (#fff100, sampled from the logo mark) is a fill, not a paint. Primary CTA, the NEW DROP tag, the scroll-progress bar, and at most one highlighted word per display headline on Night. Budget: roughly 5% of any viewport.
- Two themes, set per section with `data-theme`: **Night** (hero, launch, performance, product range, final CTA, footer) and **Day** (manifesto, founder, science explainers, About chapters). The homepage alternates Night → Day → Night to pace the scroll like chapters.
- Text is `ink` on `surface`, `surface-deep` or `surface-raised`; secondary text is `ink-muted` on the same grounds. Both clear 4.5:1 in both themes.
- Never set `volt` as text or thin rules on Day grounds. On Day, volt appears only as a fill behind `on-accent` text or inside a `night-000` chip.
- Status colours: `success` is blue (not green) and `danger` is orange-red; each always carries a word ("In stock", "Out of stock").
- The logo's own yellow-on-white sits below 3:1 against bone. On Day grounds use the logo on a `night-000` plate or at large size only.

## Typography

- **Display:** Barlow Condensed 800/900, uppercase, tight leading (`display-*` styles). It echoes the heavy, fast grotesk of the wordmark without copying it. Oversized type is the main visual device: `display-mega` may bleed off the right edge; crop it, never scale it to fit.
- **Italic, once:** `display-slant` (Barlow Condensed 800 italic) mirrors the logo's forward lean. Use it for `UP YOUR GAME.` and the final CTA only.
- **Text:** Barlow 400/500/600 (`lead`, `body`, `small`, `eyebrow`). Same superfamily as the display, so the page reads as one voice.
- **Data:** IBM Plex Mono (`dose-xl`, `dose`, `meta`) for every number that is a claim — doses, servings, index numbers, route labels. Mono signals "measured, not marketed".
- Responsive scale: display styles step down roughly 0.4× on mobile (each style's usage names its mobile size). Implement as `clamp()` between the two.
- Measure: `lead` ≤ 44ch, `body` ≤ 64ch.

## Layout & spacing

- 12-column grid, `space-7` gutters desktop, `space-6` tablet, `space-4` mobile. Max content width 1440px; display type and imagery may break it to full-bleed.
- Section rhythm: `space-10` top and bottom on desktop, `space-9` on mobile. Major acts on the homepage are separated by `space-11` or by a full-bleed image.
- Asymmetry is the default: headline on columns 1–8, supporting copy on 9–12, product breaking the grid line.
- Corners are square (`radius-0`). `radius-1` only on tags; `radius-pill` only on flavour swatches and the scroll indicator.
- Borders: `line` for hairlines between rows; `line-strong` for controls. No card shadows; `lift` only for floating UI (cart drawer, mobile sticky buy bar).

## Imagery

- Two registers, always paired: **raw South African environment** (Durban coastline at first light, Cape Town mountain ridges, empty coastal roads, concrete city architecture, beach sprints, trail runs, boxing, rugby-strength training) and **studio product photography** (black sweep, single hard key light, one rim light, volt kicker only if it comes from the packaging).
- Grade: deep blacks, warm highlights, desaturated greens, visible film grain. Sunrise and sunset, never midday.
- Athletes are shown working, not posing: mid-effort, sweat, chalk, breath. No mirror selfies, no oiled-bodybuilder stock, no crossed-arm gym portraits.
- No clichés: no safari animals, no tribal patterns, no flag graphics, no map pins. South Africa is felt through light, landscape and attitude.
- Product shots: bottle/tub centred, 3/4 angle, generous negative space; supply transparent PNG/WebP cut-outs so they can sit on any section.
- Until real campaign photography exists, use `ContentPlaceholder` frames with a written art direction line — never generic stock.

## Motion

- Principle: **expensive, not over-animated.** Motion reveals; it never decorates.
- Easing: `cubic-bezier(0.16, 1, 0.3, 1)` (expo-out) for reveals; `cubic-bezier(0.65, 0, 0.35, 1)` for scroll-scrubbed transforms.
- Durations: 160ms micro (hover, press), 480ms UI (menus, drawers), 900–1400ms cinematic (headline and product reveals).
- Display headlines reveal line by line from a mask (translateY 100% → 0, 80ms stagger). Words in the manifesto reveal one at a time.
- Animate `transform` and `opacity` only. No layout-affecting animation.
- `prefers-reduced-motion: reduce` → no scroll-scrubbing, no parallax, no grain animation; content fades in at 200ms. Pinned scroll sections become ordinary stacked sections.
- Film grain: one fixed SVG-noise overlay at 4–6% opacity on Night sections only, `z-grain`, `pointer-events: none`.

## Interaction states

- Primary button: `volt` fill, `on-accent` label; hover fills bottom-up with `ink` (Night) while the label flips to `surface`; arrow nudges 4px right.
- On Day grounds, volt fills (primary button, volt tag) carry a 1px `ink` edge, because volt on bone is about 1:1.
- Secondary button: transparent, `line-strong` border, `ink` label; hover fills with `ink`.
- Focus: 2px solid `focus` ring, 2px offset, on every interactive element. Never removed.
- Magnetic pull on primary CTAs (max 8px travel) on pointer devices only.
- Touch targets ≥ 44 × 44px.

## Iconography

- Line icons, 1.5px stroke, square caps, 24px grid, drawn in `ink`. Recommended set: **Lucide** (search, user, shopping-bag, arrow-right, arrow-up-right, plus, minus, x, menu). No filled or duotone icons, no emoji.
- Arrows are the brand's signature micro-element: `→` after every primary CTA label, `↗` for external links.
- The logo mark (broken triangle) may be used alone as a favicon, loader and section divider watermark at ≤ 6% opacity. Never redraw it; use the supplied files in the Logos group.

## Components

`Button`, `Tag`, `DisplayHeadline`, `NavBar`, `ProductCard`, `DoseTable` and `ContentPlaceholder` form the core kit. Every page template in the guideline sections is built from these plus full-bleed imagery.
