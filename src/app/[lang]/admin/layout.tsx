import type { Metadata } from 'next';
import AdminShell from './AdminShell';

export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: true } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
