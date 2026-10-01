Stacked uppercase display headline, one idea per line, built for masked line-by-line reveals.

- **Provide:** `lines` (array; each becomes a masked line), `size` (`s` 44 · `m` 72 · `l` 112 · `xl` 160 px desktop), `as` (one `h1` per page), optional `eyebrow`, `slant` (the single italic moment per page), `highlight` (index of one line on a `volt` fill — Night sections only).
- The full sentence is exposed as `aria-label`; split lines are `aria-hidden`, so animation libraries can split freely.
- Animate each `.fd-dh-line > span` from `translateY(100%)` to 0 with an 80ms stagger (expo-out). Reduced motion: no transform.
- Scale down on mobile with `clamp()` per the Typography rules.
