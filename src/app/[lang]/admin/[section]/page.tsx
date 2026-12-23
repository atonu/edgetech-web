import { notFound } from 'next/navigation';
import AdminPanel from '../AdminPanel';
import StockPage from '../StockPage';
import { adminSections } from '../sections';

export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section: slug } = await params;
  const section = adminSections.find(s => s.slug === slug);
  if (!section) notFound();
  return section.key === 'stock' ? <StockPage /> : <AdminPanel key={slug} section={section.key} />;
}
