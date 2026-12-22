'use client';
import Link from '@/i18n/Link';
import { useT } from '@/i18n/LocaleProvider';

export default function NotFound() {
  const t = useT().notFound;
  return (
    <div className="container" style={{ padding: '80px 16px', textAlign: 'center' }}>
      <h1>{t.title}</h1>
      <p className="text-muted">{t.body}</p>
      <Link href="/products" className="btn btn-primary" style={{ marginTop: 16 }}>{t.action}</Link>
    </div>
  );
}
