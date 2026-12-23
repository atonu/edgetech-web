import type { Metadata } from 'next';
import { BANGLA_PUBLIC, defaultLocale, isLocale, localizePath, type Locale } from '@/i18n/config';
import type { PackageDto, ProductAvailability, ProductDto } from './api';
import { packageCanOrder, productAvailability } from './api';

/** The one address Google should index. The www address points here through canonical links. */
export const SITE_URL = 'https://edgetech.com.bd';
export const PHONE = '+8801329661250';
export const WHATSAPP_NUMBER = '8801329661250';

export const absoluteUrl = (path: string) => new URL(path, SITE_URL).toString();
export const productPath = (slug: string) => `/products/${encodeURI(slug)}`;

export const toLocale = (value: string): Locale => (isLocale(value) ? value : defaultLocale);

interface PageSeo {
  title: string;
  description: string;
  path: string;
  locale: Locale;
  image?: string | null;
  /** Keep the page out of Google, for example search results. */
  noindex?: boolean;
}

/** Title, description, canonical address and share preview for one page. */
export function pageMetadata({ title, description, path, locale, image, noindex }: PageSeo): Metadata {
  const url = absoluteUrl(localizePath(path, locale));
  const text = plainText(description, 160);
  const images = [{ url: absoluteUrl(image || '/logo.png'), alt: title }];
  const hidden = noindex || (locale !== defaultLocale && !BANGLA_PUBLIC);
  return {
    title,
    description: text,
    alternates: {
      canonical: url,
      languages: BANGLA_PUBLIC
        ? { en: absoluteUrl(localizePath(path, 'en')), bn: absoluteUrl(localizePath(path, 'bn')) }
        : undefined,
    },
    robots: hidden ? { index: false, follow: true } : undefined,
    openGraph: { title, description: text, url, siteName: 'EdgeTechBD', images, locale: locale === 'bn' ? 'bn_BD' : 'en_BD', type: 'website' },
    twitter: { card: 'summary_large_image', title, description: text, images },
  };
}

/** HTML to one line of plain text, cut at a word. */
export function plainText(html: string, max = 5000): string {
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
  return text.length <= max ? text : `${text.slice(0, max - 1).replace(/\s+\S*$/, '')}…`;
}

const SCHEMA_AVAILABILITY: Record<ProductAvailability, string | undefined> = {
  InStock: 'https://schema.org/InStock',
  OutOfStock: 'https://schema.org/OutOfStock',
  Upcoming: 'https://schema.org/PreOrder',
  TBA: undefined,
  CallForPrice: undefined,
};

function offer(price: number, path: string, availability?: string) {
  return {
    '@type': 'Offer',
    url: absoluteUrl(path),
    priceCurrency: 'BDT',
    price,
    availability,
    itemCondition: 'https://schema.org/NewCondition',
    seller: { '@type': 'Organization', name: 'EdgeTechBD' },
  };
}

export function productJsonLd(product: ProductDto) {
  const availability = SCHEMA_AVAILABILITY[productAvailability(product)];
  const images = product.images.map(image => absoluteUrl(image.imageUrl));
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: plainText(product.shortDescription || product.description || product.name),
    image: images.length ? images : product.primaryImageUrl ? [absoluteUrl(product.primaryImageUrl)] : undefined,
    sku: product.sku || undefined,
    brand: { '@type': 'Brand', name: product.brandName },
    category: product.categoryName,
    // No offer for "call for price" and unpriced items: the page does not sell them at a price.
    offers: availability ? offer(product.discountPrice ?? product.price, productPath(product.slug), availability) : undefined,
    aggregateRating: product.reviewCount > 0
      ? { '@type': 'AggregateRating', ratingValue: product.averageRating, reviewCount: product.reviewCount }
      : undefined,
  };
}

export function packageJsonLd(pkg: PackageDto) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: pkg.name,
    description: plainText(pkg.description || pkg.name),
    image: pkg.imageUrl ? [absoluteUrl(pkg.imageUrl)] : undefined,
    brand: { '@type': 'Brand', name: 'EdgeTechBD' },
    offers: offer(pkg.packagePrice, `/packages/${pkg.id}`, packageCanOrder(pkg) ? SCHEMA_AVAILABILITY.InStock : SCHEMA_AVAILABILITY.OutOfStock),
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem', position: index + 1, name: item.name, item: absoluteUrl(item.path),
    })),
  };
}

export const storeJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'ElectronicsStore',
  '@id': `${SITE_URL}/#store`,
  name: 'EdgeTechBD',
  url: SITE_URL,
  logo: absoluteUrl('/logo.png'),
  image: absoluteUrl('/logo.png'),
  telephone: PHONE,
  address: {
    '@type': 'PostalAddress',
    streetAddress: '373, South Monipur, Mirpur-2',
    addressLocality: 'Dhaka',
    postalCode: '1216',
    addressCountry: 'BD',
  },
  sameAs: ['https://www.facebook.com/edgetechbangladesh'],
};
