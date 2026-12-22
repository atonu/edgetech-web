import { Skeleton } from '@/components/ui/Skeleton';
import styles from './ProductCard.module.css';

export default function ProductCardSkeleton() {
  return (
    <div className={styles.card} aria-hidden="true">
      <div className={styles.imageWrap}>
        <Skeleton height="100%" radius="0" style={{ position: 'absolute', inset: 0 }} />
      </div>
      <div className={styles.info}>
        <Skeleton width="50%" height="1.1rem" />
        <Skeleton width="90%" height="0.85rem" />
        <Skeleton width="60%" height="0.85rem" />
      </div>
      <div className={styles.actions}>
        <Skeleton width="100%" height="44px" radius="var(--radius-sm)" />
      </div>
    </div>
  );
}
