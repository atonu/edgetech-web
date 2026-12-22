import type { Locale } from '@/i18n/config';

/** Fixed number format per language, so the server and every phone print the same price. */
export const formatTaka = (amount: number, locale: Locale = 'en') =>
  `৳${amount.toLocaleString(locale === 'bn' ? 'bn-BD' : 'en-US')}`;
