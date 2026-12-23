import { create } from 'zustand';
import { StockItemDto, UpdateStockRequest, stockApi } from '@/lib/api';

/** Hidden products are left out of the alerts, because nobody can order them. */
export const isOutOfStock = (item: StockItemDto) => item.isActive && item.stock <= 0;
export const isLowStock = (item: StockItemDto) => item.isActive && item.stock > 0 && item.stock <= item.lowStockLevel;
/** Buyers can still order it, although the count says there is none left. */
export const sellsWithoutStock = (item: StockItemDto) => isOutOfStock(item) && item.availability === 'InStock';

interface StockState {
  items: StockItemDto[] | null;
  failed: boolean;
  load: () => Promise<void>;
  save: (id: number, change: UpdateStockRequest) => Promise<void>;
}

/** Shared by the admin side menu (alert count) and the stock page. */
export const useStockStore = create<StockState>(set => ({
  items: null,
  failed: false,
  load: async () => {
    try {
      const { data } = await stockApi.getAll();
      set({ items: data, failed: false });
    } catch {
      set({ failed: true }); // keep the last list
    }
  },
  save: async (id, change) => {
    const { data } = await stockApi.update(id, change);
    set(state => ({ items: state.items?.map(item => (item.id === id ? data : item)) ?? null }));
  },
}));
