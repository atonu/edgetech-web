'use client';

import { FormEvent, useState } from 'react';
import { Search } from 'lucide-react';
import toast from 'react-hot-toast';
import Link from '@/i18n/Link';
import { AVAILABILITY_LABELS, ProductAvailability, StockItemDto, UpdateStockRequest } from '@/lib/api';
import { getImageUrl } from '@/lib/imageUrl';
import { isLowStock, isOutOfStock, sellsWithoutStock, useStockStore } from '@/store/useStockStore';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Select } from '@/components/ui/shadcn';
import styles from './admin.module.css';
import stock from './stock.module.css';

export default function StockPage() {
  const { items, failed, load } = useStockStore();
  const [search, setSearch] = useState('');

  if (!items) {
    return failed
      ? <p>Stock could not be loaded. <Button size="sm" variant="outline" onClick={load}>Try again</Button></p>
      : <p className={styles.muted}>Loading stock…</p>;
  }

  const byCount = (a: StockItemDto, b: StockItemDto) => a.stock - b.stock;
  const out = items.filter(isOutOfStock).sort(byCount);
  const low = items.filter(isLowStock).sort(byCount);
  const words = search.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = items.filter(item => {
    const text = `${item.name} ${item.sku ?? ''} ${item.brandName} ${item.categoryName}`.toLowerCase();
    return words.every(word => text.includes(word));
  });

  return (
    <div className={styles.panelGrid}>
      <div className={stock.panels}>
        <StockPanel title="Out of stock" items={out} empty="Nothing is out of stock." />
        <StockPanel title="Running low" items={low} empty="Nothing is running low." />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>All products ({items.length})</CardTitle>
          <CardDescription>A count below 0 means those units are sold but you do not have them yet. The low-stock level sets when a product appears under Running low.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className={styles.searchBar}>
            <Search size={15} />
            <Input aria-label="Search stock" placeholder="Search by name, SKU, brand or category…" value={search} onChange={e => setSearch(e.target.value)} />
          </div>
          {shown.length === 0
            ? <p className={styles.muted}>No products match.</p>
            // The key resets a row when its saved values change.
            : shown.map(item => <StockRow key={`${item.id}-${item.stock}-${item.lowStockLevel}-${item.availability}`} item={item} />)}
        </CardContent>
      </Card>
    </div>
  );
}

function StockPanel({ title, items, empty }: { title: string; items: StockItemDto[]; empty: string }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title} ({items.length})</CardTitle></CardHeader>
      <CardContent>
        {items.length === 0 ? <p className={styles.muted}>{empty}</p> : (
          <ul className={stock.panelList}>
            {items.map(item => (
              <li key={item.id}>
                <a href={`#stock-${item.id}`}>{item.name}</a>
                {sellsWithoutStock(item) && <span className={stock.flag}>Still on sale</span>}
                <strong>{item.stock}</strong>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function StockRow({ item }: { item: StockItemDto }) {
  const save = useStockStore(state => state.save);
  const [count, setCount] = useState(String(item.stock));
  const [level, setLevel] = useState(String(item.lowStockLevel));
  const [availability, setAvailability] = useState<ProductAvailability>(item.availability);
  const [saving, setSaving] = useState(false);
  const image = getImageUrl(item.imageUrl);

  // Only changed fields are sent, so a sale made meanwhile is not overwritten by a status change.
  const change: UpdateStockRequest = {
    ...(count !== '' && Number(count) !== item.stock && { stock: Number(count) }),
    ...(level !== '' && Number(level) !== item.lowStockLevel && { lowStockLevel: Number(level) }),
    ...(availability !== item.availability && { availability }),
  };
  const changed = Object.keys(change).length > 0;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!changed) return;
    setSaving(true);
    try {
      await save(item.id, change);
      toast.success('Stock saved.');
    } catch {
      toast.error('Stock was not saved. Please try again.');
      setSaving(false);
    }
  };

  return (
    <form id={`stock-${item.id}`} className={stock.row} onSubmit={submit}>
      {/* eslint-disable-next-line @next/next/no-img-element -- tiny admin thumbnail */}
      {image ? <img src={image} alt="" className={styles.thumbnail} loading="lazy" /> : <span className={styles.thumbnailPlaceholder} />}
      <div className={stock.name}>
        {item.isActive ? <Link href={`/admin/products?edit=${encodeURIComponent(item.slug)}`}>{item.name}</Link> : item.name}
        <span className={styles.muted}>
          {[item.brandName, item.categoryName, item.sku].filter(Boolean).join(' · ')}{!item.isActive && ' · Hidden from the shop'}
        </span>
        {sellsWithoutStock(item) && <span className={stock.flag}>In Stock with {item.stock} units: buyers can still order it</span>}
      </div>
      <label>Units<Input type="number" step="1" value={count} onChange={e => setCount(e.target.value)} required /></label>
      <label>Low at<Input type="number" step="1" min="0" value={level} onChange={e => setLevel(e.target.value)} required /></label>
      <label>Status
        <Select value={availability} onChange={e => setAvailability(e.target.value as ProductAvailability)}>
          {Object.entries(AVAILABILITY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </Select>
      </label>
      {changed && <Button type="submit" size="sm" loading={saving}>Save</Button>}
    </form>
  );
}
