'use client';

import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { invoiceSettingsApi } from '@/lib/api';
import {
  DATE_FORMATS,
  DEFAULT_INVOICE_CONFIG,
  FONT_FAMILIES,
  INVOICE_TEMPLATES,
  PAPER_SIZES,
  parseInvoiceConfigJson,
  resolveInvoiceConfig,
  type InvoiceConfig,
} from '@/lib/invoice/config';
import { SAMPLE_ORDER } from '@/lib/invoice/compute';
import { setCachedInvoiceConfig } from '@/lib/invoice/useInvoiceConfig';
import { ScaledInvoice } from '@/components/invoice/InvoiceModal';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Select, Textarea } from '@/components/ui/shadcn';
import styles from './InvoiceSettingsManager.module.css';

const pretty = (cfg: unknown) => JSON.stringify(cfg, null, 2);

const SHOW_LABELS: Record<keyof InvoiceConfig['show'], string> = {
  logo: 'Logo',
  storeAddress: 'Store address',
  storeContact: 'Store phone / email / website',
  tradeLicense: 'Trade license',
  taxId: 'Tax ID',
  billing: 'Bill-to block',
  shipping: 'Ship-to block',
  productIds: 'Product IDs',
  packageComponents: 'Package contents',
  services: 'Services',
  discounts: 'Discounts',
  shippingLine: 'Shipping line',
  tax: 'Tax line',
  codCharge: 'COD charge',
  paymentMethod: 'Payment method',
  paymentStatus: 'Payment status',
  orderStatus: 'Order status',
  emiDetails: 'EMI details',
  customerNotes: 'Notes',
  terms: 'Terms',
  footer: 'Footer text',
};

export default function InvoiceSettingsManager() {
  const [view, setView] = useState<'template' | 'json'>('template');
  const [text, setText] = useState(pretty(DEFAULT_INVOICE_CONFIG));
  const [savedText, setSavedText] = useState(text);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    invoiceSettingsApi.get()
      .then(res => {
        const t = pretty(resolveInvoiceConfig(res.data?.config));
        setText(t);
        setSavedText(t);
        setUpdatedAt(res.data?.updatedAt ?? null);
      })
      .catch(() => toast.error('Could not load invoice settings; showing defaults.'))
      .finally(() => setLoading(false));
  }, []);

  const parsed = useMemo(() => parseInvoiceConfigJson(text), [text]);
  const valid = parsed.errors.length === 0;
  const [lastValid, setLastValid] = useState<InvoiceConfig>(DEFAULT_INVOICE_CONFIG);
  // Must not depend on lastValid: that made the page render itself again without end.
  const current = useMemo(() => (valid ? resolveInvoiceConfig(parsed.config) : null), [valid, parsed]);
  const config = current ?? lastValid;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- keep the preview on the last good config while JSON is mid-edit
    if (current) setLastValid(current);
  }, [current]);

  const dirty = text !== savedText;

  /** Template form edits write straight back into the JSON text. */
  const patch = (fn: (c: InvoiceConfig) => void) => {
    const next = structuredClone(config);
    fn(next);
    setText(pretty(next));
  };

  const save = async () => {
    if (!valid || !parsed.config) {
      toast.error('Fix the invoice config errors before saving.');
      return;
    }
    setSaving(true);
    try {
      const res = await invoiceSettingsApi.update(parsed.config as Record<string, unknown>);
      const resolved = resolveInvoiceConfig(res.data.config);
      const t = pretty(resolved);
      setText(t);
      setSavedText(t);
      setUpdatedAt(res.data.updatedAt ?? null);
      setCachedInvoiceConfig(resolved);
      toast.success('Invoice settings saved');
    } catch (e) {
      const msg = (e as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || 'Could not save invoice settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Invoices</CardTitle>
        <CardDescription>
          Template and settings for every invoice customers and admins download (PDF and image).
          {updatedAt && <> Last saved {new Date(updatedAt).toLocaleString()}.</>}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className={styles.layout}>
          <div className={styles.editor}>
            <div className={styles.segmented} role="tablist">
              <button type="button" role="tab" aria-selected={view === 'template'} className={view === 'template' ? styles.segActive : ''} onClick={() => setView('template')}>
                Template
              </button>
              <button type="button" role="tab" aria-selected={view === 'json'} className={view === 'json' ? styles.segActive : ''} onClick={() => setView('json')}>
                JSON config
              </button>
            </div>

            {loading ? (
              <p className={styles.muted}>Loading…</p>
            ) : view === 'template' ? (
              !valid ? (
                <div className={styles.errorBox}>The JSON config has errors. Fix them in the JSON config tab to use the template editor.</div>
              ) : (
                <div className={styles.form}>
                  <fieldset>
                    <legend>Layout</legend>
                    <div className={styles.grid3}>
                      <label>Template
                        <Select value={config.template} onChange={e => patch(c => { c.template = e.target.value as InvoiceConfig['template']; })}>
                          {INVOICE_TEMPLATES.map(t => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
                        </Select>
                      </label>
                      <label>Paper size
                        <Select value={config.paperSize} onChange={e => patch(c => { c.paperSize = e.target.value as InvoiceConfig['paperSize']; })}>
                          {PAPER_SIZES.map(p => <option key={p} value={p}>{p}</option>)}
                        </Select>
                      </label>
                      <label>Font
                        <Select value={config.fontFamily} onChange={e => patch(c => { c.fontFamily = e.target.value as InvoiceConfig['fontFamily']; })}>
                          {FONT_FAMILIES.map(f => <option key={f} value={f}>{f}</option>)}
                        </Select>
                      </label>
                      <label>Title
                        <Input value={config.title} maxLength={40} onChange={e => patch(c => { c.title = e.target.value; })} />
                      </label>
                      <label>Date format
                        <Select value={config.dateFormat} onChange={e => patch(c => { c.dateFormat = e.target.value as InvoiceConfig['dateFormat']; })}>
                          {DATE_FORMATS.map(f => <option key={f} value={f}>{f}</option>)}
                        </Select>
                      </label>
                    </div>
                  </fieldset>

                  <fieldset>
                    <legend>Colors</legend>
                    <div className={styles.colors}>
                      {(Object.keys(config.colors) as (keyof InvoiceConfig['colors'])[]).map(k => (
                        <label key={k} className={styles.color}>
                          <input type="color" value={config.colors[k].length === 4 ? `#${[...config.colors[k].slice(1)].map(ch => ch + ch).join('')}` : config.colors[k]} onChange={e => patch(c => { c.colors[k] = e.target.value; })} />
                          <span>{k.replace(/([A-Z])/g, ' $1').toLowerCase()}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset>
                    <legend>Store details</legend>
                    <div className={styles.grid2}>
                      {(Object.keys(config.store) as (keyof InvoiceConfig['store'])[]).map(k => (
                        <label key={k}>{k.replace(/([A-Z])/g, ' $1').replace(/^./, s => s.toUpperCase())}
                          <Input value={config.store[k]} onChange={e => patch(c => { c.store[k] = e.target.value; })} />
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset>
                    <legend>Numbering &amp; currency</legend>
                    <div className={styles.grid3}>
                      <label>Invoice prefix
                        <Input value={config.numbering.prefix} onChange={e => patch(c => { c.numbering.prefix = e.target.value; })} />
                      </label>
                      <label>Number from
                        <Select value={config.numbering.source} onChange={e => patch(c => { c.numbering.source = e.target.value as InvoiceConfig['numbering']['source']; })}>
                          <option value="orderId">Order ID (padded)</option>
                          <option value="orderNumber">Order number</option>
                        </Select>
                      </label>
                      <label>Padding
                        <Input type="number" min={0} max={12} value={config.numbering.padding} onChange={e => patch(c => { c.numbering.padding = Math.max(0, Math.min(12, Math.round(Number(e.target.value) || 0))); })} />
                      </label>
                      <label>Currency symbol
                        <Input value={config.currency.symbol} onChange={e => patch(c => { c.currency.symbol = e.target.value; })} />
                      </label>
                      <label>Symbol position
                        <Select value={config.currency.position} onChange={e => patch(c => { c.currency.position = e.target.value as 'before' | 'after'; })}>
                          <option value="before">Before amount</option>
                          <option value="after">After amount</option>
                        </Select>
                      </label>
                      <label>Decimals
                        <Input type="number" min={0} max={4} value={config.currency.decimals} onChange={e => patch(c => { c.currency.decimals = Math.max(0, Math.min(4, Math.round(Number(e.target.value) || 0))); })} />
                      </label>
                    </div>
                  </fieldset>

                  <fieldset>
                    <legend>Tax</legend>
                    <div className={styles.grid3}>
                      <label className={styles.check}>
                        <input type="checkbox" checked={config.tax.enabled} onChange={e => patch(c => { c.tax.enabled = e.target.checked; })} />
                        Show included tax
                      </label>
                      <label>Label
                        <Input value={config.tax.label} onChange={e => patch(c => { c.tax.label = e.target.value; })} />
                      </label>
                      <label>Rate %
                        <Input type="number" min={0} max={100} step="0.5" value={config.tax.ratePercent} onChange={e => patch(c => { c.tax.ratePercent = Math.max(0, Math.min(100, Number(e.target.value) || 0)); })} />
                      </label>
                    </div>
                  </fieldset>

                  <fieldset>
                    <legend>Show on invoice</legend>
                    <div className={styles.toggles}>
                      {(Object.keys(SHOW_LABELS) as (keyof InvoiceConfig['show'])[]).map(k => (
                        <label key={k} className={styles.check}>
                          <input type="checkbox" checked={config.show[k]} onChange={e => patch(c => { c.show[k] = e.target.checked; })} />
                          {SHOW_LABELS[k]}
                        </label>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset>
                    <legend>Text</legend>
                    <label>Default note (added to every invoice)
                      <Textarea rows={2} value={config.defaultNote} onChange={e => patch(c => { c.defaultNote = e.target.value; })} />
                    </label>
                    <label>Terms
                      <Textarea rows={3} value={config.terms} onChange={e => patch(c => { c.terms = e.target.value; })} />
                    </label>
                    <label>Footer text
                      <Input value={config.footerText} onChange={e => patch(c => { c.footerText = e.target.value; })} />
                    </label>
                  </fieldset>
                </div>
              )
            ) : (
              <div className={styles.jsonPane}>
                <p className={styles.muted}>
                  Every invoice option lives here. The template tab edits the same config. Unknown keys and wrong types are rejected.
                </p>
                <textarea
                  className={`${styles.json} ${valid ? '' : styles.jsonInvalid}`}
                  value={text}
                  spellCheck={false}
                  onChange={e => setText(e.target.value)}
                  aria-invalid={!valid}
                  aria-label="Invoice config JSON"
                />
                {valid ? (
                  <div className={styles.okBox}>Valid JSON config.</div>
                ) : (
                  <ul className={styles.errorBox}>
                    {parsed.errors.slice(0, 12).map(e => <li key={e}>{e}</li>)}
                    {parsed.errors.length > 12 && <li>…and {parsed.errors.length - 12} more</li>}
                  </ul>
                )}
                <div className={styles.row}>
                  <Button size="sm" variant="outline" disabled={!valid} onClick={() => setText(pretty(config))}>Format</Button>
                </div>
              </div>
            )}

            <div className={styles.actions}>
              <Button onClick={save} loading={saving} disabled={!valid || !dirty || loading}>Save invoice settings</Button>
              <Button variant="outline" disabled={!dirty || saving} onClick={() => setText(savedText)}>Discard changes</Button>
              <Button variant="ghost" disabled={saving} onClick={() => setText(pretty(DEFAULT_INVOICE_CONFIG))}>Reset to defaults</Button>
            </div>
          </div>

          <div className={styles.preview}>
            <div className={styles.previewLabel}>Live preview (sample order){!valid && ' — showing last valid config'}</div>
            <ScaledInvoice order={SAMPLE_ORDER} config={config} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
