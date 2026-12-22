export const locales = ['en', 'bn'] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = 'en';

/**
 * Bangla pages work at /bn, but stay out of Google and out of the menu until every page is
 * translated and approved. Set to true to launch them.
 */
export const BANGLA_PUBLIC: boolean = false;

export const isLocale = (value: string): value is Locale => (locales as readonly string[]).includes(value);

/** "/bn/products" and "/en/products" both become "/products". */
export function stripLocale(path: string): string {
  const [, first] = path.split(/[/?#]/, 2);
  if (!first || !isLocale(first)) return path;
  const rest = path.slice(first.length + 1);
  return rest.startsWith('/') ? rest : `/${rest}`;
}

/** English keeps its plain address; other languages get a prefix. External links pass through. */
export function localizePath(path: string, locale: Locale): string {
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  const plain = stripLocale(path);
  if (locale === defaultLocale) return plain;
  return plain === '/' ? `/${locale}` : `/${locale}${plain}`;
}
