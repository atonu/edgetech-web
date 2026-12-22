import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

// Private pages are not blocked here: they carry a "noindex" tag, which Google must be able to read.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
