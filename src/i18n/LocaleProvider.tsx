'use client';
import { createContext, useCallback, useContext } from 'react';
import { defaultLocale, type Locale } from './config';
import { translate } from './translate';
import { messages } from './messages';

const LocaleContext = createContext<Locale>(defaultLocale);
const TextsContext = createContext<Record<string, string>>({});

interface Props {
  locale: Locale;
  /** Translations from bn.ts. The layout sends them only on Bangla pages, so English pages stay small. */
  texts: Record<string, string>;
  children: React.ReactNode;
}

export default function LocaleProvider({ locale, texts, children }: Props) {
  return (
    <LocaleContext.Provider value={locale}>
      <TextsContext.Provider value={texts}>{children}</TextsContext.Provider>
    </LocaleContext.Provider>
  );
}

export const useLocale = () => useContext(LocaleContext);
export const useT = () => messages[useLocale()];

/** tr('English text') gives the Bangla text from bn.ts on /bn pages. Works for shop content too, such as category names. */
export function useTr() {
  const locale = useLocale();
  const texts = useContext(TextsContext);
  return useCallback((text: string, values?: Record<string, string | number>) => translate(text, locale, texts, values), [locale, texts]);
}
