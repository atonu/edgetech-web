'use client';
import { useTr } from '@/i18n/LocaleProvider';
import { usePolicyPage } from '@/hooks/usePolicyPage';
import { AlertCircle } from 'lucide-react';
import type { PolicyPageDto } from '@/lib/api';
import styles from './ProductBannerSection.module.css';

interface ProductBannerSectionProps {
  productNotes?: string | null;
  /** Loaded on the server, so the text does not pop in later. */
  initial?: PolicyPageDto | null;
}

/** Shop promises and notices, edited in Admin > Banners, shown as still text. */
export default function ProductBannerSection({ productNotes, initial }: ProductBannerSectionProps) {
  const tr = useTr();
  const { page } = usePolicyPage('product-banner', initial ?? undefined);
  const items = [...(page?.sections ?? [])].sort((a, b) => a.order - b.order);
  const note = productNotes?.trim();

  return (
    <div className={styles.sectionContainer}>
      {note && (
        <div className={styles.dynamicNotice}>
          <AlertCircle size={18} className={styles.noticeIcon} />
          <p className={styles.noticeText}>{note}</p>
        </div>
      )}
      {items.length > 0 && (
        <ul className={styles.list}>
          {items.map(item => (
            <li key={item.id ?? item.order} className={styles.item}>
              {item.highlightText && <span className={styles.itemIcon} aria-hidden>{item.highlightText}</span>}
              <div>
                <strong className={styles.itemTitle}>{tr(item.title)}</strong>
                {item.body && <p className={styles.itemBody}>{tr(item.body)}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
