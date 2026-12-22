'use client';
import { useMemo } from 'react';
import { usePathname as useNextPathname, useRouter as useNextRouter } from 'next/navigation';
import { localizePath, stripLocale } from './config';
import { useLocale } from './LocaleProvider';

export { useSearchParams } from 'next/navigation';

/** The path without its language, so it is the same on the server and in the browser. */
export const usePathname = () => stripLocale(useNextPathname());

/** next/navigation router that stays in the visitor's language. */
export function useRouter(): ReturnType<typeof useNextRouter> {
  const router = useNextRouter();
  const locale = useLocale();
  return useMemo(() => ({
    ...router,
    push: (href, options) => router.push(localizePath(href, locale), options),
    replace: (href, options) => router.replace(localizePath(href, locale), options),
    prefetch: (href, options) => router.prefetch(localizePath(href, locale), options),
  }), [router, locale]);
}
