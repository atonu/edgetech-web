import type { Metadata } from 'next';
import { Suspense } from 'react';
import { pageMetadata, toLocale } from '@/lib/seo';
import TrackOrder from './TrackOrder';

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { lang } = await params;
  return pageMetadata({
    title: 'Track your order',
    description: 'Check the status of your EdgeTechBD order with your order number and phone number.',
    path: '/track-order',
    locale: toLocale(lang),
  });
}

export default function TrackOrderPage() {
  return (
    <Suspense>
      <TrackOrder />
    </Suspense>
  );
}
