/* Fully Dosed — The launch experience (/new), per design-system/guidelines/30-launch.md */
(function () {
  var React = window.React, ReactDOM = window.ReactDOM, h = React.createElement;
  var FD = window.FullyDosed;

  function Section(props) {
    var cls = 'section reveal' + (props.deep ? ' section-deep' : '');
    return h('section', { className: cls, 'data-theme': props.theme }, h('div', { className: 'wrap' }, props.children));
  }

  function Opening() {
    return h('section', { className: 'hero', 'data-theme': 'night', style: { minHeight: '70vh' } },
      h('div', { className: 'hero-plate', 'aria-hidden': 'true' }),
      h('div', { className: 'hero-content' },
        h('span', { className: 'meta', style: { color: 'var(--ink-muted)' } }, '02 NEW DROPS · COMING SOON'),
        h(FD.DisplayHeadline, { as: 'h1', size: 'xl', lines: ['The wait', 'is over.'] })));
  }

  function ProductReveal(props) {
    return h(Section, { theme: 'night' },
      h('div', { className: 'grid-12' },
        h('div', { className: 'col-span-6' }, h('div', { className: 'pdp-stage' }, h(FD.ContentPlaceholder, { field: 'PRODUCT RENDER', note: 'Transparent cut-out on studio black', ratio: '4 / 5' }))),
        h('div', { className: 'col-span-6' },
          h('span', { className: 'eyebrow' }, 'New drop · ' + props.index),
          h(FD.ContentPlaceholder, { field: 'PRODUCT ' + props.index + ' NAME' }),
          h('div', { style: { marginTop: 'var(--space-4)' } }, h(FD.ContentPlaceholder, { field: 'POSITIONING LINE', note: '“Formulated for …”' })),
          h('div', { style: { marginTop: 'var(--space-5)' } }, h(FD.Tag, { tone: 'outline' }, 'Coming soon')),
          h('p', { className: 'text-body', style: { marginTop: 'var(--space-5)', color: 'var(--ink-muted)' } }, 'Why it exists: launch story pending from the client.'),
          h('div', { style: { marginTop: 'var(--space-5)' } },
            h('span', { className: 'dose-xl' }, '—'),
            h('p', { className: 'small', style: { color: 'var(--ink-muted)' } }, 'Ingredient panel published once the approved label is supplied.')),
          h('div', { style: { marginTop: 'var(--space-6)', display: 'flex', gap: 'var(--space-4)' } },
            h(FD.Button, { variant: 'secondary' }, 'Notify me')))));
  }

  function SideBySide() {
    return h(Section, { theme: 'night', deep: true },
      h(FD.DisplayHeadline, { as: 'h2', size: 'm', lines: ['Who each one', 'is for.'] }),
      h('div', { className: 'grid-12', style: { marginTop: 'var(--space-7)' } },
        h('div', { className: 'col-span-6' }, h(FD.ContentPlaceholder, { field: 'PRODUCT 01 — WHO IT’S FOR / WHEN TO TAKE IT' })),
        h('div', { className: 'col-span-6' }, h(FD.ContentPlaceholder, { field: 'PRODUCT 02 — WHO IT’S FOR / WHEN TO TAKE IT' }))));
  }

  function CTA() {
    return h('section', { className: 'section section-deep reveal', 'data-theme': 'night', style: { textAlign: 'center' } },
      h('div', { className: 'wrap' },
        h(FD.DisplayHeadline, { as: 'h2', size: 'l', lines: ['Built for', 'what’s next.'] }),
        h('div', { style: { marginTop: 'var(--space-7)', display: 'flex', justifyContent: 'center' } },
          h(FD.Button, { variant: 'primary', size: 'lg', href: 'shop.html' }, 'Shop the new drop'))));
  }

  function App() {
    return h(React.Fragment, null,
      h(FDSite.SiteNav, null),
      h('main', { id: 'main' },
        h(Opening, null),
        h(ProductReveal, { index: '01' }),
        h(ProductReveal, { index: '02' }),
        h(SideBySide, null),
        h(CTA, null)),
      h(FDSite.SiteFooter, null));
  }

  ReactDOM.createRoot(document.getElementById('app')).render(h(App));
  FDSite.initGrain();
  requestAnimationFrame(function () { setTimeout(FDSite.initReveal, 50); });
})();
