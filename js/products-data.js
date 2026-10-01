/* Fully Dosed — real product catalog, values copied from the supplied pack-front photos. */
(function () {
  window.FD_PRODUCTS = {
    'pure-whey': {
      slug: 'pure-whey',
      name: 'Pure Whey',
      tagline: 'High biological value concentrate & isolate blend.',
      badges: ['Immune support', 'Recovery'],
      servingLabel: 'Per scoop (1 scoop serving)',
      heroSize: '2lb',
      heroFlavor: 'choco-caramel',
      sizes: [
        { id: '2lb', label: '2 LBS / 908 g', netWeight: '908 g', servings: 27, protein: '24 g', bcaa: '5 g', glutamine: '4 g' },
        { id: '5lb', label: '5 LBS / 2.27 kg', netWeight: '2.27 kg', servings: 68, protein: '25.5 g', bcaa: '6 g', glutamine: '4.3 g' }
      ],
      flavors: [
        { id: 'choco-caramel', name: 'Choco Caramel', swatch: '#6b4226' },
        { id: 'blueberry-velvet', name: 'Blueberry Velvet', swatch: '#5b3a7a' },
        { id: 'crunchy-coffee', name: 'Crunchy Coffee', swatch: '#4a3225' },
        { id: 'forest-berry-cheesecake', name: 'Forest Berry Cheesecake', swatch: '#8a3b52' },
        { id: 'orange-cappuccino', name: 'Orange Cappuccino', swatch: '#c17a3d' }
      ]
    },
    'iso-hydro': {
      slug: 'iso-hydro',
      name: 'ISO Hydro',
      tagline: 'Hydrolysed whey protein isolate.',
      badges: ['Immune support', 'Recovery'],
      servingLabel: 'Per scoop (1 scoop serving)',
      heroSize: '2lb',
      heroFlavor: 'cappuccino-choco',
      sizes: [
        { id: '2lb', label: '2 LBS / 908 g', netWeight: '908 g', servings: 25, protein: '30 g', bcaa: '6 g', glutamine: '4.8 g' },
        { id: '5lb', label: '5 LBS / 2.27 kg', netWeight: '2.27 kg', servings: 63, protein: '30 g', bcaa: '6 g', glutamine: '4.8 g' }
      ],
      flavors: [
        { id: 'cappuccino-choco', name: 'Cappuccino Choco', swatch: '#5c3a28' },
        { id: 'biscoff', name: 'Biscoff', swatch: '#b9792f' },
        { id: 'choco-caramel-fudge', name: 'Choco Caramel Fudge', swatch: '#3e2a1e' }
      ]
    }
  };

  window.FD_PRODUCT_IMAGE = function (slug, sizeId, flavorId, variant) {
    return 'assets/products/' + slug + '-' + sizeId + '-' + flavorId + (variant || '') + '.webp';
  };
})();
