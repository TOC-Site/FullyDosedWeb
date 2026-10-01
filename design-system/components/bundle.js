/* @ds-bundle: {"format":4,"namespace":"FullyDosed","components":[{"name":"Button"},{"name":"Tag"},{"name":"DisplayHeadline"},{"name":"NavBar"},{"name":"ProductCard"},{"name":"DoseTable"},{"name":"ContentPlaceholder"}]} */
(function () {
  var React = window.React, h = React.createElement;
  function cx() { return Array.prototype.filter.call(arguments, Boolean).join(' '); }

  function Button(p) {
    var variant = p.variant || 'primary', arrow = p.arrow !== false && variant !== 'icon';
    var tag = p.href ? 'a' : 'button';
    var rest = {};
    for (var k in p) if (['variant', 'arrow', 'size', 'className', 'children', 'external'].indexOf(k) < 0) rest[k] = p[k];
    if (!p.href && !rest.type) rest.type = 'button';
    rest.className = cx('fd-btn', 'fd-btn-' + variant, p.size === 'lg' && 'fd-btn-lg', p.className);
    return h(tag, rest, h('span', null, p.children), arrow ? h('span', { className: 'fd-btn-arrow', 'aria-hidden': 'true' }, p.external ? '↗' : '→') : null);
  }

  function Tag(p) {
    var tone = p.tone || 'volt';
    return h('span', { className: cx('fd-tag', 'fd-tag-' + tone, p.className) },
      p.dot ? h('span', { className: 'fd-tag-dot', 'aria-hidden': 'true' }) : null, p.children);
  }

  function DisplayHeadline(p) {
    var lines = p.lines || [p.children];
    var As = p.as || 'h2';
    var label = lines.join(' ');
    return h(As, { className: cx('fd-dh', p.className), 'aria-label': (p.eyebrow ? p.eyebrow + ' — ' : '') + label },
      p.eyebrow ? h('span', { className: 'fd-dh-eyebrow', 'aria-hidden': 'true' }, p.eyebrow) : null,
      h('span', { className: cx('fd-dh-lines', 'fd-dh-' + (p.size || 'l'), p.slant && 'fd-dh-slant'), 'aria-hidden': 'true' },
        lines.map(function (l, i) {
          return h('span', { key: i, className: cx('fd-dh-line', p.highlight === i && 'fd-dh-hl') }, h('span', null, l));
        })));
  }

  var ICONS = {
    search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4',
    user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20c0-4 4-6 8-6s8 2 8 6',
    bag: 'M5 8h14l-1 12H6L5 8zM9 8V6a3 3 0 0 1 6 0v2',
    menu: 'M4 7h16M4 12h16M4 17h16'
  };
  function Icon(name) { return h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: ICONS[name] })); }

  var DEFAULT_LINKS = [
    { label: 'Shop', href: '/shop' }, { label: 'New', href: '/new', isNew: true }, { label: 'Performance', href: '/shop/performance' },
    { label: 'Our Story', href: '/our-story' }, { label: 'Science', href: '/science' }, { label: 'Community', href: '/community' }
  ];
  function NavBar(p) {
    var links = p.links || DEFAULT_LINKS;
    return h('header', { className: cx('fd-nav', p.solid && 'fd-nav-solid', p.className) },
      h('a', { className: 'fd-nav-logo', href: p.homeHref || '/' }, h('img', { src: p.logoSrc, alt: 'Fully Dosed — home' })),
      h('nav', { 'aria-label': 'Primary', style: { flex: 1 } },
        h('ul', { className: 'fd-nav-links' }, links.map(function (l) {
          return h('li', { key: l.label }, h('a', { href: l.href, className: l.isNew ? 'fd-nav-new' : null }, l.label));
        }))),
      h('div', { className: 'fd-nav-tools' },
        h('button', { className: 'fd-nav-icon fd-nav-hide-sm', 'aria-label': 'Search' }, Icon('search')),
        h('a', { className: 'fd-nav-icon fd-nav-hide-sm', href: '/account', 'aria-label': 'Account' }, Icon('user')),
        h('a', { className: 'fd-nav-icon', href: '/cart', 'aria-label': 'Cart, ' + (p.cartCount || 0) + ' items' }, Icon('bag'),
          p.cartCount ? h('span', { className: 'fd-nav-count', 'aria-hidden': 'true' }, p.cartCount) : null),
        h('button', { className: 'fd-nav-icon fd-nav-menu', 'aria-label': 'Open menu', onClick: p.onMenu }, Icon('menu'))),
      p.progress != null ? h('span', { className: 'fd-nav-progress', style: { width: Math.round(p.progress * 100) + '%' }, 'aria-hidden': 'true' }) : null);
  }

  function ContentPlaceholder(p) {
    return h('div', { className: cx('fd-ph', p.className), style: Object.assign({ aspectRatio: p.ratio || null, minHeight: p.minHeight || null }, p.style), role: 'note' },
      h('span', { className: 'fd-ph-field' }, '[' + (p.field || 'CONTENT NEEDED') + ']'),
      p.note ? h('p', { className: 'fd-ph-note' }, p.note) : null);
  }

  function ProductCard(p) {
    return h('a', { className: cx('fd-pc', p.className), href: p.href || '#' },
      h('div', { className: 'fd-pc-stage', 'data-theme': 'night' },
        p.tag ? h('span', { className: 'fd-pc-tag' }, h(Tag, { tone: p.tagTone || 'volt' }, p.tag)) : null,
        p.image ? h('img', { className: 'fd-pc-img', src: p.image, alt: p.imageAlt || p.name, loading: 'lazy' })
          : h(ContentPlaceholder, { field: 'PRODUCT RENDER', note: 'Transparent cut-out, 3/4 angle', style: { width: '72%', height: '80%' } }),
        p.dose ? h('span', { className: 'fd-pc-dose' }, p.dose) : null),
      h('div', { className: 'fd-pc-body' },
        p.category ? h('span', { className: 'fd-pc-cat' }, p.category) : null,
        h('h3', { className: 'fd-pc-name' }, p.name),
        h('div', { className: 'fd-pc-row' },
          h('span', { className: 'fd-pc-price' }, p.price || ''),
          h('span', { className: 'fd-pc-cta', 'aria-hidden': 'true' }, (p.cta || 'Discover') + ' →'))));
  }

  function DoseTable(p) {
    var rows = p.rows || [];
    return h('table', { className: cx('fd-dt', p.className) },
      p.caption ? h('caption', null, p.caption) : null,
      h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Ingredient'), h('th', { scope: 'col', style: { textAlign: 'right' } }, p.servingLabel || 'Per serving'))),
      h('tbody', null, rows.map(function (r, i) {
        return h('tr', { key: i },
          h('th', { scope: 'row', className: 'fd-dt-ing' }, r.ingredient, r.note ? h('span', { className: 'fd-dt-note' }, r.note) : null),
          h('td', { className: 'fd-dt-dose' }, r.dose));
      })));
  }

  var api = { Button: Button, Tag: Tag, DisplayHeadline: DisplayHeadline, NavBar: NavBar, ProductCard: ProductCard, DoseTable: DoseTable, ContentPlaceholder: ContentPlaceholder };
  window.FullyDosed = Object.assign(window.FullyDosed || {}, api);
})();
