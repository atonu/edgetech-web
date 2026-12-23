'use client';
import Image from 'next/image';
import { usePathname } from '@/i18n/navigation';
import { useTr } from '@/i18n/LocaleProvider';
import { useWhatsAppUrl } from '@/store/useWhatsAppStore';
import styles from './WhatsAppButton.module.css';

/** Floating button for tablets and computers. Phones have WhatsApp in the bottom menu. */
export default function WhatsAppButton() {
  const tr = useTr();
  const url = useWhatsAppUrl();
  const pathname = usePathname();
  if (pathname.startsWith('/admin')) return null; // it would cover the admin's own buttons
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={styles.floatingBtn}
      aria-label={tr('Chat with EdgeTechBD on WhatsApp')}
      title={tr('Chat with EdgeTechBD on WhatsApp')}
    >
      <div className={styles.pulseRing} />
      <div className={styles.imageWrap}>
        <Image src="/wa.png" alt="" width={58} height={58} className={styles.waImage} />
      </div>
    </a>
  );
}
