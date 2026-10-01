/* Fully Dosed — product detail page, shared renderer driven by FD_PRODUCTS (js/products-data.js). */
(function () {
  var React = window.React, ReactDOM = window.ReactDOM, h = React.createElement;
  var FD = window.FullyDosed;
  var BASE = window.FD_BASE || '';
  var slug = document.body.getAttribute('data-slug');
  var product = window.FD_PRODUCTS[slug];

  function img(sizeId, flavorId, variant) { return BASE + window.FD_PRODUCT_IMAGE(slug, sizeId, flavorId, variant); }

  function AboveFold() {
    var sizeState = React.useState(product.heroSize);
    var size = sizeState[0], setSize = sizeState[1];
    var flavorState = React.useState(product.heroFlavor);
    var flavor = flavorState[0], setFlavor = flavorState[1];
    var sizeData = product.sizes.filter(function (s) { return s.id === size; })[0];
    var flavorData = product.flavors.filter(function (f) { return f.id === flavor; })[0];

    return h('section', { className: 'section section-tight reveal', 'data-theme': 'night' },
      h('div', { className: 'wrap grid-12' },
        h('div', { className: 'col-span-7' },
          h('div', { className: 'pdp-stage' },
            h('img', { src: img(size, flavor), alt: product.name + ' — ' + flavorData.name, style: { maxWidth: '72%', maxHeight: '85%' } }))),
        h('div', { className: 'col-span-5' },
          h('div', { className: 'buy-box' },
            h('span', { className: 'meta', style: { color: 'var(--ink-muted)' } }, product.badges.join(' · ')),
            h('h1', { className: 'display-m' }, product.name),
            h('p', { className: 'lead', style: { color: 'var(--ink-muted)' } }, product.tagline),
            h(FD.ContentPlaceholder, { field: 'PRICE' }),
            h('div', null,
              h('span', { className: 'small', style: { color: 'var(--ink-muted)', display: 'block', marginBottom: 'var(--space-2)' } }, 'Flavour — ' + flavorData.name),
              h('div', { className: 'swatches' },
                product.flavors.map(function (f) {
                  return h('button', {
                    key: f.id, type: 'button', className: 'swatch', 'aria-label': f.name, 'aria-pressed': f.id === flavor,
                    style: { background: f.swatch }, onClick: function () { setFlavor(f.id); }
                  });
                }))),
            h('div', null,
              h('span', { className: 'small', style: { color: 'var(--ink-muted)', display: 'block', marginBottom: 'var(--space-2)' } }, 'Size'),
              h('div', { style: { display: 'flex', gap: 'var(--space-3)', flexWrap: 'wrap' } },
                product.sizes.map(function (s) {
                  return h('button', {
                    key: s.id, type: 'button', 'aria-pressed': s.id === size, onClick: function () { setSize(s.id); },
                    style: {
                      background: s.id === size ? 'var(--volt)' : 'none', color: s.id === size ? 'var(--on-accent)' : 'var(--ink)',
                      border: '1px solid ' + (s.id === size ? 'var(--volt)' : 'var(--line-strong)'), fontFamily: 'var(--font-display)',
                      fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', fontSize: 13, padding: '8px 16px', cursor: 'pointer'
                    }
                  }, s.label);
                }))),
            h('p', { className: 'small', style: { color: 'var(--ink-muted)' } }, sizeData.servings + ' servings · ' + sizeData.netWeight),
            h(FD.Tag, { tone: 'outline' }, 'Status pending'),
            h('div', { style: { display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap' } },
              h(FD.Button, { variant: 'primary' }, 'Add to cart'),
              h(FD.Button, { variant: 'secondary' }, 'Buy now')),
            h('p', { className: 'small', style: { color: 'var(--ink-muted)' } }, 'Delivery details supplied once the catalogue is live.')),
          h(Formulation, { sizeData: sizeData }))));
  }

  function Formulation(props) {
    var s = props.sizeData;
    return h('div', { style: { marginTop: 'var(--space-8)' } },
      h('span', { className: 'dose-xl' }, s.protein),
      h('p', { className: 'small', style: { color: 'var(--ink-muted)' } }, 'Protein ' + product.servingLabel.toLowerCase()),
      h('div', { style: { marginTop: 'var(--space-6)', maxWidth: 460 } },
        h(FD.DoseTable, {
          caption: 'As declared on pack — full ingredient panel to follow', servingLabel: product.servingLabel,
          rows: [
            { ingredient: 'Protein', dose: s.protein },
            { ingredient: 'BCAAs', note: 'Naturally occurring', dose: s.bcaa },
            { ingredient: 'Glutamine / Glutamic acid', note: 'Naturally occurring', dose: s.glutamine }
          ]
        })));
  }

  function WhyItExists() {
    return h('section', { className: 'section reveal', 'data-theme': 'day' },
      h('div', { className: 'wrap' },
        h('h2', { className: 'display-s' }, 'Why it exists'),
        h('p', { className: 'text-body', style: { marginTop: 'var(--space-4)', color: 'var(--ink-muted)' } }, 'Formulated so the dose on the label is the dose that works — every ingredient, every amount, on the record.')));
  }

  function HowToUse() {
    var steps = ['Add one scoop to 200–250 ml of water or milk.', 'Shake or blend until smooth.', 'Take as directed on the pack.'];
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
    var other = Object.keys(window.FD_PRODUCTS).filter(function (s) { return s !== slug; }).map(function (s) { return window.FD_PRODUCTS[s]; });
    return h('section', { className: 'section reveal', 'data-theme': 'night' },
      h('div', { className: 'wrap' },
        h('h2', { className: 'display-s', style: { marginBottom: 'var(--space-6)' } }, 'Pairs with'),
        h('div', { className: 'rail' },
          other.map(function (p) {
            return h(FD.ProductCard, {
              key: p.slug, name: p.name, category: p.tagline, href: BASE + 'products/' + p.slug + '.html',
              price: '[PRICE]', dose: p.sizes[0].protein + ' protein', image: BASE + window.FD_PRODUCT_IMAGE(p.slug, p.heroSize, p.heroFlavor, '-card'), imageAlt: p.name
            });
          }))));
  }

  function App() {
    return h(React.Fragment, null,
      h(FDSite.SiteNav, null),
      h('main', { id: 'main' },
        h(AboveFold, null), h(WhyItExists, null), h(HowToUse, null), h(WhoItsFor, null), h(Science, null), h(Reviews, null), h(Related, null)),
      h(FDSite.SiteFooter, null));
  }

  ReactDOM.createRoot(document.getElementById('app')).render(h(App));
  FDSite.initGrain();
  requestAnimationFrame(function () { setTimeout(FDSite.initReveal, 50); });
})();
