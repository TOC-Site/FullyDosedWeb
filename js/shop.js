/* Fully Dosed — The Fully Dosed System (/shop) */
(function () {
  var React = window.React, ReactDOM = window.ReactDOM, h = React.createElement;
  var FD = window.FullyDosed;

  var PRODUCTS = [
    { name: 'Nitro Whey', category: 'Protein', href: 'products/nitro-whey.html' },
    { name: 'Ultra Mass', category: 'Protein / Mass', href: '#' },
    { name: 'Lean Muscle', category: 'Protein', href: '#' },
    { name: 'Creatine Monohydrate', category: 'Performance', href: '#' },
    { name: 'Crea HCL', category: 'Performance', href: '#' }
  ];
  var CATS = ['All', 'Protein', 'Performance', 'Recovery', 'Daily Nutrition', 'New'];

  function Hero() {
    return h('section', { className: 'hero', 'data-theme': 'night', style: { minHeight: '52vh' } },
      h('div', { className: 'hero-plate', 'aria-hidden': 'true' }),
      h('div', { className: 'hero-content' }, h(FD.DisplayHeadline, { as: 'h1', size: 'l', lines: ['The Fully Dosed', 'System.'] })));
  }

  function Range() {
    var active = React.useState('All');
    var cat = active[0], setCat = active[1];
    var shown = cat === 'All' ? PRODUCTS : PRODUCTS.filter(function (p) { return p.category.indexOf(cat) !== -1; });
    return h('section', { className: 'section reveal', 'data-theme': 'night' },
      h('div', { className: 'wrap' },
        h('ul', { className: 'category-tabs' },
          CATS.map(function (c) { return h('li', { key: c }, h('button', { 'aria-pressed': cat === c, onClick: function () { setCat(c); } }, c)); })),
        shown.length
          ? h('div', { className: 'product-grid' },
              shown.map(function (p) {
                return h(FD.ProductCard, { key: p.name, name: p.name, category: p.category, href: p.href, price: '[PRICE]', dose: '[DOSE / SERVING]', cta: 'Discover' });
              }))
          : h('p', { className: 'text-body', style: { color: 'var(--ink-muted)' } }, 'No products in this category yet.')));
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
