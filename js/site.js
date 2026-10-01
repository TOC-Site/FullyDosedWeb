/* Fully Dosed — shared site chrome: NavBar/Footer wiring, scroll progress, reveal-on-scroll, grain overlay. */
(function () {
  var React = window.React, h = React.createElement;
  var FD = window.FullyDosed;
  var BASE = window.FD_BASE || '';

  var NAV_LINKS = [
    { label: 'Shop', href: BASE + 'shop.html' },
    { label: 'New', href: BASE + 'new.html', isNew: true },
    { label: 'Performance', href: BASE + 'shop.html' },
    { label: 'Our Story', href: BASE + 'our-story.html' },
    { label: 'Science', href: BASE + 'science.html' },
    { label: 'Community', href: BASE + 'community.html' }
  ];

  function useScrollState() {
    var pair = React.useState({ solid: false, progress: 0 });
    var s = pair[0], setS = pair[1];
    React.useEffect(function () {
      var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      function onScroll() {
        var doc = document.documentElement;
        var top = window.scrollY || doc.scrollTop || 0;
        var height = doc.scrollHeight - doc.clientHeight;
        setS({ solid: top > 80, progress: height > 0 ? Math.min(1, top / height) : 0 });
      }
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
      if (!reduced) window.addEventListener('resize', onScroll);
      return function () {
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onScroll);
      };
    }, []);
    return s;
  }

  function MobileMenu(props) {
    if (!props.open) return null;
    return h('div', {
      role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menu',
      style: {
        position: 'fixed', inset: 0, zIndex: 'var(--z-drawer)', background: 'var(--night-000)',
        color: 'var(--bone-100)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
        padding: 'var(--space-6) var(--space-5)'
      }
    },
      h('div', { style: { display: 'flex', justifyContent: 'flex-end' } },
        h('button', {
          className: 'fd-nav-icon', 'aria-label': 'Close menu', onClick: props.onClose,
          style: { background: 'none', border: 0, color: 'var(--bone-100)', fontSize: 28, cursor: 'pointer' }
        }, '×')),
      h('nav', { 'aria-label': 'Mobile', style: { display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' } },
        NAV_LINKS.map(function (l) {
          return h('a', { key: l.label, href: l.href, className: 'display-l', style: { textDecoration: 'none', color: 'var(--bone-100)' } }, l.label);
        })),
      h('div', { className: 'small', style: { color: 'var(--stone-500)', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' } },
        h('a', { href: BASE + 'support.html', style: { textDecoration: 'none' } }, 'Support'),
        h('a', { href: 'https://instagram.com/fullydosedindia', target: '_blank', rel: 'noreferrer', style: { textDecoration: 'none' } }, '↗ Instagram')));
  }

  function SiteNav(props) {
    var scroll = useScrollState();
    var menu = React.useState(false);
    var open = menu[0], setOpen = menu[1];
    var logo = BASE + 'assets/logos/fully-dosed-logo-on-dark.png';
    return h('div', { className: 'fd-nav-shell' + (scroll.solid ? ' is-solid' : ''), 'data-theme': 'night' },
      h(FD.NavBar, { logoSrc: logo, links: NAV_LINKS, solid: scroll.solid, cartCount: 0, progress: scroll.progress, onMenu: function () { setOpen(true); } }),
      h(MobileMenu, { open: open, onClose: function () { setOpen(false); } }));
  }

  function SiteFooter() {
    return h('footer', { className: 'site-footer', 'data-theme': 'night' },
      h('div', { className: 'wrap' },
        h('img', { src: BASE + 'assets/logos/fully-dosed-logo-on-dark.png', alt: 'Fully Dosed', style: { height: 32, marginBottom: 'var(--space-6)' } }),
        h('p', { className: 'display-slant display-m' }, 'Up your game.'),
        h('div', { className: 'footer-cols' },
          h('div', null, h('h3', null, 'Shop'),
            h('ul', null,
              h('li', null, h('a', { href: BASE + 'shop.html' }, 'The Range')),
              h('li', null, h('a', { href: BASE + 'new.html' }, 'New Drops')),
              h('li', null, h('a', { href: BASE + 'shop.html#performance' }, 'Performance')))),
          h('div', null, h('h3', null, 'Support'),
            h('ul', null,
              h('li', null, h('a', { href: BASE + 'support.html' }, 'Help & FAQ')),
              h('li', null, h('a', { href: BASE + 'support.html#contact' }, 'Contact')),
              h('li', null, h('a', { href: BASE + 'support.html#shipping' }, 'Shipping')))),
          h('div', null, h('h3', null, 'Company'),
            h('ul', null,
              h('li', null, h('a', { href: BASE + 'our-story.html' }, 'Our Story')),
              h('li', null, h('a', { href: BASE + 'science.html' }, 'Science')),
              h('li', null, h('a', { href: BASE + 'community.html' }, 'Community')))),
          h('div', null, h('h3', null, 'Contact'),
            h('ul', { className: 'meta' },
              h('li', null, 'INDIA — MUMBAI'),
              h('li', null, 'SOUTH AFRICA — DURBAN'),
              h('li', null, h('a', { href: 'https://instagram.com/fullydosedindia', target: '_blank', rel: 'noreferrer' }, '↗ Instagram'))))),
        h('div', { className: 'newsletter' },
          h('input', { type: 'email', placeholder: 'Your email', 'aria-label': 'Email for newsletter' }),
          h('button', { type: 'submit', 'aria-label': 'Subscribe' }, '→')),
        h('div', { className: 'footer-meta small' },
          h('span', null, '© ', new Date().getFullYear(), ' Fully Dosed. Part of the MyBodyGuru family.'),
          h('span', null,
            h('a', { href: BASE + 'legal/privacy.html', style: { marginRight: 'var(--space-4)' } }, 'Privacy'),
            h('a', { href: BASE + 'legal/terms.html' }, 'Terms')))));
  }

  function setupHeadlineStagger() {
    document.querySelectorAll('.fd-dh').forEach(function (dh) {
      var lines = dh.querySelectorAll('.fd-dh-line > span');
      lines.forEach(function (span, i) { span.style.transitionDelay = (i * 80) + 'ms'; });
    });
  }

  function initReveal() {
    setupHeadlineStagger();
    var targets = '.reveal, .route-line, .fd-dh';
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !('IntersectionObserver' in window)) {
      document.querySelectorAll(targets).forEach(function (el) { el.classList.add('is-visible', 'is-revealed'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible', 'is-revealed');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.2 });
    document.querySelectorAll(targets).forEach(function (el) { io.observe(el); });
  }

  function initGrain() {
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'grain');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<filter id="fd-grain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#fd-grain)"/>';
    document.body.appendChild(svg);
  }

  window.FDSite = { SiteNav: SiteNav, SiteFooter: SiteFooter, initReveal: initReveal, initGrain: initGrain, NAV_LINKS: NAV_LINKS };
})();
