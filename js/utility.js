/* Fully Dosed — shared renderer for simple utility pages (support, legal). */
(function () {
  var React = window.React, ReactDOM = window.ReactDOM, h = React.createElement;
  var FD = window.FullyDosed;

  var PAGES = {
    support: {
      title: ['Support.'],
      sections: [
        { id: 'faq', heading: 'Help & FAQ', body: null, placeholder: { field: 'FAQ CONTENT', note: 'Order tracking, returns, flavour guide — supplied by the client support team.' } },
        { id: 'contact', heading: 'Contact', body: null, placeholder: { field: 'CONTACT DETAILS', note: 'Email, phone and support hours — supplied by the client.' } },
        { id: 'shipping', heading: 'Shipping', body: null, placeholder: { field: 'SHIPPING POLICY', note: 'Rates, timelines and regions — supplied by the client.' } }
      ]
    },
    privacy: {
      title: ['Privacy', 'Policy.'],
      sections: [
        { id: 'privacy', heading: 'Privacy Policy', placeholder: { field: 'PRIVACY POLICY TEXT', note: 'Legal copy to be supplied and approved by the client’s legal counsel before launch.' } }
      ]
    },
    terms: {
      title: ['Terms of', 'Service.'],
      sections: [
        { id: 'terms', heading: 'Terms of Service', placeholder: { field: 'TERMS OF SERVICE TEXT', note: 'Legal copy to be supplied and approved by the client’s legal counsel before launch.' } }
      ]
    }
  };

  function App(props) {
    var page = PAGES[props.page];
    return h(React.Fragment, null,
      h(FDSite.SiteNav, null),
      h('main', { id: 'main' },
        h('section', { className: 'hero', 'data-theme': 'day', style: { minHeight: '40vh' } },
          h('div', { className: 'hero-content' }, h(FD.DisplayHeadline, { as: 'h1', size: 'l', lines: page.title }))),
        page.sections.map(function (s) {
          return h('section', { key: s.id, id: s.id, className: 'section reveal', 'data-theme': 'day' },
            h('div', { className: 'wrap' },
              h('h2', { className: 'display-s', style: { marginBottom: 'var(--space-5)' } }, s.heading),
              h('div', { style: { maxWidth: 640 } }, h(FD.ContentPlaceholder, s.placeholder))));
        })),
      h(FDSite.SiteFooter, null));
  }

  ReactDOM.createRoot(document.getElementById('app')).render(h(App, { page: document.body.getAttribute('data-page') }));
  FDSite.initReveal();
})();
