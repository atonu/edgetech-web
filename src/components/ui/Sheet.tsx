'use client';
import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useTr } from '@/i18n/LocaleProvider';
import styles from './Sheet.module.css';

interface Props {
  title: string;
  onClose: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/** Panel that slides up from the bottom of the screen. Render it only while it is open. */
export default function Sheet({ title, onClose, footer, children }: Props) {
  const tr = useTr();
  const ref = useRef<HTMLDialogElement>(null);
  // showModal keeps the keyboard inside the panel and makes Escape close it.
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={styles.sheet}
      aria-label={title}
      onCancel={e => { e.preventDefault(); onClose(); }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className={styles.inner}>
        <div className={styles.header}>
          <h2>{title}</h2>
          <button type="button" onClick={onClose} aria-label={tr('Close')}><X size={22} /></button>
        </div>
        <div className={styles.body}>{children}</div>
        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </dialog>
  );
}
