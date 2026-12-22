'use client';
import { createContext, useContext } from 'react';
import { defaultLocale, type Locale } from './config';
import { messages } from './messages';

const LocaleContext = createContext<Locale>(defaultLocale);

export default function LocaleProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export const useLocale = () => useContext(LocaleContext);
export const useT = () => messages[useLocale()];
