/* Fully Dosed — Science (/science): formulation principles */
(function () {
  var React = window.React, ReactDOM = window.ReactDOM, h = React.createElement;
  var FD = window.FullyDosed;

  var PRINCIPLES = [
    { title: 'Dose', body: 'Every label states the exact amount per serving — never a proprietary blend that hides the number.' },
    { title: 'Transparency', body: 'If an ingredient is on the label, its dose is on the label. Nothing is rounded up or buried.' },
    { title: 'Formulation', body: 'Formulas are built around the amounts used in the research, not the amount that is cheapest to include.' },
    { title: 'Testing', body: 'Every batch is checked against its label before it ships.' },
    { title: 'Quality', body: 'Sourcing and packaging decisions are made for the people who have to live with the result — starting with less plastic.' }
  ];

  function Hero() {
    return h('section', { className: 'hero', 'data-theme': 'day', style: { minHeight: '52vh' } },
      h('div', { className: 'hero-content' },
        h(FD.DisplayHeadline, { as: 'h1', size: 'l', lines: ['No hype.', 'Just formulation.'] })));
  }

  function Principles() {
    return h('section', { className: 'section reveal', 'data-theme': 'day' },
      h('div', { className: 'wrap' },
        h('div', { className: 'principle-grid' },
          PRINCIPLES.map(function (p) {
            return h('div', { key: p.title, className: 'principle-card' },
              h('h2', { className: 'heading' }, p.title),
              h('p', { className: 'small', style: { color: 'var(--ink-muted)' } }, p.body));
          }))));
  }

  function References() {
    return h('section', { className: 'section reveal', 'data-theme': 'day' },
      h('div', { className: 'wrap' },
        h('h2', { className: 'display-s' }, 'References'),
        h('div', { style: { marginTop: 'var(--space-5)', maxWidth: 560 } },
          h(FD.ContentPlaceholder, { field: 'CITATIONS', note: 'Expandable list of supplied, peer-reviewed citations only.' }))));
  }

  function CTA() {
    return h('section', { className: 'section section-deep reveal', 'data-theme': 'night', style: { textAlign: 'center' } },
      h('div', { className: 'wrap' }, h(FD.Button, { variant: 'primary', size: 'lg', href: 'shop.html' }, 'Shop the range')));
  }

  function App() {
    return h(React.Fragment, null,
      h(FDSite.SiteNav, null),
      h('main', { id: 'main' }, h(Hero, null), h(Principles, null), h(References, null), h(CTA, null)),
      h(FDSite.SiteFooter, null));
  }

  ReactDOM.createRoot(document.getElementById('app')).render(h(App));
  FDSite.initGrain();
  requestAnimationFrame(function () { setTimeout(FDSite.initReveal, 50); });
})();
