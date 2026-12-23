'use client';
import { useState } from 'react';
import { useLocale, useTr } from '@/i18n/LocaleProvider';
import type { BrandDto, CategoryDto, FacetDto, ProductFacetsDto } from '@/lib/api';
import { formatTaka } from '@/lib/money';
import { PRICE_RANGES, type ProductFilters } from '@/lib/productQuery';
import styles from '@/app/[lang]/products/products.module.css';

/** Address-bar values to change. Null removes a filter. */
export type FilterChange = Partial<Record<'category' | 'brand' | 'minPrice' | 'maxPrice' | 'resolution' | 'placement', string | number | null>>;

interface Props {
  filters: ProductFilters;
  categories: CategoryDto[];
  brands: BrandDto[];
  /** Null until loaded: every brand is offered then, and the camera filters stay hidden. */
  facets: ProductFacetsDto | null;
  onChange: (change: FilterChange) => void;
}

export default function ProductFilterFields({ filters, categories, brands, facets, onChange }: Props) {
  const tr = useTr();
  const locale = useLocale();
  const { minPrice, maxPrice } = filters;
  const money = (amount: number) => formatTaka(amount, locale);

  const brandChoices = facets?.brands ?? brands.filter(b => (b.productCount ?? 1) > 0).map(b => ({ value: b.slug, label: b.name, count: b.productCount ?? 0 }));
  const priceChoices = PRICE_RANGES.filter(range => !facets || (facets.maxPrice >= range.min && facets.minPrice <= (range.max ?? Infinity)));
  const placements = (facets?.placements ?? []).map(f => ({ ...f, label: tr(f.value === 'outdoor' ? 'Outdoor' : 'Indoor') }));

  return (
    <>
      <Choices label={tr('Category')} selected={filters.category}
        choices={categories.map(c => ({ value: c.slug ?? c.name, label: tr(c.name), count: c.productCount ?? 0 }))}
        onPick={category => onChange({ category })} />

      <div className={styles.filterGroup}>
        <span className={styles.filterLabel}>{tr('Price')}</span>
        <div className={styles.filterOptions}>
          {priceChoices.map(({ min, max }) => {
            const active = (minPrice ?? 0) === min && maxPrice === max;
            return (
              <button key={min} type="button" className={styles.filterOption} aria-pressed={active}
                onClick={() => onChange(active ? { minPrice: null, maxPrice: null } : { minPrice: min || null, maxPrice: max ?? null })}>
                {min === 0 ? tr('Under {price}', { price: money(max!) }) : max ? `${money(min)} – ${money(max)}` : tr('{price} and up', { price: money(min) })}
              </button>
            );
          })}
        </div>
        {/* The key refills the boxes when a quick choice or Clear all changes the price. */}
        <PriceInputs key={`${minPrice}-${maxPrice}`} min={minPrice} max={maxPrice} onChange={onChange} />
      </div>

      <Choices label={tr('Brand')} selected={filters.brand} choices={brandChoices} onPick={brand => onChange({ brand })} />
      <Choices label={tr('Where it goes')} selected={filters.placement} choices={placements} onPick={placement => onChange({ placement })} />
      <Choices label={tr('Resolution')} selected={filters.resolution} choices={facets?.resolutions ?? []} onPick={resolution => onChange({ resolution })} />
    </>
  );
}

function Choices({ label, choices, selected, onPick }: { label: string; choices: FacetDto[]; selected: string; onPick: (value: string | null) => void }) {
  // Keep a chosen value visible, so it can be switched off when the list no longer has it.
  const shown = !selected || choices.some(c => c.value === selected) ? choices : [...choices, { value: selected, label: selected, count: 0 }];
  if (shown.length === 0) return null;
  return (
    <div className={styles.filterGroup}>
      <span className={styles.filterLabel}>{label}</span>
      <div className={styles.filterOptions}>
        {shown.map(choice => (
          <button key={choice.value} type="button" className={styles.filterOption} aria-pressed={choice.value === selected}
            onClick={() => onPick(choice.value === selected ? null : choice.value)}>
            {choice.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function PriceInputs({ min, max, onChange }: { min?: number; max?: number; onChange: (change: FilterChange) => void }) {
  const tr = useTr();
  const [low, setLow] = useState(min ? String(min) : '');
  const [high, setHigh] = useState(max ? String(max) : '');
  // Applied on Enter or when leaving the box, not on every key.
  const apply = () => {
    let [from, to] = [Number(low) || null, Number(high) || null];
    if (from && to && from > to) [from, to] = [to, from];
    if (from !== (min ?? null) || to !== (max ?? null)) onChange({ minPrice: from, maxPrice: to });
  };
  return (
    <form className={styles.priceInputs} onSubmit={e => { e.preventDefault(); apply(); }}>
      <input type="number" min="0" inputMode="numeric" className="input" placeholder={tr('Lowest')} aria-label={tr('Lowest price')} value={low} onChange={e => setLow(e.target.value)} onBlur={apply} />
      <span>–</span>
      <input type="number" min="0" inputMode="numeric" className="input" placeholder={tr('Highest')} aria-label={tr('Highest price')} value={high} onChange={e => setHigh(e.target.value)} onBlur={apply} />
      <button type="submit" hidden />
    </form>
  );
}
