const en = {
  nav: { home: 'Home', products: 'All Products', services: 'Services', packages: 'Packages', builder: 'Build Your Solution', categories: 'Categories', call: 'Call', cart: 'Cart', login: 'Login', account: 'Account', light: 'Light', dark: 'Dark', search: 'Search products...' },
  order: 'Order now',
  addToCart: 'Add to cart',
  addedToCart: (name: string) => `${name} added to cart`,
  viewCart: 'View cart',
  callForPrice: 'Call for price',
  availability: { InStock: 'In stock', TBA: 'Coming soon', CallForPrice: 'Call for price', Upcoming: 'Upcoming', OutOfStock: 'Out of stock' },
  package: 'Package',
  packageContents: (products: number, units: number) => `${products} products · ${units} units`,
  product: {
    save: (amount: string) => `Save ${amount}`,
    reviews: (count: number) => `${count} ${count === 1 ? 'review' : 'reviews'}`,
    warranty: (count: number, unit: 'year' | 'month') => `${count} ${unit}${count === 1 ? '' : 's'} warranty`,
    officialWarranty: 'Official warranty',
    delivery: 'Delivery',
    insideDhaka: 'Inside Dhaka',
    outsideDhaka: 'Outside Dhaka',
    days: (count: number) => `${count} working days`,
    chargeByPhone: 'We confirm the delivery charge by phone before sending.',
    returns: 'Returns accepted within 7 to 10 working days',
    askWhatsApp: 'Ask on WhatsApp',
    whatsAppText: (name: string, price: string, url: string) => `Hello EdgeTechBD, I want to know about ${name} (${price}).\n${url}`,
    quantity: 'Quantity',
    less: 'Decrease quantity',
    more: 'Increase quantity',
    description: 'Description',
    specs: 'Specifications',
    noSpecs: 'No specifications have been added for this product yet.',
    reviewsTab: 'Reviews',
    related: 'Related products',
    image: (number: number) => `Show photo ${number}`,
  },
  notFound: { title: 'Page not found', body: 'This page or product may have been removed.', action: 'Browse products' },
};

export type Messages = typeof en;

// Draft Bangla. A Bangla reader must approve it before BANGLA_PUBLIC is turned on.
const bn: Messages = {
  nav: { home: 'হোম', products: 'সব পণ্য', services: 'সার্ভিস', packages: 'প্যাকেজ', builder: 'নিজের সেটআপ বানান', categories: 'ক্যাটাগরি', call: 'কল', cart: 'কার্ট', login: 'লগইন', account: 'অ্যাকাউন্ট', light: 'লাইট', dark: 'ডার্ক', search: 'পণ্য খুঁজুন...' },
  order: 'অর্ডার করুন',
  addToCart: 'কার্টে যোগ করুন',
  addedToCart: name => `${name} কার্টে যোগ হয়েছে`,
  viewCart: 'কার্ট দেখুন',
  callForPrice: 'দামের জন্য কল করুন',
  availability: { InStock: 'স্টকে আছে', TBA: 'শীঘ্রই আসছে', CallForPrice: 'দামের জন্য কল করুন', Upcoming: 'আসছে', OutOfStock: 'স্টক শেষ' },
  package: 'প্যাকেজ',
  packageContents: (products, units) => `${bnDigits(products)}টি পণ্য · ${bnDigits(units)} ইউনিট`,
  product: {
    save: amount => `${amount} সাশ্রয়`,
    reviews: count => `${bnDigits(count)}টি রিভিউ`,
    warranty: (count, unit) => `${bnDigits(count)} ${unit === 'year' ? 'বছরের' : 'মাসের'} ওয়ারেন্টি`,
    officialWarranty: 'অফিসিয়াল ওয়ারেন্টি',
    delivery: 'ডেলিভারি',
    insideDhaka: 'ঢাকার ভিতরে',
    outsideDhaka: 'ঢাকার বাইরে',
    days: count => `${bnDigits(count)} কর্মদিবস`,
    chargeByPhone: 'পণ্য পাঠানোর আগে ফোনে ডেলিভারি চার্জ জানিয়ে দেওয়া হবে।',
    returns: '৭ থেকে ১০ কর্মদিবসের মধ্যে রিটার্ন করা যাবে',
    askWhatsApp: 'WhatsApp-এ জিজ্ঞাসা করুন',
    whatsAppText: (name, price, url) => `আসসালামু আলাইকুম EdgeTechBD, আমি ${name} (${price}) সম্পর্কে জানতে চাই।\n${url}`,
    quantity: 'পরিমাণ',
    less: 'পরিমাণ কমান',
    more: 'পরিমাণ বাড়ান',
    description: 'বিবরণ',
    specs: 'স্পেসিফিকেশন',
    noSpecs: 'এই পণ্যের স্পেসিফিকেশন এখনো যোগ করা হয়নি।',
    reviewsTab: 'রিভিউ',
    related: 'একই ধরনের পণ্য',
    image: number => `ছবি ${bnDigits(number)} দেখুন`,
  },
  notFound: { title: 'পেজটি পাওয়া যায়নি', body: 'পেজ বা পণ্যটি হয়তো সরিয়ে ফেলা হয়েছে।', action: 'পণ্য দেখুন' },
};

function bnDigits(value: number) {
  return value.toLocaleString('bn-BD');
}

export const messages = { en, bn };
