'use client';

import { useEffect, useState } from 'react';
import { invoiceSettingsApi } from '@/lib/api';
import { DEFAULT_INVOICE_CONFIG, resolveInvoiceConfig, type InvoiceConfig } from './config';

let cached: Promise<InvoiceConfig> | null = null;

/** Loads the saved invoice config once per page load (defaults if the API is unreachable). */
export function loadInvoiceConfig(): Promise<InvoiceConfig> {
  cached ??= invoiceSettingsApi.get()
    .then(res => resolveInvoiceConfig(res.data?.config))
    .catch(() => {
      cached = null; // try again next time
      return DEFAULT_INVOICE_CONFIG;
    });
  return cached;
}

/** Call after the admin saves new settings. */
export function setCachedInvoiceConfig(cfg: InvoiceConfig) {
  cached = Promise.resolve(cfg);
}

export function useInvoiceConfig(enabled = true) {
  const [config, setConfig] = useState<InvoiceConfig | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    loadInvoiceConfig().then(c => { if (alive) setConfig(c); });
    return () => { alive = false; };
  }, [enabled]);
  return config;
}
