/* Fully Dosed — Community (/community) */
(function () {
  var React = window.React, ReactDOM = window.ReactDOM, h = React.createElement;
  var FD = window.FullyDosed;

  function Hero() {
    return h('section', { className: 'hero', 'data-theme': 'night', style: { minHeight: '52vh' } },
      h('div', { className: 'hero-plate', 'aria-hidden': 'true' }),
      h('div', { className: 'hero-content' },
        h(FD.DisplayHeadline, { as: 'h1', size: 'l', lines: ['Stay', 'Fully Dosed.'] }),
        h('p', { className: 'small', style: { color: 'var(--ink-muted)', marginTop: 'var(--space-4)' } },
          h('a', { href: 'https://instagram.com/fullydosedindia', target: '_blank', rel: 'noreferrer', style: { textDecoration: 'none' } }, '↗ @fullydosedindia'))));
  }

  function Grid() {
    var tiles = Array.from({ length: 12 }, function (_, i) { return i + 1; });
    return h('section', { className: 'section reveal', 'data-theme': 'night' },
      h('div', { className: 'wrap' },
        h('div', { className: 'community-grid' },
          tiles.map(function (i) { return h('div', { key: i }, h(FD.ContentPlaceholder, { field: 'COMMUNITY PHOTO', style: { height: '100%' } })); }))));
  }

  function CTA() {
    return h('section', { className: 'section section-deep reveal', 'data-theme': 'night', style: { textAlign: 'center' } },
      h('div', { className: 'wrap' }, h(FD.Button, { variant: 'primary', size: 'lg', href: 'shop.html' }, 'Shop Fully Dosed')));
  }

  function App() {
    return h(React.Fragment, null,
      h(FDSite.SiteNav, null),
      h('main', { id: 'main' }, h(Hero, null), h(Grid, null), h(CTA, null)),
      h(FDSite.SiteFooter, null));
  }

  ReactDOM.createRoot(document.getElementById('app')).render(h(App));
  FDSite.initGrain();
  requestAnimationFrame(function () { setTimeout(FDSite.initReveal, 50); });
})();
