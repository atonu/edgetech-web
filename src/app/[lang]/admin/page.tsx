import { redirect } from 'next/navigation';
import { localizePath } from '@/i18n/config';
import { toLocale } from '@/lib/seo';
import { adminHome } from './sections';

export default async function Page({ params }: { params: Promise<{ lang: string }> }) {
  redirect(localizePath(adminHome, toLocale((await params).lang)));
}
