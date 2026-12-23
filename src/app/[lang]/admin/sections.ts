/** Admin menu. The slug is the address: /admin/<slug>. */
export const adminGroups = [
  { label: 'Sales', sections: [
    { slug: 'orders', label: 'Orders', key: 'orders' },
    { slug: 'invoices', label: 'Invoices', key: 'invoices' },
  ] },
  { label: 'Catalog', sections: [
    { slug: 'products', label: 'Products', key: 'products' },
    { slug: 'stock', label: 'Stock', key: 'stock' },
    { slug: 'categories', label: 'Categories', key: 'categories' },
    { slug: 'brands', label: 'Brands', key: 'brands' },
    { slug: 'packages', label: 'Packages', key: 'packages' },
    { slug: 'services', label: 'Services', key: 'services' },
  ] },
  { label: 'Marketing', sections: [
    { slug: 'homepage', label: 'Homepage groups', key: 'groups' },
    { slug: 'banners', label: 'Banners', key: 'banners' },
    { slug: 'flash-sale', label: 'Flash sale', key: 'flashSale' },
    { slug: 'happy-customers', label: 'Happy customers', key: 'customers' },
  ] },
  { label: 'Support', sections: [
    { slug: 'feedback', label: 'Feedback', key: 'feedbacks' },
  ] },
  { label: 'Settings', sections: [
    { slug: 'users', label: 'Users', key: 'users' },
  ] },
] as const;

type Section = (typeof adminGroups)[number]['sections'][number];
export type PanelKey = Exclude<Section['key'], 'stock'>;

export const adminSections: readonly Section[] = adminGroups.flatMap((group): readonly Section[] => group.sections);
export const adminHome = '/admin/orders';
