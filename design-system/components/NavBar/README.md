Site header: logo, six primary links, search/account/cart, scroll progress.

- **Provide:** `logoSrc` (on-dark logo for Night, on-light for Day), `solid` (true after 80px of scroll), `cartCount`, `progress` (0–1 page scroll), `onMenu` for the mobile full-screen menu. `links` defaults to SHOP · NEW · PERFORMANCE · OUR STORY · SCIENCE · COMMUNITY.
- The container provides position (`fixed`, `z-nav`), hide-on-scroll-down behaviour and the full-screen mobile menu.
- NEW shows a volt dot while the launch is running; remove it with `isNew: false`.
