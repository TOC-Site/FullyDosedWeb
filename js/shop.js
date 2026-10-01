/* Fully Dosed — The Fully Dosed System (/shop) */
(function () {
  var React = window.React, ReactDOM = window.ReactDOM, h = React.createElement;
  var FD = window.FullyDosed;
  var PRODUCTS = window.FD_PRODUCTS;

  function Hero() {
    return h('section', { className: 'hero', 'data-theme': 'night', style: { minHeight: '52vh' } },
      h('div', { className: 'hero-plate', 'aria-hidden': 'true' }),
      h('div', { className: 'hero-content' }, h(FD.DisplayHeadline, { as: 'h1', size: 'l', lines: ['The Fully Dosed', 'System.'] })));
  }

  function Range() {
    var list = Object.keys(PRODUCTS).map(function (slug) { return PRODUCTS[slug]; });
    return h('section', { className: 'section reveal', 'data-theme': 'night' },
      h('div', { className: 'wrap' },
        h('div', { className: 'product-grid' },
          list.map(function (p) {
            var size = p.sizes.filter(function (s) { return s.id === p.heroSize; })[0];
            return h(FD.ProductCard, {
              key: p.slug, name: p.name, category: p.tagline, href: 'products/' + p.slug + '.html',
              price: '[PRICE]', dose: size.protein + ' protein', cta: 'Discover',
              image: window.FD_PRODUCT_IMAGE(p.slug, p.heroSize, p.heroFlavor, '-card'), imageAlt: p.name
            });
          }))));
  }

  function App() {
    return h(React.Fragment, null,
      h(FDSite.SiteNav, null),
      h('main', { id: 'main' }, h(Hero, null), h(Range, null)),
      h(FDSite.SiteFooter, null));
  }

  ReactDOM.createRoot(document.getElementById('app')).render(h(App));
  FDSite.initGrain();
  requestAnimationFrame(function () { setTimeout(FDSite.initReveal, 50); });
})();
