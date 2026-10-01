/* Fully Dosed — Product detail: Nitro Whey (/products/nitro-whey), per design-system/guidelines/50-product-page.md */
(function () {
  var React = window.React, ReactDOM = window.ReactDOM, h = React.createElement;
  var FD = window.FullyDosed;
  var BASE = window.FD_BASE || '';

  function AboveFold() {
    return h('section', { className: 'section section-tight reveal', 'data-theme': 'night' },
      h('div', { className: 'wrap grid-12' },
        h('div', { className: 'col-span-7' },
          h('div', { className: 'pdp-stage' }, h(FD.ContentPlaceholder, { field: 'PRODUCT RENDER', note: 'Studio black, 3–5 rotation angles, transparent cut-out', ratio: '4 / 5' }))),
        h('div', { className: 'col-span-5' },
          h('div', { className: 'buy-box' },
            h('span', { className: 'meta', style: { color: 'var(--ink-muted)' } }, 'Protein'),
            h('h1', { className: 'display-m' }, 'Nitro Whey'),
            h('p', { className: 'lead', style: { color: 'var(--ink-muted)' } }, 'Know what’s in your scoop.'),
            h(FD.ContentPlaceholder, { field: 'PRICE' }),
            h('div', null,
              h('span', { className: 'small', style: { color: 'var(--ink-muted)', display: 'block', marginBottom: 'var(--space-2)' } }, 'Flavour'),
              h('div', { className: 'swatches' }, h(FD.ContentPlaceholder, { field: 'FLAVOUR SWATCHES', note: 'From the approved catalogue' }))),
            h(FD.Tag, { tone: 'outline' }, 'Status pending'),
            h('div', { style: { display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap' } },
              h(FD.Button, { variant: 'primary' }, 'Add to cart'),
              h(FD.Button, { variant: 'secondary' }, 'Buy now')),
            h('p', { className: 'small', style: { color: 'var(--ink-muted)' } }, 'Delivery details supplied once the catalogue is live.')))));
  }

  function WhyItExists() {
    return h('section', { className: 'section reveal', 'data-theme': 'day' },
      h('div', { className: 'wrap' },
        h('h2', { className: 'display-s' }, 'Why it exists'),
        h('p', { className: 'text-body', style: { marginTop: 'var(--space-4)', color: 'var(--ink-muted)' } }, 'Formulated so the dose on the label is the dose that works — every ingredient, every amount, on the record.')));
  }

  function Formulation() {
    return h('section', { className: 'section reveal', 'data-theme': 'day' },
      h('div', { className: 'wrap' },
        h('h2', { className: 'display-s' }, 'Formulation'),
        h('span', { className: 'dose-xl', style: { display: 'block', margin: 'var(--space-5) 0' } }, '[DOSE]'),
        h('p', { className: 'text-body', style: { color: 'var(--ink-muted)' } }, 'Hero dose and the reasoning behind it, pending the approved label.')));
  }

  function Ingredients() {
    return h('section', { className: 'section reveal', 'data-theme': 'day' },
      h('div', { className: 'wrap' },
        h('h2', { className: 'display-s', style: { marginBottom: 'var(--space-6)' } }, 'Ingredients'),
        h('div', { style: { maxWidth: 560 } },
          h(FD.DoseTable, {
            caption: 'Sample layout — replace with the approved label values', servingLabel: 'Per serving',
            rows: [
              { ingredient: '[Ingredient 01]', note: '[Form / source]', dose: '[0,000 mg]' },
              { ingredient: '[Ingredient 02]', dose: '[0 g]' },
              { ingredient: '[Ingredient 03]', note: '[Form / source]', dose: '[000 mg]' }
            ]
          }))));
  }

  function HowToUse() {
    var steps = ['Mix one scoop with 200–250 ml of water or milk.', 'Shake or blend until smooth.', 'Take as directed on the approved label.'];
    return h('section', { className: 'section reveal', 'data-theme': 'day' },
      h('div', { className: 'wrap' },
        h('h2', { className: 'display-s', style: { marginBottom: 'var(--space-6)' } }, 'How to use'),
        h('div', { className: 'steps' },
          steps.map(function (s, i) {
            return h('div', { key: i, className: 'step' }, h('span', { className: 'step-num' }, '0' + (i + 1)), h('p', { className: 'text-body' }, s));
          }))));
  }

  function WhoItsFor() {
    return h('section', { className: 'section reveal', 'data-theme': 'day' },
      h('div', { className: 'wrap' },
        h('h2', { className: 'display-s', style: { marginBottom: 'var(--space-6)' } }, 'Who it’s for'),
        h('div', { className: 'product-grid' },
          ['Training profile 1', 'Training profile 2', 'Training profile 3'].map(function (t) {
            return h('div', { key: t }, h(FD.ContentPlaceholder, { field: t.toUpperCase(), note: 'Campaign image + description', ratio: '4 / 5' }));
          }))));
  }

  function Science() {
    return h('section', { className: 'section reveal', 'data-theme': 'day' },
      h('div', { className: 'wrap' },
        h('h2', { className: 'display-s', style: { marginBottom: 'var(--space-5)' } }, 'Science'),
        h(FD.ContentPlaceholder, { field: 'CITATIONS', note: 'Only supplied, peer-reviewed citations.' })));
  }

  function Reviews() {
    return h('section', { className: 'section reveal', 'data-theme': 'day' },
      h('div', { className: 'wrap' },
        h('h2', { className: 'display-s', style: { marginBottom: 'var(--space-4)' } }, 'Reviews'),
        h('p', { className: 'text-body', style: { color: 'var(--ink-muted)' } }, 'Be the first to review.')));
  }

  function Related() {
    var items = [
      { name: 'Ultra Mass', category: 'Protein / Mass' },
      { name: 'Creatine Monohydrate', category: 'Performance' }
    ];
    return h('section', { className: 'section reveal', 'data-theme': 'night' },
      h('div', { className: 'wrap' },
        h('h2', { className: 'display-s', style: { marginBottom: 'var(--space-6)' } }, 'Pairs with'),
        h('div', { className: 'rail' },
          items.map(function (p) { return h(FD.ProductCard, { key: p.name, name: p.name, category: p.category, href: BASE + 'shop.html', price: '[PRICE]', dose: '[DOSE / SERVING]' }); }))));
  }

  function App() {
    return h(React.Fragment, null,
      h(FDSite.SiteNav, null),
      h('main', { id: 'main' },
        h(AboveFold, null), h(WhyItExists, null), h(Formulation, null), h(Ingredients, null),
        h(HowToUse, null), h(WhoItsFor, null), h(Science, null), h(Reviews, null), h(Related, null)),
      h(FDSite.SiteFooter, null));
  }

  ReactDOM.createRoot(document.getElementById('app')).render(h(App));
  FDSite.initGrain();
  requestAnimationFrame(function () { setTimeout(FDSite.initReveal, 50); });
})();
