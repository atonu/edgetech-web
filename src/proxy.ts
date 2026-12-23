import { NextResponse, type NextRequest } from 'next/server';
import { defaultLocale, isLocale, stripLocale } from '@/i18n/config';

const SITE_HOST = 'edgetech.com.bd';

/** English pages keep their plain address and are served from app/[lang] as /en. */
export function proxy(request: NextRequest) {
  // One address for the shop. The payment page returns buyers to edgetech.com.bd, and a cart started on
  // www.edgetech.com.bd is invisible there, because browsers keep the two apart.
  if (request.headers.get('host') === `www.${SITE_HOST}`) {
    return NextResponse.redirect(`https://${SITE_HOST}${request.nextUrl.pathname}${request.nextUrl.search}`, 308);
  }

  const url = request.nextUrl.clone();
  const first = url.pathname.split('/')[1];

  if (first === defaultLocale) {
    url.pathname = stripLocale(url.pathname);
    return NextResponse.redirect(url, 308);
  }
  if (isLocale(first)) return NextResponse.next();

  url.pathname = `/${defaultLocale}${url.pathname === '/' ? '' : url.pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Everything except the API, uploaded images, Next.js files and static files.
  matcher: ['/((?!api/|_next/|product-images/|.*\\.(?:png|jpg|jpeg|webp|gif|svg|ico|js|json|txt|xml|css|map)$).*)'],
};
