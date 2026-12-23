import type { Locale } from './config';

/**
 * Looks up the Bangla for an English text. A text without a translation stays in English, so when an admin
 * edits a policy page, the old Bangla is never shown beside new English terms.
 * {name} marks a value: translate('{count} items', 'bn', bangla, { count: 3 }).
 */
export function translate(text: string, locale: Locale, texts: Record<string, string>, values?: Record<string, string | number>) {
  const template = texts[text.replace(/\s+/g, ' ').trim()] ?? text;
  if (!values) return template;
  return template.replace(/\{(\w+)\}/g, (mark, name: string) => {
    const value = values[name];
    if (value === undefined) return mark;
    return typeof value === 'number' ? value.toLocaleString(locale === 'bn' ? 'bn-BD' : 'en-US') : value;
  });
}
