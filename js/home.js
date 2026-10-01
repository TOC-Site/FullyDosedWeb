/* Fully Dosed — homepage (11 acts), per design-system/guidelines/20-sitemap-homepage.md */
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

  var PRODUCTS = [
    { name: 'Nitro Whey', category: 'Protein', href: 'products/nitro-whey.html' },
    { name: 'Ultra Mass', category: 'Protein / Mass', href: '#' },
    { name: 'Lean Muscle', category: 'Protein', href: '#' },
    { name: 'Creatine Monohydrate', category: 'Performance', href: '#' },
    { name: 'Crea HCL', category: 'Performance', href: '#' }
  ];

  function Section(props) {
    var cls = 'section reveal' + (props.deep ? ' section-deep' : '') + (props.className ? ' ' + props.className : '');
    return h('section', { className: cls, 'data-theme': props.theme, id: props.id }, h('div', { className: 'wrap' }, props.children));
  }

  function Hero() {
    return h('section', { className: 'hero', 'data-theme': 'night' },
      h('div', { className: 'hero-plate', 'aria-hidden': 'true' }),
      h('div', { className: 'hero-content' },
        h(FD.DisplayHeadline, { as: 'h1', size: 'xl', lines: ['Fully', 'Dosed.'] }),
        h('p', { className: 'lead', style: { color: 'var(--ink-muted)' } }, 'Science-driven performance nutrition. Built for those who refuse to stay average.'),
        h('div', { className: 'hero-ctas' },
          h(FD.Button, { variant: 'primary', size: 'lg', href: 'shop.html' }, 'Shop the range'),
          h(FD.Button, { variant: 'secondary', size: 'lg', href: 'our-story.html' }, 'Discover Fully Dosed'))));
  }

  function LaunchCard(props) {
    return h('div', { className: 'reveal', style: { display: 'grid', gap: 'var(--space-5)' } },
      h('div', { className: 'pdp-stage' }, h(FD.ContentPlaceholder, { field: 'PRODUCT RENDER', note: 'Transparent cut-out on studio black', ratio: '4 / 5' })),
      h('div', null,
        h(FD.Tag, { tone: 'outline' }, 'Coming soon'),
        h('h3', { className: 'heading', style: { margin: 'var(--space-3) 0' } }, props.label),
        h(FD.ContentPlaceholder, { field: 'POSITIONING LINE', note: '“Formulated for …” — supplied by the client' }),
        h('div', { style: { marginTop: 'var(--space-4)' } }, h(FD.Button, { variant: 'ghost' }, 'Discover — details soon'))));
  }

  function Launch() {
    return h(Section, { theme: 'night', id: 'launch' },
      h('span', { className: 'eyebrow' }, 'New drop'),
      h(FD.DisplayHeadline, { as: 'h2', size: 'l', lines: ['The next level', 'has arrived.'] }),
      h('div', { className: 'grid-12', style: { marginTop: 'var(--space-8)' } },
        h('div', { className: 'col-span-6' }, h(LaunchCard, { label: 'Product 01' })),
        h('div', { className: 'col-span-6' }, h(LaunchCard, { label: 'Product 02' }))));
  }

  function Manifesto() {
    return h(Section, { theme: 'day', id: 'manifesto' },
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', marginBottom: 'var(--space-8)' } },
        h('span', { className: 'display-xl manifesto-word' }, 'Science.'),
        h('span', { className: 'display-xl manifesto-word' }, 'Integrity.'),
        h('span', { className: 'display-xl manifesto-word' }, 'Performance.')),
      h('div', { className: 'grid-12' },
        h('div', { className: 'col-span-8' },
          h('p', { className: 'lead' }, 'Fully Dosed exists because too many supplements use proven ingredients at ineffective doses. Our promise runs the other way: the dose on the label is the dose that works.'),
          h('p', { className: 'text-body', style: { marginTop: 'var(--space-5)', color: 'var(--ink-muted)' } }, 'Founded in 2016 by a microbiologist who was done watching the industry round numbers down. Every formula since has been built to the research amount, not the marketing amount.'))));
  }

  function Founder() {
    return h(Section, { theme: 'day', id: 'founder' },
      h('div', { className: 'spread' },
        h('div', { className: 'pdp-stage', style: { aspectRatio: '4 / 5' } },
          h(FD.ContentPlaceholder, { field: 'PORTRAIT — MARIO VAN BILJON, APPROVED', note: 'Full-height editorial portrait, warm grade, hard side light', ratio: '4 / 5' })),
        h('div', null,
          h('span', { className: 'eyebrow' }, 'The mind behind the formula'),
          h(FD.DisplayHeadline, { as: 'h2', size: 'm', lines: ['Mario Van Biljon'] }),
          h('p', { className: 'label', style: { color: 'var(--ink-muted)', margin: 'var(--space-3) 0 var(--space-5)' } }, 'Founder & Chief Scientific Officer'),
          h('p', { className: 'text-body' }, 'A microbiologist with 20+ years in South African sports nutrition, Mario founded Fully Dosed in 2016 on a simple frustration: too many products used the right ingredients at the wrong doses.'),
          h('p', { className: 'pull-quote', style: { margin: 'var(--space-6) 0 var(--space-2)' } }, '“We are not about over-promising, flashy marketing, hype, or buzzwords.”'),
          h('p', { className: 'small', style: { color: 'var(--ink-muted)' } }, '— Mario Van Biljon, fullydosed.com (pending confirmation for reuse on this site)'),
          h('div', { style: { marginTop: 'var(--space-6)' } }, h(FD.Button, { variant: 'ghost', href: 'our-story.html' }, 'Read our story')))));
  }

  function Journey() {
    return h(Section, { theme: 'night', deep: true, id: 'journey' },
      h(FD.DisplayHeadline, { as: 'h2', size: 'l', lines: ['Born from experience.', 'Built for performance.'] }),
      h('div', { className: 'route', style: { marginTop: 'var(--space-8)' } },
        h('span', { className: 'meta' }, 'DURBAN'),
        h('span', { className: 'route-line', 'aria-hidden': 'true' }),
        h('span', { className: 'meta' }, 'MUMBAI'),
        h('span', { className: 'route-line', 'aria-hidden': 'true' }),
        h('span', { className: 'meta' }, 'THE WORLD')));
  }

  function Principles() {
    return h(Section, { theme: 'day', id: 'principles' },
      h(FD.DisplayHeadline, { as: 'h2', size: 'l', lines: ['No hype.', 'Just formulation.'] }),
      h('div', { className: 'principle-grid', style: { marginTop: 'var(--space-8)' } },
        PRINCIPLES.map(function (p) {
          return h('div', { key: p.title, className: 'principle-card' },
            h('h3', { className: 'heading' }, p.title),
            h('p', { className: 'small', style: { color: 'var(--ink-muted)' } }, p.body));
        })));
  }

  function CampaignFrames() {
    var words = ['Train.', 'Recover.', 'Perform.', 'Repeat.'];
    return h(Section, { theme: 'night', id: 'campaign' },
      h('div', { className: 'frame-rail' },
        words.map(function (w) {
          return h('div', { key: w, className: 'frame' },
            h(FD.ContentPlaceholder, { field: 'CAMPAIGN FRAME', note: 'South African training environment at first or last light', style: { position: 'absolute', inset: 0 } }),
            h('span', { className: 'display-xl', style: { position: 'relative', color: 'var(--bone-100)' } }, w));
        })));
  }

  function System() {
    var cats = ['All', 'Protein', 'Performance'];
    var active = React.useState('All');
    var cat = active[0], setCat = active[1];
    var shown = cat === 'All' ? PRODUCTS : PRODUCTS.filter(function (p) { return p.category.indexOf(cat) !== -1; });
    return h(Section, { theme: 'night', id: 'shop-preview' },
      h(FD.DisplayHeadline, { as: 'h2', size: 'l', lines: ['The Fully Dosed', 'System.'] }),
      h('ul', { className: 'category-tabs', style: { marginTop: 'var(--space-7)' } },
        cats.map(function (c) {
          return h('li', { key: c }, h('button', { 'aria-pressed': cat === c, onClick: function () { setCat(c); } }, c));
        })),
      h('div', { className: 'rail' },
        shown.map(function (p) {
          return h(FD.ProductCard, { key: p.name, name: p.name, category: p.category, href: p.href, price: '[PRICE]', dose: '[DOSE / SERVING]', cta: 'Discover' });
        })));
  }

  function Voices() {
    return h(Section, { theme: 'day', id: 'voices' },
      h(FD.DisplayHeadline, { as: 'h2', size: 'l', lines: ['Built for people who', 'take their performance', 'seriously.'] }),
      h('div', { style: { marginTop: 'var(--space-7)', maxWidth: 560 } },
        h(FD.ContentPlaceholder, { field: 'VERIFIED REVIEWS', note: 'Be the first to review — no verified reviews on record yet.' })));
  }

  function Community() {
    var tiles = [1, 2, 3, 4];
    return h(Section, { theme: 'night', id: 'community' },
      h(FD.DisplayHeadline, { as: 'h2', size: 'l', lines: ['Stay', 'Fully Dosed.'] }),
      h('p', { className: 'small', style: { color: 'var(--ink-muted)', margin: 'var(--space-3) 0 var(--space-7)' } }, '↗ @fullydosedindia'),
      h('div', { className: 'community-grid' },
        tiles.map(function (i) {
          return h('div', { key: i }, h(FD.ContentPlaceholder, { field: 'COMMUNITY PHOTO', style: { height: '100%' } }));
        })));
  }

  function FinalCTA() {
    return h('section', { className: 'section section-deep reveal', 'data-theme': 'night', id: 'final-cta', style: { textAlign: 'center' } },
      h('div', { className: 'wrap' },
        h(FD.DisplayHeadline, { as: 'h2', size: 'xl', slant: false, lines: ['Ready', 'to', 'up your game?'], highlight: -1 }),
        h('div', { style: { marginTop: 'var(--space-8)', display: 'flex', justifyContent: 'center' } },
          h(FD.Button, { variant: 'primary', size: 'lg', href: 'shop.html' }, 'Shop Fully Dosed'))));
  }

  function App() {
    return h(React.Fragment, null,
      h(FDSite.SiteNav, null),
      h('main', { id: 'main' },
        h(Hero, null),
        h(Launch, null),
        h(Manifesto, null),
        h(Founder, null),
        h(Journey, null),
        h(Principles, null),
        h(CampaignFrames, null),
        h(System, null),
        h(Voices, null),
        h(Community, null),
        h(FinalCTA, null)),
      h(FDSite.SiteFooter, null));
  }

  ReactDOM.createRoot(document.getElementById('app')).render(h(App));
  FDSite.initGrain();
  requestAnimationFrame(function () { setTimeout(FDSite.initReveal, 50); });
})();
