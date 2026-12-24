// src/store/useCartStore.ts
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { CartQuote, ProductListDto, PackageDto } from '@/lib/api';
import { itemFromCartItem, itemFromProduct, trackAddToCart, trackRemoveFromCart } from '@/lib/gtm';
import { aggregatePackageItems } from '@/lib/packageItems';

export interface CartItem {
  id: number;
  productId: number;
  /** Missing on carts saved before links used it. */
  slug?: string;
  productName: string;
  imageUrl?: string;
  price: number;
  discountPrice?: number;
  quantity: number;
  stock: number;
}

export interface CartPackageItem {
  productId: number;
  productName: string;
  imageUrl?: string;
  quantity: number;
  unitPrice: number;
}

// A selected bundle template. Billed at packagePrice (not the sum of its items) but its
// component products are what actually ship — the items list is kept for display.
export interface CartPackage {
  packageId: number;
  name: string;
  description?: string;
  imageUrl?: string;
  regularPrice: number;
  packagePrice: number;
  quantity: number;
  items: CartPackageItem[];
}

interface CartState {
  items: CartItem[];
  packages: CartPackage[];
  isOpen: boolean;
  /** `source` is only for analytics attribution (product_card | product_detail | package_builder). */
  /** Adding never opens the cart drawer; callers show a toast instead. */
  addItem: (product: ProductListDto, quantity?: number, source?: string) => void;
  /** For "Order now": makes sure the cart holds at least this many, without adding to what is already there. */
  orderItem: (product: ProductListDto, quantity: number, source: string) => void;
  removeItem: (productId: number) => void;
  updateQuantity: (productId: number, quantity: number) => void;
  addPackage: (pkg: PackageDto, quantity?: number) => void;
  /** Same as orderItem, for a package. */
  orderPackage: (pkg: PackageDto, quantity?: number) => void;
  removePackage: (packageId: number) => void;
  updatePackageQuantity: (packageId: number, quantity: number) => void;
  /** Replaces saved prices with today's. Returns true if any changed. */
  syncPrices: (quote: CartQuote) => boolean;
  clearCart: () => void;
  toggleCart: () => void;
  openCart: () => void;
  closeCart: () => void;
  total: () => number;
  count: () => number;
}

const packageUnitCount = (p: CartPackage) => p.items.reduce((sum, i) => sum + i.quantity, 0) * p.quantity;

// On phones the drawer covers the whole screen, so adding an item only shows the toast.

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      packages: [],
      isOpen: false,
      addItem: (product, quantity = 1, source = 'unknown') => {
        trackAddToCart([itemFromProduct(product, quantity)], source);
        const existing = get().items.find(i => i.productId === product.id);
        if (existing) {
          set(s => ({ items: s.items.map(i => i.productId === product.id ? { ...i, quantity: i.quantity + quantity } : i) }));
        } else {
          set(s => ({
            items: [...s.items, {
              id: Date.now(), productId: product.id, slug: product.slug, productName: product.name,
              imageUrl: product.primaryImageUrl, price: product.price,
              discountPrice: product.discountPrice, quantity, stock: product.stock
            }]
          }));
        }
      },
      orderItem: (product, quantity, source) => {
        const inCart = get().items.find(i => i.productId === product.id)?.quantity ?? 0;
        if (quantity > inCart) get().addItem(product, quantity - inCart, source);
      },
      removeItem: (productId) => {
        const removed = get().items.find(i => i.productId === productId);
        if (removed) trackRemoveFromCart([itemFromCartItem(removed)]);
        set(s => ({ items: s.items.filter(i => i.productId !== productId) }));
      },
      updateQuantity: (productId, quantity) => {
        if (quantity <= 0) { get().removeItem(productId); return; }
        const current = get().items.find(i => i.productId === productId);
        // Report the delta, not the new total — GA4 counts quantity added/removed.
        if (current && quantity !== current.quantity) {
          const delta = quantity - current.quantity;
          if (delta > 0) trackAddToCart([itemFromCartItem(current, delta)], 'quantity_stepper');
          else trackRemoveFromCart([itemFromCartItem(current, -delta)]);
        }
        set(s => ({ items: s.items.map(i => i.productId === productId ? { ...i, quantity } : i) }));
      },
      addPackage: (pkg, quantity = 1) => {
        const existing = get().packages.find(p => p.packageId === pkg.id);
        if (existing) {
          set(s => ({ packages: s.packages.map(p => p.packageId === pkg.id ? { ...p, quantity: p.quantity + quantity } : p) }));
        } else {
          set(s => ({
            packages: [...s.packages, {
              packageId: pkg.id,
              name: pkg.name,
              description: pkg.description,
              imageUrl: pkg.imageUrl,
              regularPrice: pkg.regularPrice,
              packagePrice: pkg.packagePrice,
              quantity,
              items: aggregatePackageItems(pkg.items).map(i => ({
                productId: i.productId,
                productName: i.productName,
                imageUrl: i.imageUrl,
                quantity: i.quantity,
                unitPrice: i.unitPrice,
              })),
            }]
          }));
        }
      },
      orderPackage: (pkg, quantity = 1) => {
        const inCart = get().packages.find(p => p.packageId === pkg.id)?.quantity ?? 0;
        if (quantity > inCart) get().addPackage(pkg, quantity - inCart);
      },
      removePackage: (packageId) => set(s => ({ packages: s.packages.filter(p => p.packageId !== packageId) })),
      updatePackageQuantity: (packageId, quantity) => {
        if (quantity <= 0) { get().removePackage(packageId); return; }
        set(s => ({ packages: s.packages.map(p => p.packageId === packageId ? { ...p, quantity } : p) }));
      },
      syncPrices: (quote) => {
        const prices = new Map(quote.items.map(i => [i.productId, i.unitPrice]));
        const packagePrices = new Map(quote.packages.map(p => [p.packageId, p.packagePrice]));
        let changed = false;
        const items = get().items.map(item => {
          const now = prices.get(item.productId);
          if (now === undefined || now === (item.discountPrice ?? item.price)) return item;
          changed = true;
          return now < item.price ? { ...item, discountPrice: now } : { ...item, price: now, discountPrice: undefined };
        });
        const packages = get().packages.map(pkg => {
          const now = packagePrices.get(pkg.packageId);
          if (now === undefined || now === pkg.packagePrice) return pkg;
          changed = true;
          return { ...pkg, packagePrice: now };
        });
        if (changed) set({ items, packages });
        return changed;
      },
      clearCart: () => set({ items: [], packages: [] }),
      toggleCart: () => set(s => ({ isOpen: !s.isOpen })),
      openCart: () => set({ isOpen: true }),
      closeCart: () => set({ isOpen: false }),
      total: () =>
        get().items.reduce((sum, i) => sum + (i.discountPrice ?? i.price) * i.quantity, 0) +
        get().packages.reduce((sum, p) => sum + p.packagePrice * p.quantity, 0),
      count: () =>
        get().items.reduce((sum, i) => sum + i.quantity, 0) +
        get().packages.reduce((sum, p) => sum + packageUnitCount(p), 0),
    }),
    { name: 'et-cart', partialize: (s) => ({ items: s.items, packages: s.packages }) }
  )
);
