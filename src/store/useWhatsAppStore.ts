import { useEffect } from 'react';
import { create } from 'zustand';
import { useTr } from '@/i18n/LocaleProvider';
import { WHATSAPP_NUMBER } from '@/lib/seo';

const useWhatsAppStore = create<{ message: string | null }>(() => ({ message: null }));

const whatsAppLink = (message: string) => `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;

/** Product and package pages set the message that the site's WhatsApp buttons send. Returns their link. */
export function useWhatsAppMessage(message: string | null) {
  useEffect(() => {
    useWhatsAppStore.setState({ message });
    return () => useWhatsAppStore.setState({ message: null });
  }, [message]);
  return message ? whatsAppLink(message) : undefined;
}

export function useWhatsAppUrl() {
  const tr = useTr();
  const message = useWhatsAppStore(state => state.message);
  return whatsAppLink(message ?? tr('Hello EdgeTechBD, I would like to know about your products.'));
}
