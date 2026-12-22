import type { ProductDto } from './api';

export interface Warranty { count: number; unit: 'year' | 'month'; }

const PATTERN = /(\d+)\s*-?\s*(year|month)/i;

function parse(text?: string): Warranty | null {
  const match = text?.match(PATTERN);
  return match ? { count: Number(match[1]), unit: match[2].toLowerCase() as Warranty['unit'] } : null;
}

const months = (w: Warranty) => w.count * (w.unit === 'year' ? 12 : 1);

/**
 * Warranty length read from the summary line and the specifications table. When they disagree,
 * the shorter one is shown, so the page never promises more than the seller stated.
 */
export function productWarranty(product: Pick<ProductDto, 'shortDescription' | 'specifications'>): Warranty | null {
  const summary = parse(product.shortDescription?.match(/warranty[^\n]*/i)?.[0]);
  const spec = parse(product.specifications?.find(s => /warrant/i.test(s.key))?.value.replace(/<[^>]+>/g, ' '));
  if (summary && spec) return months(spec) < months(summary) ? spec : summary;
  return summary ?? spec;
}
