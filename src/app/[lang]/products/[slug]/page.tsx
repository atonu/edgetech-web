import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import JsonLd from '@/components/JsonLd';
import type { DeliveryRates, PagedResult, PolicyPageDto, ProductDto, ProductListDto } from '@/lib/api';
import { breadcrumbJsonLd, pageMetadata, productJsonLd, productPath, toLocale } from '@/lib/seo';
import { fetchApi } from '@/lib/server/fetchApi';
import ProductDetail from './ProductDetail';

type Props = { params: Promise<{ lang: string; slug: string }> };

// Each product page is built on its first visit, then reused and refreshed every minute.
export const generateStaticParams = () => [];

const loadProduct = (slug: string) => fetchApi<ProductDto>(`/products/${encodeURIComponent(slug)}`);

function readSlug(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    notFound(); // broken % code in the address
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, slug } = await params;
  const { data: product } = await loadProduct(readSlug(slug));
  if (!product) return { title: 'Product' };
  return pageMetadata({
    title: `${product.name} price in Bangladesh`,
    description: product.shortDescription || product.description || `Buy ${product.name} from EdgeTechBD with official warranty.`,
    path: productPath(product.slug),
    locale: toLocale(lang),
    image: product.primaryImageUrl,
  });
}

export default async function Page({ params }: Props) {
  const slug = readSlug((await params).slug);
  const { data: product, missing } = await loadProduct(slug);
  if (missing) notFound();

  const [related, notices, rates] = await Promise.all([
    product ? fetchApi<PagedResult<ProductListDto>>(`/products?category=${encodeURIComponent(product.categorySlug)}&pageSize=6`) : null,
    fetchApi<PolicyPageDto>('/policy-pages/product-banner'),
    fetchApi<DeliveryRates>('/delivery-rates'),
  ]);

  return (
    <>
      {product && <JsonLd data={productJsonLd(product)} />}
      {product && <JsonLd data={breadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: product.categoryName, path: `/products?category=${encodeURIComponent(product.categorySlug)}` },
        { name: product.name, path: productPath(product.slug) },
      ])} />}
      <ProductDetail
        key={slug}
        slug={slug}
        initial={product}
        initialRelated={related?.data?.items ?? []}
        notices={notices.data}
        initialRates={rates.data}
      />
    </>
  );
}
