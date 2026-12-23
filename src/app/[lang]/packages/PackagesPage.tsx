'use client';
import { useTr } from '@/i18n/LocaleProvider';
import { useEffect, useState } from 'react';
import Link from '@/i18n/Link';
import { Package, Boxes } from 'lucide-react';
import toast from 'react-hot-toast';
import { packagesApi, PackageDto } from '@/lib/api';
import { Skeleton } from '@/components/ui/Skeleton';
import PackageShowcaseCard from '@/components/products/PackageShowcaseCard';
import styles from './packages.module.css';

export default function PackagesPage({ initial }: { initial: PackageDto[] | null }) {
  const tr = useTr();
  const [packages, setPackages] = useState<PackageDto[]>(initial ?? []);
  const [loading, setLoading] = useState(!initial);

  useEffect(() => {
    packagesApi.getAll()
      .then(res => setPackages(res.data ?? []))
      .catch(() => { if (!initial) toast.error(tr('Failed to load packages.')); })
      .finally(() => setLoading(false));
  }, [initial]);

  return (
    <div className={styles.page}>
      <div className="container">
        <div className={styles.header}>
          <span className="section-label"><Boxes size={14} /> {tr('Bundle packages')}</span>
          <h1><span className="gradient-text">{tr('Ready-made packages')}</span></h1>
          <p className="text-muted">{tr('Full setups at one price. Add everything to your cart in one tap.')}</p>
        </div>

        {loading ? (
          <div className={styles.grid}>
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={`pkg-skel-${i}`} className={styles.card}>
                <Skeleton width="100%" height="180px" radius="var(--radius-md)" style={{ marginBottom: 16 }} />
                <Skeleton width="70%" height="1.4rem" />
                <Skeleton width="100%" height="3rem" />
                <Skeleton width="50%" height="1.8rem" />
                <Skeleton width="100%" height="44px" radius="var(--radius-md)" />
              </div>
            ))}
          </div>
        ) : packages.length === 0 ? (
          <div className={styles.emptyState}>
            <Package size={64} />
            <h2>{tr('No packages available yet')}</h2>
            <p className="text-muted">{tr('Check back soon, or build your own setup.')}</p>
            <Link href="/package-builder" className="btn btn-primary btn-lg" style={{ marginTop: 16 }}>
              {tr('Build Your Solution')}
            </Link>
          </div>
        ) : (
          <div className={styles.grid}>
            {packages.map(pkg => (
              <PackageShowcaseCard key={pkg.id} pkg={pkg} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
