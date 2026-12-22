'use client';
import NextLink from 'next/link';
import type { ComponentProps } from 'react';
import { localizePath } from './config';
import { useLocale } from './LocaleProvider';

/** next/link that stays in the visitor's language. */
export default function Link({ href, ...props }: ComponentProps<typeof NextLink>) {
  const locale = useLocale();
  return <NextLink href={typeof href === 'string' ? localizePath(href, locale) : href} {...props} />;
}
