'use client';
import Link from '@/i18n/Link';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { Zap } from 'lucide-react';
import { ProductListDto, productsApi } from '@/lib/api';
import { useLocale, useTr } from '@/i18n/LocaleProvider';
import { formatTaka } from '@/lib/money';
import { getImageUrl } from '@/lib/imageUrl';
import styles from './Header.module.css';

/** Up to 5 matching products under a search box. Render it inside a positioned parent. */
export default function SearchSuggestions({ query, onSelect }: { query: string; onSelect: () => void }) {
  const tr = useTr();
  const locale = useLocale();
  const q = query.trim();
  const [results, setResults] = useState<ProductListDto[] | null>(null);

  useEffect(() => {
    if (q.length < 2) return;
    let stale = false; // a slower, older request must not overwrite newer results
    const timer = setTimeout(() => {
      productsApi.getAll({ search: q, pageSize: 5 })
        .then(r => { if (!stale) setResults(r.data.items.slice(0, 5)); })
        .catch(() => { if (!stale) setResults([]); });
    }, 250);
    return () => { stale = true; clearTimeout(timer); };
  }, [q]);

  if (q.length < 2 || results === null) return null;

  return (
    // preventDefault keeps the input focused, so the panel doesn't close before the click lands
    <div className={styles.suggestPanel} onMouseDown={e => e.preventDefault()} role="listbox">
      {results.length === 0 ? (
        <div className={styles.suggestEmpty}>{tr('No products found')}</div>
      ) : (
        <>
          {results.map(p => {
            const img = getImageUrl(p.primaryImageUrl);
            return (
              <Link key={p.id} href={`/products/${p.slug}`} className={styles.suggestRow} onClick={onSelect} role="option" aria-selected={false}>
                <span className={styles.suggestThumb}>
                  {img ? <Image src={img} alt="" width={40} height={40} /> : <Zap size={16} />}
                </span>
                <span className={styles.suggestName}>{p.name}</span>
                <span className={styles.suggestPrice}>{formatTaka(p.discountPrice ?? p.price, locale)}</span>
              </Link>
            );
          })}
          <Link href={`/search?q=${encodeURIComponent(q)}`} className={styles.suggestAll} onClick={onSelect}>
            {tr('See all results for “{query}”', { query: q })}
          </Link>
        </>
      )}
    </div>
  );
}
