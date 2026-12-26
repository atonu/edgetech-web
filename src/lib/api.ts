// src/lib/api.ts
import axios from 'axios';
import { stripLocale } from '@/i18n/config';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '';

export const api = axios.create({
  baseURL: `${API_URL}/api`,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT from localStorage
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('et_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 responses
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      const pathname = stripLocale(window.location.pathname);
      const isProtectedPage = pathname.startsWith('/account') || pathname.startsWith('/admin');
      if (isProtectedPage) {
        const returnTo = encodeURIComponent(pathname + window.location.search);
        window.location.href = `/auth/login?returnTo=${returnTo}`;
      }
    }
    return Promise.reject(error);
  }
);

// Types
export type ProductAvailability = 'InStock' | 'TBA' | 'CallForPrice' | 'Upcoming' | 'OutOfStock';

export const AVAILABILITY_LABELS: Record<ProductAvailability, string> = {
  InStock: 'In Stock',
  TBA: 'TBA',
  CallForPrice: 'Call for price',
  Upcoming: 'Upcoming',
  OutOfStock: 'Out of stock',
};

/** The admin-set status; falls back to stock when an older API sends no availability. */
export function productAvailability(p: { stock: number; availability?: ProductAvailability }): ProductAvailability {
  return p.availability ?? (p.stock > 0 ? 'InStock' : 'OutOfStock');
}

export interface ProductListDto {
  id: number;
  name: string;
  slug: string;
  price: number;
  discountPrice?: number;
  primaryImageUrl?: string;
  stock: number;
  availability?: ProductAvailability;
  isFeatured: boolean;
  categoryName: string;
  categoryId?: number;
  categorySlug?: string;
  brandName: string;
  averageRating?: number;
  reviewCount?: number;
}

export interface ProductDto extends ProductListDto {
  description?: string;
  shortDescription?: string;
  notes?: string;
  sku?: string;
  isActive: boolean;
  categoryId: number;
  categorySlug: string;
  brandId: number;
  brandSlug: string;
  images: ProductImageDto[];
  specifications: ProductSpecDto[];
  averageRating: number;
  reviewCount: number;
  createdAt: string;
}

export interface ProductImageDto {
  id: number;
  imageUrl: string;
  isPrimary: boolean;
  displayOrder: number;
}

export interface ProductSpecDto {
  id: number;
  key: string;
  value: string;
  displayOrder: number;
}

export interface CreateSpecRequest {
  key: string;
  value: string;
  displayOrder: number;
}

export interface ReviewDto {
  id: number;
  userId: string;
  userName: string;
  rating: number;
  comment?: string;
  createdAt: string;
}

export interface CreateReviewRequest {
  rating: number;
  comment?: string;
}

export interface CategoryDto {
  id: number;
  name: string;
  isActive: boolean;
  slug?: string;
  description?: string;
  imageUrl?: string;
  displayOrder?: number;
  parentCategoryId?: number;
  subCategories?: CategoryDto[];
  /** Active products, including subcategories. Only the full category list sends it. */
  productCount?: number;
}

export interface CreateCategoryRequest {
  name: string;
  isActive: boolean;
}

export interface UpdateCategoryRequest extends CreateCategoryRequest {}

export interface BrandDto {
  id: number;
  name: string;
  slug: string;
  logoUrl?: string;
  description?: string;
  isActive: boolean;
  productCount?: number;
}

export interface CartItemDto {
  id: number;
  productId: number;
  productName: string;
  imageUrl?: string;
  price: number;
  discountPrice?: number;
  quantity: number;
  stock: number;
}

export interface CartDto {
  items: CartItemDto[];
  total: number;
}

export type DeliveryArea = 'InsideDhaka' | 'OutsideDhaka';

/** Flat charge per order in taka, set in the API's appsettings.json. */
export interface DeliveryRates {
  insideDhaka: number;
  outsideDhaka: number;
}

export interface OrderDto {
  id: number;
  orderNumber?: string;
  status: string;
  totalAmount: number;
  codCharge?: number;
  /** Missing on older orders and on orders for services only. */
  deliveryArea?: DeliveryArea | null;
  deliveryCharge?: number;
  customer: CustomerInfo;
  shippingAddress: ShippingAddress;
  notes?: string;
  adminNotes?: string;
  paymentMethod?: string;
  createdAt: string;
  items: OrderItemDto[];
  isEmi?: boolean;
  emiTenureMonths?: number;
  emiCompletedMonths?: number;
  emiMonthlyAmount?: number;
  emiBank?: string;
  packages?: OrderPackageDto[];
  services?: OrderServiceDto[];
  paymentStatus?: 'Pending' | 'Paid' | 'Failed' | 'Cancelled' | 'Refunded';
}

export interface CustomerInfo {
  fullName: string;
  email: string;
  phone: string;
}

export interface OrderItemDto {
  id: number;
  productId: number;
  productName: string;
  imageUrl?: string;
  unitPrice: number;
  quantity: number;
}

export interface ShippingAddress {
  fullName: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export interface PlaceOrderItemRequest {
  productId: number;
  quantity: number;
}

export interface PlaceOrderPackageRequest {
  packageId: number;
  quantity: number;
}

export interface PlaceOrderRequest {
  shippingAddress: ShippingAddress;
  notes?: string;
  paymentMethod: string;
  customer: CustomerInfo;
  items: PlaceOrderItemRequest[];
  fbp?: string | null;
  fbc?: string | null;
  gaClientId?: string | null;
  gclid?: string | null;
  isEmi?: boolean;
  emiTenureMonths?: number;
  emiBank?: string;
  packages?: PlaceOrderPackageRequest[];
  services?: { serviceId: number; quantity: number }[];
  deliveryArea?: DeliveryArea;
  /** The total on screen. The server refuses the order if the real total differs. */
  expectedTotal?: number;
  leadId?: string;
}

type CartLines = Pick<PlaceOrderRequest, 'items' | 'packages' | 'services'>;

/** Something in the cart that cannot be ordered now. */
export interface UnavailableLine {
  kind: 'product' | 'package' | 'service';
  id: number;
  name: string;
}

export interface CartQuote {
  items: { productId: number; unitPrice: number }[];
  packages: { packageId: number; packagePrice: number }[];
  unavailable: UnavailableLine[];
}

export interface OrderAccess {
  orderNumber: string;
  token: string;
}

export interface PlacedOrder {
  orderId: number;
  orderNumber?: string;
  invoiceToken?: string;
  gatewayUrl?: string;
}

/** An order whose online payment did not go through. Only `open` orders carry lines and amounts. */
export interface RetryInfo {
  state: 'open' | 'paid' | 'closed';
  orderNumber: string;
  lines?: { name: string; quantity: number; total: number }[];
  goodsTotal?: number;
  deliveryCharge?: number;
  codCharge?: number;
  paymentMethod?: string;
  unavailable?: string[];
}

export interface RetryPaymentRequest {
  paymentMethod: string;
  token?: string;
  expectedTotal: number;
  emiTenureMonths?: number;
  emiBank?: string;
}

export interface SaveLeadRequest extends CartLines {
  phone: string;
  name: string;
  address: string;
  district: string;
  deliveryArea?: DeliveryArea;
}

export interface UserDto {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  /** Optional delivery details, used to fill the checkout. */
  phone?: string | null;
  district?: string | null;
  address?: string | null;
}

/** Name and delivery details a user can change on My account. */
export interface ProfileUpdate { firstName: string; lastName: string; phone?: string; district?: string; address?: string }

export interface AuthResponse {
  token: string;
  refreshToken: string;
  expires: string;
  user: UserDto;
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface PackageSlot {
  slotKey: string;
  label: string;
  description: string;
  categorySlug: string;
  icon: string;
}

export interface PackageSlotWithProducts {
  slot: PackageSlot;
  products: ProductListDto[];
}

export interface PackageBuildDto {
  id: number;
  name: string;
  totalPrice: number;
  createdAt: string;
  components: PackageComponentDto[];
}

export interface PackageComponentDto {
  slotKey: string;
  productId: number;
  productName: string;
  imageUrl?: string;
  price: number;
  quantity: number;
}

export interface PackageItemDto {
  slotKey: string;
  productId: number;
  productName: string;
  imageUrl?: string;
  unitPrice: number;
  quantity: number;
  stock: number;
  availability?: ProductAvailability;
}

/** A package can be ordered only when every product in it is In Stock. */
export const packageCanOrder = (pkg: { items: PackageItemDto[] }) =>
  pkg.items.every(item => (item.availability ?? 'InStock') === 'InStock');

export interface PackageDto {
  id: number;
  name: string;
  description?: string;
  imageUrl?: string;
  isActive: boolean;
  isFeatured: boolean;
  regularPrice: number;
  packagePrice: number;
  items: PackageItemDto[];
  updatedAt: string;
}

export interface OrderPackageItemDto {
  productId: number;
  productName: string;
  imageUrl?: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderPackageDto {
  packageId: number;
  name: string;
  regularPrice: number;
  packagePrice: number;
  quantity: number;
  items: OrderPackageItemDto[];
}

export interface OrderServiceDto {
  serviceId: number;
  name: string;
  imageUrl?: string;
  unitPrice: number;
  quantity: number;
  isPerUnit: boolean;
}

export interface ServiceItemDto {
  id: number;
  name: string;
  images: string[];
  price: number;
  shortDescription?: string;
  description?: string;
  isPerUnit: boolean;
  isActive: boolean;
  displayOrder: number;
}

export interface ProductGroupDto {
  id: number;
  key: string;
  name: string;
  isActive: boolean;
  productIds: number[];
  updatedAt: string;
}

export interface HomeGroupsResponse {
  bestSellers: ProductListDto[];
  bestSellingPackages: PackageDto[];
  bestSellingProducts: ProductListDto[];
  mostPopular: ProductListDto[];
  newArrivals: ProductListDto[];
}

// API functions
export const productsApi = {
  getAll: (params?: Record<string, unknown>) => api.get<PagedResult<ProductListDto>>('/products', { params }),
  getFeatured: (count = 8) => api.get<ProductListDto[]>('/products/featured', { params: { count } }),
  getBySlug: (slug: string) => api.get<ProductDto>(`/products/${slug}`),
  getFacets: (params?: Record<string, unknown>) => api.get<ProductFacetsDto>('/products/facets', { params }),
  create: (data: unknown) => api.post('/products', data),
  update: (id: number, data: unknown) => api.put(`/products/${id}`, data),
  toggleFeatured: (id: number, isFeatured: boolean) => api.patch(`/products/${id}/featured`, { isFeatured }),
  delete: (id: number) => api.delete(`/products/${id}`),
  addImage: (id: number, imageUrl: string) => api.post<ProductImageDto>(`/products/${id}/images`, { imageUrl }),
  setPrimaryImage: (id: number, imageId: number) => api.patch(`/products/${id}/images/${imageId}/primary`),
  deleteImage: (id: number, imageId: number) => api.delete(`/products/${id}/images/${imageId}`),
};

export const leadsApi = {
  save: (id: string, data: SaveLeadRequest) => api.put(`/leads/${id}`, data),
  remove: (id: string) => api.delete(`/leads/${id}`),
};

export interface FacetDto { value: string; label: string; count: number }
export interface ProductFacetsDto { brands: FacetDto[]; resolutions: FacetDto[]; placements: FacetDto[]; minPrice: number; maxPrice: number }

export interface StockItemDto {
  id: number;
  name: string;
  slug: string;
  sku?: string;
  imageUrl?: string;
  categoryName: string;
  brandName: string;
  stock: number;
  lowStockLevel: number;
  availability: ProductAvailability;
  isActive: boolean;
}

export interface UpdateStockRequest { stock?: number; lowStockLevel?: number; availability?: ProductAvailability }

export const stockApi = {
  getAll: () => api.get<StockItemDto[]>('/admin/stock'),
  update: (id: number, data: UpdateStockRequest) => api.patch<StockItemDto>(`/admin/stock/${id}`, data),
};

export const deliveryApi = {
  getRates: () => api.get<DeliveryRates>('/delivery-rates'),
};

export const reviewsApi = {
  getByProduct: (productId: number) => api.get<ReviewDto[]>(`/products/${productId}/reviews`),
  add: (productId: number, data: CreateReviewRequest) =>
    api.post<{ review: ReviewDto; averageRating: number; reviewCount: number }>(`/products/${productId}/reviews`, data),
};

export async function convertFileToWebp(file: File, quality = 0.85): Promise<File> {
  if (file.type === 'image/webp') return file;
  if (typeof window === 'undefined') return file;

  return new Promise((resolve) => {
    try {
      const img = document.createElement('img');
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return resolve(file);
        }
        ctx.drawImage(img, 0, 0);
        canvas.toBlob(
          (blob) => {
            if (!blob) return resolve(file);
            const baseName = file.name.replace(/\.[^/.]+$/, '');
            const webpFile = new File([blob], `${baseName}.webp`, {
              type: 'image/webp',
              lastModified: Date.now(),
            });
            resolve(webpFile);
          },
          'image/webp',
          quality
        );
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(file);
      };
      img.src = url;
    } catch {
      resolve(file);
    }
  });
}

// Uploads image bytes to this Next.js app's own /public folder (see src/app/api/uploads/product-images/route.ts)
export const productImagesApi = {
  upload: async (file: File): Promise<{ url: string }> => {
    const webpFile = await convertFileToWebp(file);
    const fd = new FormData();
    fd.append('file', webpFile);
    const token = typeof window !== 'undefined' ? localStorage.getItem('et_token') : null;
    const res = await fetch('/api/uploads/product-images', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      body: fd,
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.message || 'Image upload failed');
    }
    return res.json();
  },
  remove: async (url: string): Promise<void> => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('et_token') : null;
    const res = await fetch('/api/uploads/product-images', {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ url }),
    });
    if (!res.ok) throw new Error('Image removal failed');
  },
};

export const categoriesApi = {
  getAll: () => api.get<CategoryDto[]>('/categories'),
  getAllAdmin: () => api.get<CategoryDto[]>('/categories', { params: { includeInactive: true } }),
  getBySlug: (slug: string) => api.get<CategoryDto>(`/categories/${slug}`),
  create: (data: unknown) => api.post('/categories', data),
  update: (id: number, data: unknown) => api.put(`/categories/${id}`, data),
  delete: (id: number) => api.delete(`/categories/${id}`),
};

export const brandsApi = {
  getAll: () => api.get<BrandDto[]>('/brands'),
  getAllAdmin: () => api.get<BrandDto[]>('/brands', { params: { includeInactive: true } }),
  getBySlug: (slug: string) => api.get<BrandDto>(`/brands/${slug}`),
  create: (data: unknown) => api.post('/brands', data),
  update: (id: number, data: unknown) => api.put(`/brands/${id}`, data),
  delete: (id: number) => api.delete(`/brands/${id}`),
};

export const authApi = {
  register: (data: { email: string; password: string; firstName: string; lastName: string; phone?: string; district?: string; address?: string }) =>
    api.post<AuthResponse>('/auth/register', data),
  login: (data: { email: string; password: string }) =>
    api.post<AuthResponse>('/auth/login', data),
  me: () => api.get<UserDto>('/auth/me'),
  updateMe: (data: ProfileUpdate) => api.put<UserDto>('/auth/me', data),
};

export const cartApi = {
  get: () => api.get<CartDto>('/cart'),
  addItem: (productId: number, quantity: number) => api.post('/cart/items', { productId, quantity }),
  updateItem: (id: number, quantity: number) => api.put(`/cart/items/${id}`, { quantity }),
  removeItem: (id: number) => api.delete(`/cart/items/${id}`),
  clear: () => api.delete('/cart'),
};

/** Public order tracking: only the status and what was ordered. */
export interface TrackedLine { name: string; imageUrl?: string | null; quantity: number }
export interface TrackedOrder {
  orderNumber: string;
  status: 'Placed' | 'Verified' | 'InProgress' | 'Done' | 'Cancelled';
  awaitingPayment: boolean;
  createdAt: string;
  items: TrackedLine[];
  packages: (TrackedLine & { items: TrackedLine[] })[];
  services: TrackedLine[];
}

export const ordersApi = {
  /** Anyone can track an order with its number and the phone number given at checkout. */
  track: (orderNumber: string, phone: string) => api.post<TrackedOrder>('/orders/track', { orderNumber, phone }),
  place: (data: PlaceOrderRequest) => api.post<PlacedOrder>('/orders', data),
  /** Today's prices and availability for a cart. */
  quote: (lines: CartLines) => api.post<CartQuote>('/orders/quote', lines),
  getRetry: (orderNumber: string, token?: string) =>
    api.get<RetryInfo>(`/orders/${encodeURIComponent(orderNumber)}/retry`, { params: { token } }),
  retry: (orderNumber: string, data: RetryPaymentRequest) =>
    api.post<PlacedOrder>(`/orders/${encodeURIComponent(orderNumber)}/retry`, data),
  /** The order just placed, for its invoice; works for guests using the token PlaceOrder returned. */
  getInvoiceOrder: (orderNumber: string, token: string) => api.get<OrderDto>('/orders/invoice', { params: { orderNumber, token } }),
  getMyOrders: () => api.get<OrderDto[]>('/orders'),
  getOrder: (id: number) => api.get<OrderDto>(`/orders/${id}`),
  getAllOrders: (params?: Record<string, unknown>) => api.get<PagedResult<OrderDto>>('/orders/all', { params }),
  updateStatus: (id: number, status: string) => api.put(`/orders/${id}/status`, { status }),
  updateAdmin: (id: number, status: string, notes?: string, adminNotes?: string, emiCompletedMonths?: number, emiTenureMonths?: number) =>
    api.put(`/orders/${id}/admin`, { status, notes, adminNotes, emiCompletedMonths, emiTenureMonths }),
};

export const invoiceSettingsApi = {
  get: () => api.get<{ config: Record<string, unknown>; updatedAt?: string | null }>('/invoice-settings'),
  update: (config: Record<string, unknown>) => api.put<{ config: Record<string, unknown>; updatedAt?: string | null }>('/invoice-settings', { config }),
};

export const recentlyViewedApi = {
  track: (productId: number) => api.post(`/recently-viewed/${productId}`),
  get: () => api.get<ProductListDto[]>('/recently-viewed'),
};

export const packageBuilderApi = {
  getSlots: () => api.get<PackageSlotWithProducts[]>('/package-builder/slots'),
  save: (data: { name: string; components: { slotKey: string; productId: number; quantity: number }[] }) =>
    api.post('/package-builder/save', data),
  get: (id: number) => api.get<PackageBuildDto>(`/package-builder/${id}`),
  getMyBuilds: () => api.get<PackageBuildDto[]>('/package-builder/my-builds'),
  addToCart: (id: number) => api.post(`/package-builder/${id}/add-to-cart`),
};

export const adminApi = {
  getUsers: (params?: Record<string, unknown>) => api.get<PagedResult<UserDto>>('/admin/users', { params }),
  createUser: (data: { email: string; password: string; firstName: string; lastName: string; role: string }) =>
    api.post<UserDto>('/admin/users', data),
  updateUser: (id: string, data: { firstName: string; lastName: string; role: string; phone?: string; district?: string; address?: string }) =>
    api.put(`/admin/users/${id}`, data),
  deleteUser: (id: string) => api.delete(`/admin/users/${id}`),
};

export const servicesApi = {
  getAll: () => api.get<ServiceItemDto[]>('/services'),
};

export const adminServicesApi = {
  getAll: () => api.get<ServiceItemDto[]>('/admin/services'),
  create: (data: Omit<ServiceItemDto, 'id'>) => api.post<ServiceItemDto>('/admin/services', data),
  update: (id: number, data: Omit<ServiceItemDto, 'id'>) => api.put(`/admin/services/${id}`, data),
  delete: (id: number) => api.delete(`/admin/services/${id}`),
};

export const productGroupsApi = {
  getHome: () => api.get<HomeGroupsResponse>('/product-groups/home'),
};

export const adminProductGroupsApi = {
  getAll: () => api.get<ProductGroupDto[]>('/admin/product-groups'),
  create: (data: { key: string; name: string; isActive: boolean; productIds: number[] }) => api.post<ProductGroupDto>('/admin/product-groups', data),
  update: (id: number, data: { name: string; isActive: boolean; productIds: number[] }) => api.put(`/admin/product-groups/${id}`, data),
  delete: (id: number) => api.delete(`/admin/product-groups/${id}`),
};

export interface SavePackageItem {
  slotKey: string;
  productId: number;
  quantity: number;
}

export interface SavePackagePayload {
  name: string;
  description?: string;
  imageUrl?: string;
  isActive: boolean;
  isFeatured: boolean;
  regularPrice: number;
  packagePrice: number;
  items: SavePackageItem[];
}

export const packagesApi = {
  getAll: () => api.get<PackageDto[]>('/packages'),
  get: (id: number) => api.get<PackageDto>(`/packages/${id}`),
};

export const adminPackagesApi = {
  getAll: () => api.get<PackageDto[]>('/admin/packages'),
  create: (data: SavePackagePayload) => api.post<PackageDto>('/admin/packages', data),
  update: (id: number, data: SavePackagePayload) => api.put(`/admin/packages/${id}`, data),
  delete: (id: number) => api.delete(`/admin/packages/${id}`),
};

export interface PolicySubItemDto {
  id?: string;
  title: string;
  text: string;
  subtitle?: string;
  tag?: string;
}

export interface PolicySectionDto {
  id?: string;
  title: string;
  subtitle?: string;
  body: string;
  highlightTitle?: string;
  highlightText?: string;
  subItems?: PolicySubItemDto[];
  listItems?: string[];
  order: number;
}

export interface PolicyPageDto {
  id?: string;
  slug: string;
  title: string;
  subtitle: string;
  badge: string;
  lastUpdated: string;
  sections: PolicySectionDto[];
  updatedAt?: string;
}

export const policyPagesApi = {
  getBySlug: (slug: string) => api.get<PolicyPageDto>(`/policy-pages/${slug}`),
  update: (slug: string, data: PolicyPageDto) => api.put<PolicyPageDto>(`/policy-pages/${slug}`, data),
  addSection: (slug: string, data: { title: string; body: string; highlightTitle?: string; highlightText?: string }) =>
    api.post<PolicyPageDto>(`/policy-pages/${slug}/sections`, data),
  deleteSection: (slug: string, sectionId: string) =>
    api.delete<PolicyPageDto>(`/policy-pages/${slug}/sections/${sectionId}`),
  updateField: (slug: string, path: string, value: string) =>
    api.patch<PolicyPageDto>(`/policy-pages/${slug}/field`, { path, value }),
};

export interface HeroSlideDto {
  id?: string;
  imageUrl: string;
  title: string;
  subtitle: string;
  cta: string;
  ctaLink: string;
  order: number;
}

export interface HeroCarouselDto {
  id?: string;
  slides: HeroSlideDto[];
  autoplayMs: number;
  flashSaleEnabled: boolean;
  updatedAt?: string;
}

/** The carousel refuses to save below this many slides (enforced on the server too). */
export const HERO_MIN_SLIDES = 2;

export const heroCarouselApi = {
  get: () => api.get<HeroCarouselDto>('/hero-carousel'),
  update: (data: HeroCarouselDto) => api.put<HeroCarouselDto>('/hero-carousel', data),
  updateFlashSale: (enabled: boolean) => api.patch<HeroCarouselDto>('/hero-carousel/flash-sale', { enabled }),
};

export interface HappyCustomerDto {
  id: string;
  name: string;
  imageUrl: string;
  displayOrder: number;
  isActive: boolean;
}

export const happyCustomersApi = {
  get: () => api.get<HappyCustomerDto[]>('/happy-customers'),
  getForAdmin: () => api.get<HappyCustomerDto[]>('/happy-customers/admin'),
  create: (data: Omit<HappyCustomerDto, 'id'>) => api.post<HappyCustomerDto>('/happy-customers', data),
  update: (id: string, data: Omit<HappyCustomerDto, 'id'>) => api.put<HappyCustomerDto>(`/happy-customers/${id}`, data),
  delete: (id: string) => api.delete(`/happy-customers/${id}`),
};

export interface FeedbackDto {
  id: number;
  name: string;
  email: string;
  phone?: string;
  category: string;
  subject: string;
  message: string;
  rating?: number;
  status: string;
  adminNotes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateFeedbackRequest {
  name: string;
  email: string;
  phone?: string;
  category: string;
  subject: string;
  message: string;
  rating?: number;
}

export interface UpdateFeedbackStatusRequest {
  status: string;
  adminNotes?: string;
}

export const feedbacksApi = {
  create: (data: CreateFeedbackRequest) => api.post<FeedbackDto>('/feedbacks', data),
  getAll: (params?: { status?: string; category?: string; search?: string; page?: number; pageSize?: number }) =>
    api.get<PagedResult<FeedbackDto>>('/feedbacks', { params }),
  getById: (id: number) => api.get<FeedbackDto>(`/feedbacks/${id}`),
  updateStatus: (id: number, data: UpdateFeedbackStatusRequest) =>
    api.patch<FeedbackDto>(`/feedbacks/${id}/status`, data),
  delete: (id: number) => api.delete(`/feedbacks/${id}`),
};
