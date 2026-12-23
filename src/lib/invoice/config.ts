/**
 * Invoice settings: one JSON object holding every configurable option.
 * Admins edit it in Admin > Invoices; it is stored by the API at /api/invoice-settings.
 * Anything missing from the saved config falls back to DEFAULT_INVOICE_CONFIG.
 */

export const INVOICE_TEMPLATES = ['classic', 'modern', 'minimal'] as const;
export const PAPER_SIZES = ['A4', 'Letter', 'A5'] as const;
export const DATE_FORMATS = ['DD MMM YYYY', 'YYYY-MM-DD', 'DD/MM/YYYY', 'MM/DD/YYYY'] as const;
export const NUMBER_SOURCES = ['orderId', 'orderNumber'] as const;
export const FONT_FAMILIES = ['sans', 'serif', 'mono'] as const;

export type InvoiceTemplate = (typeof INVOICE_TEMPLATES)[number];
export type PaperSize = (typeof PAPER_SIZES)[number];

export interface InvoiceConfig {
  template: InvoiceTemplate;
  paperSize: PaperSize;
  fontFamily: (typeof FONT_FAMILIES)[number];
  title: string;
  store: {
    name: string;
    logoUrl: string;
    address: string;
    phone: string;
    email: string;
    website: string;
    tradeLicense: string;
    taxId: string;
  };
  colors: {
    primary: string;
    accent: string;
    text: string;
    muted: string;
    border: string;
    headerBackground: string;
  };
  numbering: {
    prefix: string;
    suffix: string;
    padding: number;
    source: (typeof NUMBER_SOURCES)[number];
  };
  currency: {
    symbol: string;
    code: string;
    position: 'before' | 'after';
    decimals: number;
    thousandsSeparator: string;
    decimalSeparator: string;
  };
  dateFormat: (typeof DATE_FORMATS)[number];
  tax: {
    enabled: boolean;
    label: string;
    ratePercent: number;
  };
  labels: {
    billTo: string;
    shipTo: string;
    subtotal: string;
    discount: string;
    shipping: string;
    codCharge: string;
    grandTotal: string;
    notes: string;
  };
  show: {
    logo: boolean;
    storeAddress: boolean;
    storeContact: boolean;
    tradeLicense: boolean;
    taxId: boolean;
    billing: boolean;
    shipping: boolean;
    productIds: boolean;
    packageComponents: boolean;
    services: boolean;
    discounts: boolean;
    shippingLine: boolean;
    tax: boolean;
    codCharge: boolean;
    paymentMethod: boolean;
    paymentStatus: boolean;
    orderStatus: boolean;
    emiDetails: boolean;
    customerNotes: boolean;
    terms: boolean;
    footer: boolean;
  };
  defaultNote: string;
  terms: string;
  footerText: string;
}

export const DEFAULT_INVOICE_CONFIG: InvoiceConfig = {
  template: 'classic',
  paperSize: 'A4',
  fontFamily: 'sans',
  title: 'INVOICE',
  store: {
    name: 'EdgeTech Solutions',
    logoUrl: '/icon.png',
    address: '373, South Monipur, Mirpur-2, Dhaka 1216',
    phone: '+880 1329-661250',
    email: 'info@edgetech.com.bd',
    website: 'edgetech.com.bd',
    tradeLicense: 'TRAD/DNCC/111962/2022',
    taxId: '',
  },
  colors: {
    primary: '#0e7490',
    accent: '#06b6d4',
    text: '#0f172a',
    muted: '#64748b',
    border: '#e2e8f0',
    headerBackground: '#f1f5f9',
  },
  numbering: { prefix: 'INV-', suffix: '', padding: 6, source: 'orderId' },
  currency: { symbol: '৳', code: 'BDT', position: 'before', decimals: 0, thousandsSeparator: ',', decimalSeparator: '.' },
  dateFormat: 'DD MMM YYYY',
  tax: { enabled: false, label: 'VAT', ratePercent: 0 },
  labels: {
    billTo: 'Bill To',
    shipTo: 'Ship To',
    subtotal: 'Subtotal',
    discount: 'Discount',
    shipping: 'Shipping',
    codCharge: 'COD charge',
    grandTotal: 'Grand Total',
    notes: 'Notes',
  },
  show: {
    logo: true,
    storeAddress: true,
    storeContact: true,
    tradeLicense: true,
    taxId: false,
    billing: true,
    shipping: true,
    productIds: false,
    packageComponents: true,
    services: true,
    discounts: true,
    shippingLine: true,
    tax: true,
    codCharge: true,
    paymentMethod: true,
    paymentStatus: true,
    orderStatus: true,
    emiDetails: true,
    customerNotes: true,
    terms: true,
    footer: true,
  },
  defaultNote: '',
  terms: 'Goods once sold can be returned or replaced within 7 days as per our Return & Refund Policy. Warranty claims require this invoice.',
  footerText: 'Thank you for shopping with EdgeTechBD!',
};

/* ---------- Validation ---------- */

type Rule =
  | { kind: 'string'; max?: number; pattern?: RegExp; patternHint?: string }
  | { kind: 'number'; min: number; max: number; integer?: boolean }
  | { kind: 'boolean' }
  | { kind: 'enum'; values: readonly string[] }
  | { kind: 'object'; fields: Record<string, Rule> };

const HEX = { kind: 'string', pattern: /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, patternHint: 'a hex color like #0e7490' } as const;
const str = (max = 300): Rule => ({ kind: 'string', max });
const bool: Rule = { kind: 'boolean' };

const SCHEMA: Rule = {
  kind: 'object',
  fields: {
    template: { kind: 'enum', values: INVOICE_TEMPLATES },
    paperSize: { kind: 'enum', values: PAPER_SIZES },
    fontFamily: { kind: 'enum', values: FONT_FAMILIES },
    title: str(40),
    store: {
      kind: 'object',
      fields: {
        name: str(120),
        logoUrl: { kind: 'string', max: 2000, pattern: /^(|\/[^\s]*|https?:\/\/[^\s]+|data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]+)$/, patternHint: 'empty, a /path, an http(s) URL or an image data URL' },
        address: str(300),
        phone: str(60),
        email: str(120),
        website: str(120),
        tradeLicense: str(80),
        taxId: str(80),
      },
    },
    colors: {
      kind: 'object',
      fields: { primary: HEX, accent: HEX, text: HEX, muted: HEX, border: HEX, headerBackground: HEX },
    },
    numbering: {
      kind: 'object',
      fields: {
        prefix: str(20),
        suffix: str(20),
        padding: { kind: 'number', min: 0, max: 12, integer: true },
        source: { kind: 'enum', values: NUMBER_SOURCES },
      },
    },
    currency: {
      kind: 'object',
      fields: {
        symbol: str(8),
        code: str(8),
        position: { kind: 'enum', values: ['before', 'after'] },
        decimals: { kind: 'number', min: 0, max: 4, integer: true },
        thousandsSeparator: str(2),
        decimalSeparator: { kind: 'string', max: 1, pattern: /^[.,]$/, patternHint: '"." or ","' },
      },
    },
    dateFormat: { kind: 'enum', values: DATE_FORMATS },
    tax: {
      kind: 'object',
      fields: { enabled: bool, label: str(30), ratePercent: { kind: 'number', min: 0, max: 100 } },
    },
    labels: {
      kind: 'object',
      fields: Object.fromEntries(Object.keys(DEFAULT_INVOICE_CONFIG.labels).map(k => [k, str(40)])),
    },
    show: {
      kind: 'object',
      fields: Object.fromEntries(Object.keys(DEFAULT_INVOICE_CONFIG.show).map(k => [k, bool])),
    },
    defaultNote: str(1000),
    terms: str(2000),
    footerText: str(500),
  },
};

function checkValue(value: unknown, rule: Rule, path: string, errors: string[]) {
  const where = path || 'config';
  switch (rule.kind) {
    case 'object': {
      if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        errors.push(`${where} must be an object.`);
        return;
      }
      for (const [key, v] of Object.entries(value)) {
        const sub = rule.fields[key];
        const p = path ? `${path}.${key}` : key;
        if (!sub) errors.push(`${p} is not a known option.`);
        else checkValue(v, sub, p, errors);
      }
      return;
    }
    case 'string':
      if (typeof value !== 'string') errors.push(`${where} must be a string.`);
      else if (rule.max !== undefined && value.length > rule.max) errors.push(`${where} must be at most ${rule.max} characters.`);
      else if (rule.pattern && !rule.pattern.test(value)) errors.push(`${where} must be ${rule.patternHint}.`);
      return;
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value)) errors.push(`${where} must be a number.`);
      else if (rule.integer && !Number.isInteger(value)) errors.push(`${where} must be a whole number.`);
      else if (value < rule.min || value > rule.max) errors.push(`${where} must be between ${rule.min} and ${rule.max}.`);
      return;
    case 'boolean':
      if (typeof value !== 'boolean') errors.push(`${where} must be true or false.`);
      return;
    case 'enum':
      if (typeof value !== 'string' || !rule.values.includes(value)) errors.push(`${where} must be one of: ${rule.values.join(', ')}.`);
      return;
  }
}

/** Validates a (possibly partial) config object. Returns a list of problems; empty means valid. */
export function validateInvoiceConfig(value: unknown): string[] {
  const errors: string[] = [];
  checkValue(value, SCHEMA, '', errors);
  return errors;
}

/** Parses JSON text and validates it. */
export function parseInvoiceConfigJson(text: string): { config?: Partial<InvoiceConfig>; errors: string[] } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    return { errors: [`Invalid JSON: ${(e as Error).message}`] };
  }
  const errors = validateInvoiceConfig(parsed);
  return errors.length ? { errors } : { config: parsed as Partial<InvoiceConfig>, errors };
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Deep-merges a saved (partial) config over the defaults. Invalid saved values are ignored. */
export function resolveInvoiceConfig(saved: unknown): InvoiceConfig {
  const merge = (base: Record<string, unknown>, over: unknown, rule: Rule): Record<string, unknown> => {
    if (!isPlainObject(over) || rule.kind !== 'object') return base;
    const out: Record<string, unknown> = { ...base };
    for (const [key, v] of Object.entries(over)) {
      const sub = rule.fields[key];
      if (!sub) continue;
      if (sub.kind === 'object') {
        out[key] = merge(base[key] as Record<string, unknown>, v, sub);
      } else {
        const errs: string[] = [];
        checkValue(v, sub, key, errs);
        if (!errs.length) out[key] = v;
      }
    }
    return out;
  };
  return merge(DEFAULT_INVOICE_CONFIG as unknown as Record<string, unknown>, saved, SCHEMA) as unknown as InvoiceConfig;
}

/** Paper size in millimetres. */
export const PAPER_MM: Record<PaperSize, { w: number; h: number }> = {
  A4: { w: 210, h: 297 },
  Letter: { w: 215.9, h: 279.4 },
  A5: { w: 148, h: 210 },
};
