/* Fully Dosed — Our Story (/our-story), per design-system/guidelines/40-our-story.md */
(function () {
  var React = window.React, ReactDOM = window.ReactDOM, h = React.createElement;
  var FD = window.FullyDosed;

  function Section(props) {
    var cls = 'section reveal' + (props.deep ? ' section-deep' : '') + (props.className ? ' ' + props.className : '');
    return h('section', { className: cls, 'data-theme': props.theme, id: props.id }, h('div', { className: 'wrap' }, props.children));
  }

  function Hero() {
    return h('section', { className: 'hero', 'data-theme': 'night', style: { minHeight: '72vh' } },
      h('div', { className: 'hero-plate', 'aria-hidden': 'true' }),
      h('div', { className: 'hero-content' }, h(FD.DisplayHeadline, { as: 'h1', size: 'xl', lines: ['Formulated with', 'purpose.'] })));
  }

  function Manifesto() {
    return h(Section, { theme: 'day', id: 'manifesto' },
      h(FD.DisplayHeadline, { as: 'h2', size: 'l', lines: ['Science + Integrity', '= Results.'] }));
  }

  function WhoWeAre() {
    return h(Section, { theme: 'day', id: 'who' },
      h('div', { className: 'grid-12' },
        h('div', { className: 'col-span-8' },
          h('p', { className: 'lead' }, 'Fully Dosed sits within the MyBodyGuru family of brands, built around one idea: the dose on the label should be the dose that works.'),
          h('p', { className: 'text-body', style: { marginTop: 'var(--space-5)', color: 'var(--ink-muted)' } }, 'Too many supplements lean on proven ingredients at ineffective amounts. Fully Dosed was built to do the opposite — effective, high-quality, maximum-value products grounded in evidence.'),
          h('p', { className: 'text-body', style: { marginTop: 'var(--space-5)', color: 'var(--ink-muted)' } }, 'That starts in South Africa and now reaches India through an active Mumbai presence, with the same standard applied on both sides of the ocean.'))));
  }

  function Origin() {
    return h(Section, { theme: 'night', deep: true, id: 'origin' },
      h('span', { className: 'dose-xl', style: { display: 'block', marginBottom: 'var(--space-5)' } }, '2016.'),
      h('p', { className: 'lead', style: { color: 'var(--ink-muted)' } }, 'The year Fully Dosed was founded on a simple frustration: products using proven ingredients at doses too low to do anything.'));
  }

  function Journey() {
    return h(Section, { theme: 'night', id: 'journey' },
      h('div', { className: 'route' },
        h('span', { className: 'meta' }, 'DURBAN'),
        h('span', { className: 'route-line', 'aria-hidden': 'true' }),
        h('span', { className: 'meta' }, 'MUMBAI'),
        h('span', { className: 'route-line', 'aria-hidden': 'true' }),
        h('span', { className: 'meta' }, 'THE WORLD')));
  }

  function ScienceLink() {
    return h(Section, { theme: 'day', id: 'science-link' },
      h(FD.DisplayHeadline, { as: 'h2', size: 'm', lines: ['Science and', 'formulation.'] }),
      h('div', { style: { marginTop: 'var(--space-5)' } }, h(FD.Button, { variant: 'ghost', href: 'science.html' }, 'See the formulation principles')));
  }

  function Founder() {
    return h(Section, { theme: 'day', id: 'founder' },
      h('div', { className: 'spread' },
        h('div', { className: 'pdp-stage', style: { aspectRatio: '4 / 5' } },
          h(FD.ContentPlaceholder, { field: 'PORTRAIT — MARIO VAN BILJON, APPROVED', note: 'Full-height editorial portrait, black-and-white or warm-graded, hard side light', ratio: '4 / 5' })),
        h('div', null,
          h('span', { className: 'eyebrow' }, 'The mind behind the formula'),
          h(FD.DisplayHeadline, { as: 'h2', size: 'm', lines: ['Mario Van Biljon'] }),
          h('p', { className: 'label', style: { color: 'var(--ink-muted)', margin: 'var(--space-3) 0 var(--space-5)' } }, 'Founder & Chief Scientific Officer'),
          h('p', { className: 'text-body' }, 'A qualified microbiologist with 20+ years in South African sports nutrition, Mario founded Fully Dosed in 2016.'),
          h('p', { className: 'pull-quote', style: { margin: 'var(--space-6) 0 var(--space-2)' } }, '“I personally use every one of our products because this isn’t just a business to me, I live this.”'),
          h('p', { className: 'small', style: { color: 'var(--ink-muted)' } }, '— Mario Van Biljon, fullydosed.com (pending confirmation for reuse on this site)'))));
  }

  function Owners() {
    return h(Section, { theme: 'day', id: 'owners' },
      h(FD.DisplayHeadline, { as: 'h2', size: 'm', lines: ['The people behind', 'the formula.'] }),
      h('p', { className: 'small', style: { color: 'var(--ink-muted)', margin: 'var(--space-4) 0 var(--space-7)' } }, 'Section held behind a CMS preview flag until the client supplies and approves this content.'),
      h('div', { className: 'spread spread-reverse' },
        h('div', { className: 'pdp-stage', style: { aspectRatio: '4 / 5' } }, h(FD.ContentPlaceholder, { field: 'PORTRAIT', ratio: '4 / 5' })),
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' } },
          h(FD.ContentPlaceholder, { field: 'OWNER NAME' }),
          h(FD.ContentPlaceholder, { field: 'ROLE' }),
          h(FD.ContentPlaceholder, { field: 'SHORT BIO' }),
          h(FD.ContentPlaceholder, { field: 'QUOTE' }))));
  }

  function Values() {
    var values = ['No shortcuts.', 'Know what’s in your scoop.', 'Less plastic.'];
    return h(Section, { theme: 'night', id: 'values' },
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' } },
        values.map(function (v) { return h('span', { key: v, className: 'display-l' }, v); })));
  }

  function Community() {
    return h(Section, { theme: 'night', id: 'community' },
      h(FD.DisplayHeadline, { as: 'h2', size: 'l', lines: ['Stay', 'Fully Dosed.'] }),
      h('p', { className: 'small', style: { color: 'var(--ink-muted)', margin: 'var(--space-3) 0 var(--space-7)' } }, '↗ @fullydosedindia'),
      h('div', { className: 'community-grid' },
        [1, 2, 3, 4].map(function (i) { return h('div', { key: i }, h(FD.ContentPlaceholder, { field: 'COMMUNITY PHOTO', style: { height: '100%' } })); })));
  }

  function CTA() {
    return h('section', { className: 'section section-deep reveal', 'data-theme': 'night', style: { textAlign: 'center' } },
      h('div', { className: 'wrap' }, h(FD.Button, { variant: 'primary', size: 'lg', href: 'shop.html' }, 'Shop the range')));
  }

  function App() {
    return h(React.Fragment, null,
      h(FDSite.SiteNav, null),
      h('main', { id: 'main' },
        h(Hero, null), h(Manifesto, null), h(WhoWeAre, null), h(Origin, null), h(Journey, null),
        h(ScienceLink, null), h(Founder, null), h(Owners, null), h(Values, null), h(Community, null), h(CTA, null)),
      h(FDSite.SiteFooter, null));
  }

  ReactDOM.createRoot(document.getElementById('app')).render(h(App));
  FDSite.initGrain();
  requestAnimationFrame(function () { setTimeout(FDSite.initReveal, 50); });
})();
