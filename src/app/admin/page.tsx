'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Boxes, ChevronDown, ChevronRight, FolderTree, Package, PackageSearch, RefreshCcw, Search, ShoppingBag, Users, Wrench, MessageSquare, Star, Eye, X, Megaphone, MoreVertical } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  adminApi,
  adminPackagesApi,
  adminProductGroupsApi,
  adminServicesApi,
  brandsApi,
  categoriesApi,
  ordersApi,
  productsApi,
  productImagesApi,
  feedbacksApi,
  CategoryDto,
  BrandDto,
  ProductDto,
  ProductGroupDto,
  ProductListDto,
  ServiceItemDto,
  OrderDto,
  UserDto,
  FeedbackDto,
  ProductAvailability,
  AVAILABILITY_LABELS,
  productAvailability,
} from '@/lib/api';
import ProductImageManager, { StagedImage } from '@/components/admin/ProductImageManager';
import ProductSpecificationManager, { SpecificationItem } from '@/components/admin/ProductSpecificationManager';
import RichTextEditor from '@/components/admin/RichTextEditor';
import AdminPagination from '@/components/admin/AdminPagination';
import ConfirmDialog from '@/components/admin/ConfirmDialog';
import PackageManager from '@/components/admin/PackageManager';
import BannersAdminManager from '@/components/admin/BannersAdminManager';
import HappyCustomersAdminManager from '@/components/admin/HappyCustomersAdminManager';
import FlashSaleAdminManager from '@/components/admin/FlashSaleAdminManager';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  Select,
  Table,
  TableWrap,
  Tabs,
  TabsList,
  TabsTrigger,
  TD,
  Textarea,
  TH,
} from '@/components/ui/shadcn';
import { Skeleton } from '@/components/ui/Skeleton';
import { usePageWithReset } from '@/hooks/usePageWithReset';
import { useAuthStore } from '@/store/useAuthStore';
import styles from './admin.module.css';

const ADMIN_PAGE_SIZE = 10;

type DeleteTarget = { type: 'product' | 'category' | 'brand' | 'service' | 'group' | 'user' | 'feedback'; id: number | string; label: string };

type TabKey = 'products' | 'categories' | 'brands' | 'services' | 'orders' | 'groups' | 'packages' | 'users' | 'feedbacks' | 'banners' | 'customers' | 'flashSale';

const ORDER_STATUSES = ['Placed', 'Verified', 'InProgress', 'Done', 'Cancelled'] as const;
const FEEDBACK_STATUSES = ['New', 'InProgress', 'Resolved', 'Archived'] as const;
const FEEDBACK_CATEGORIES = ['All', 'General Inquiry', 'Technical Support', 'Product Feedback', 'Order & Delivery Issue', 'Account & Billing', 'Partnership / Business', 'Bug Report', 'Feature Request', 'Other'] as const;

function paginateClient<T>(items: T[], page: number, pageSize: number) {
  const totalCount = items.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const clampedPage = Math.min(page, totalPages);
  const start = (clampedPage - 1) * pageSize;
  return { pageItems: items.slice(start, start + pageSize), totalCount, totalPages, page: clampedPage };
}

export default function AdminPage() {
  const router = useRouter();
  const { isAuthenticated, isAdmin, isHydrated } = useAuthStore();
  const [tab, setTab] = useState<TabKey>('products');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const withBusy = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } finally {
      setBusy(null);
    }
  };

  const [products, setProducts] = useState<ProductListDto[]>([]);
  const [productDetails, setProductDetails] = useState<ProductDto | null>(null);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [brands, setBrands] = useState<BrandDto[]>([]);
  const [services, setServices] = useState<ServiceItemDto[]>([]);
  const [groups, setGroups] = useState<ProductGroupDto[]>([]);
  const [packagesCount, setPackagesCount] = useState(0);
  const [users, setUsers] = useState<UserDto[]>([]);

  const [productForm, setProductForm] = useState({
    id: 0,
    name: '',
    description: '',
    shortDescription: '',
    price: 0,
    discountPrice: 0,
    sku: '',
    stock: 0,
    availability: 'InStock' as ProductAvailability,
    categoryId: 0,
    brandId: 0,
    isFeatured: false,
    isActive: true,
    notes: '',
  });

  const [productSpecifications, setProductSpecifications] = useState<SpecificationItem[]>([]);
  const [stagedImages, setStagedImages] = useState<StagedImage[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [busyImageId, setBusyImageId] = useState<number | null>(null);

  const [categoryForm, setCategoryForm] = useState({ id: 0, name: '', parentCategoryId: 0, isActive: true });
  const [brandForm, setBrandForm] = useState({ id: 0, name: '', description: '', logoUrl: '', isActive: true });
  const [serviceForm, setServiceForm] = useState({
    id: 0,
    name: '',
    images: [] as string[],
    price: 0,
    shortDescription: '',
    description: '',
    isPerUnit: false,
    isActive: true,
    displayOrder: 0,
  });
  const [serviceFiles, setServiceFiles] = useState<File[]>([]);
  const [serviceOrderDrafts, setServiceOrderDrafts] = useState<Record<number, string>>({});
  const [serviceLoadError, setServiceLoadError] = useState(false);
  const serviceRevisionRef = useRef(0);
  const [groupForm, setGroupForm] = useState({ id: 0, key: 'best-sellers', name: '', isActive: true, productIds: [] as number[] });
  const canAccessAdmin = isAuthenticated && isAdmin();

  const formTopRef = useRef<HTMLDivElement>(null);
  const scrollToForm = () => formTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const [confirmDelete, setConfirmDelete] = useState<DeleteTarget | null>(null);
  const [productActionMenuId, setProductActionMenuId] = useState<number | null>(null);
  const [productActionMenuPosition, setProductActionMenuPosition] = useState({ top: 0, left: 0 });
  const [serviceActionMenuId, setServiceActionMenuId] = useState<number | null>(null);
  const [serviceActionMenuPosition, setServiceActionMenuPosition] = useState({ top: 0, left: 0 });
  const productActionTriggerRef = useRef<HTMLElement | null>(null);
  const productActionMenuRef = useRef<HTMLDivElement | null>(null);
  const serviceActionTriggerRef = useRef<HTMLElement | null>(null);
  const serviceActionMenuRef = useRef<HTMLDivElement | null>(null);

  const getActionMenuPosition = (trigger: HTMLElement) => {
    const rect = trigger.getBoundingClientRect();
    return {
      top: rect.bottom + 6,
      left: Math.max(8, Math.min(rect.left + rect.width / 2 - 75, window.innerWidth - 158)),
    };
  };

  const openProductActionMenu = (productId: number, trigger: HTMLElement) => {
    productActionTriggerRef.current = trigger;
    setProductActionMenuPosition(getActionMenuPosition(trigger));
    setProductActionMenuId(productId);
  };

  const openServiceActionMenu = (serviceId: number, trigger: HTMLElement) => {
    serviceActionTriggerRef.current = trigger;
    setServiceActionMenuPosition(getActionMenuPosition(trigger));
    setServiceActionMenuId(serviceId);
  };

  useEffect(() => {
    if (productActionMenuId === null) return;

    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (productActionMenuRef.current?.contains(target) || productActionTriggerRef.current?.contains(target)) return;
      setProductActionMenuId(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setProductActionMenuId(null);
    };
    const repositionMenu = () => {
      const trigger = productActionTriggerRef.current;
      if (!trigger) return;
      setProductActionMenuPosition(getActionMenuPosition(trigger));
    };

    document.addEventListener('pointerdown', closeOnOutsidePointer);
    document.addEventListener('keydown', closeOnEscape);
    window.addEventListener('resize', repositionMenu);
    window.addEventListener('scroll', repositionMenu, true);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
      document.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('resize', repositionMenu);
      window.removeEventListener('scroll', repositionMenu, true);
    };
  }, [productActionMenuId]);

  useEffect(() => {
    if (serviceActionMenuId === null) return;

    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (serviceActionMenuRef.current?.contains(target) || serviceActionTriggerRef.current?.contains(target)) return;
      setServiceActionMenuId(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setServiceActionMenuId(null);
    };
    const repositionMenu = () => {
      const trigger = serviceActionTriggerRef.current;
      if (trigger) setServiceActionMenuPosition(getActionMenuPosition(trigger));
    };

    document.addEventListener('pointerdown', closeOnOutsidePointer);
    document.addEventListener('keydown', closeOnEscape);
    window.addEventListener('resize', repositionMenu);
    window.addEventListener('scroll', repositionMenu, true);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer);
      document.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('resize', repositionMenu);
      window.removeEventListener('scroll', repositionMenu, true);
    };
  }, [serviceActionMenuId]);

  // Products table: server-side search + pagination (separate from the unfiltered
  // `products` list above, which the Groups tab's product picker needs in full).
  const [productSearch, setProductSearch] = useState('');
  const [debouncedProductSearch, setDebouncedProductSearch] = useState('');
  const [productTablePage, setProductTablePage] = usePageWithReset(debouncedProductSearch);
  const [productTable, setProductTable] = useState<{ items: ProductListDto[]; totalCount: number; totalPages: number }>({ items: [], totalCount: 0, totalPages: 1 });
  const [productRefreshTick, setProductRefreshTick] = useState(0);
  const [resolvedProductKey, setResolvedProductKey] = useState<string | null>(null);
  const productRequestKey = useMemo(() => `${debouncedProductSearch}|${productTablePage}|${productRefreshTick}`, [debouncedProductSearch, productTablePage, productRefreshTick]);
  const productTableLoading = productRequestKey !== resolvedProductKey;

  // Orders table: server-side search + pagination.
  const [orderSearch, setOrderSearch] = useState('');
  const [debouncedOrderSearch, setDebouncedOrderSearch] = useState('');
  const [orderTablePage, setOrderTablePage] = usePageWithReset(debouncedOrderSearch);
  const [orderTable, setOrderTable] = useState<{ items: OrderDto[]; totalCount: number; totalPages: number }>({ items: [], totalCount: 0, totalPages: 1 });
  const [orderRefreshTick, setOrderRefreshTick] = useState(0);
  const [resolvedOrderKey, setResolvedOrderKey] = useState<string | null>(null);
  const orderRequestKey = useMemo(() => `${debouncedOrderSearch}|${orderTablePage}|${orderRefreshTick}`, [debouncedOrderSearch, orderTablePage, orderRefreshTick]);
  const orderTableLoading = orderRequestKey !== resolvedOrderKey;

  // Categories/Brands/Services/Groups: small, curated lists — client-side search + pagination
  // over the already-fully-loaded arrays instead of round-tripping to the server.
  const [categorySearch, setCategorySearch] = useState('');
  const [categoryTablePage, setCategoryTablePage] = usePageWithReset(categorySearch);
  const [brandSearch, setBrandSearch] = useState('');
  const [brandTablePage, setBrandTablePage] = usePageWithReset(brandSearch);
  const [serviceSearch, setServiceSearch] = useState('');
  const [serviceTablePage, setServiceTablePage] = usePageWithReset(serviceSearch);
  const [groupSearch, setGroupSearch] = useState('');
  const [groupTablePage, setGroupTablePage] = usePageWithReset(groupSearch);

  // Users table: server-side search + pagination
  const [userSearch, setUserSearch] = useState('');
  const [debouncedUserSearch, setDebouncedUserSearch] = useState('');
  const [userTablePage, setUserTablePage] = usePageWithReset(debouncedUserSearch);
  const [userTable, setUserTable] = useState<{ items: UserDto[]; totalCount: number; totalPages: number }>({ items: [], totalCount: 0, totalPages: 1 });
  const [userRefreshTick, setUserRefreshTick] = useState(0);
  const [resolvedUserKey, setResolvedUserKey] = useState<string | null>(null);
  const userRequestKey = useMemo(() => `${debouncedUserSearch}|${userTablePage}|${userRefreshTick}`, [debouncedUserSearch, userTablePage, userRefreshTick]);
  const userTableLoading = userRequestKey !== resolvedUserKey;

  const [userForm, setUserForm] = useState({
    id: '',
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    role: 'User',
  });

  // Feedbacks table: server-side search + filters + pagination
  const [feedbackSearch, setFeedbackSearch] = useState('');
  const [debouncedFeedbackSearch, setDebouncedFeedbackSearch] = useState('');
  const [feedbackStatusFilter, setFeedbackStatusFilter] = useState('All');
  const [feedbackCategoryFilter, setFeedbackCategoryFilter] = useState('All');
  const [feedbackTablePage, setFeedbackTablePage] = usePageWithReset(debouncedFeedbackSearch);
  const [feedbackTable, setFeedbackTable] = useState<{ items: FeedbackDto[]; totalCount: number; totalPages: number }>({ items: [], totalCount: 0, totalPages: 1 });
  const [feedbackRefreshTick, setFeedbackRefreshTick] = useState(0);
  const [resolvedFeedbackKey, setResolvedFeedbackKey] = useState<string | null>(null);
  const feedbackRequestKey = useMemo(
    () => `${debouncedFeedbackSearch}|${feedbackStatusFilter}|${feedbackCategoryFilter}|${feedbackTablePage}|${feedbackRefreshTick}`,
    [debouncedFeedbackSearch, feedbackStatusFilter, feedbackCategoryFilter, feedbackTablePage, feedbackRefreshTick]
  );
  const feedbackTableLoading = feedbackRequestKey !== resolvedFeedbackKey;

  const [selectedFeedback, setSelectedFeedback] = useState<FeedbackDto | null>(null);
  const [feedbackStatusDraft, setFeedbackStatusDraft] = useState({ status: 'New', adminNotes: '' });
  const [savingFeedback, setSavingFeedback] = useState(false);

  const flatCategories = useMemo(() => {
    const out: CategoryDto[] = [];
    const walk = (arr: CategoryDto[]) => {
      arr.forEach(c => {
        out.push(c);
        if (c.subCategories?.length) walk(c.subCategories);
      });
    };
    walk(categories);
    return out;
  }, [categories]);
  const selectedProductCategory = flatCategories.find(category => category.id === productForm.categoryId);
  const selectedProductTypeId = selectedProductCategory?.parentCategoryId ?? selectedProductCategory?.id ?? 0;
  const selectedProductType = categories.find(category => category.id === selectedProductTypeId);
  const productSubcategories = selectedProductType?.subCategories?.filter(category => category.isActive) ?? [];
  const selectedProductSubcategoryId = productSubcategories.some(category => category.id === productForm.categoryId)
    ? productForm.categoryId
    : 0;

  const loadCore = async () => {
    const serviceRevision = serviceRevisionRef.current;
    setLoading(true);
    try {
      const [pRes, cRes, bRes, sRes, gRes, pkgRes] = await Promise.allSettled([
        productsApi.getAll({ page: 1, pageSize: 100 }),
        categoriesApi.getAllAdmin(),
        brandsApi.getAllAdmin(),
        adminServicesApi.getAll(),
        adminProductGroupsApi.getAll(),
        adminPackagesApi.getAll(),
      ]);

      const loadedCategories = cRes.status === 'fulfilled' ? (cRes.value.data ?? []) : [];
      const loadedBrands = bRes.status === 'fulfilled' ? (bRes.value.data ?? []) : [];
      const findFirstLeaf = (items: CategoryDto[]): CategoryDto | undefined => {
        for (const category of items) {
          if (!category.isActive) continue;
          const activeChildren = category.subCategories?.filter(child => child.isActive) ?? [];
          if (activeChildren.length) {
            const child = findFirstLeaf(activeChildren);
            if (child) return child;
          } else {
            return category;
          }
        }
        return undefined;
      };

      setProducts(pRes.status === 'fulfilled' ? (pRes.value.data.items ?? []) : []);
      setCategories(loadedCategories);
      setBrands(loadedBrands);
      setProductForm(current => ({
        ...current,
        categoryId: current.categoryId || findFirstLeaf(loadedCategories)?.id || 0,
        brandId: current.brandId || loadedBrands[0]?.id || 0,
      }));
      if (sRes.status === 'fulfilled' && serviceRevision === serviceRevisionRef.current) {
        setServices(sRes.value.data ?? []);
        setServiceLoadError(false);
      } else if (sRes.status === 'rejected' && serviceRevision === serviceRevisionRef.current) {
        setServiceLoadError(true);
        toast.error('Services failed to refresh. The existing services list was kept.');
      }
      setGroups(gRes.status === 'fulfilled' ? (gRes.value.data ?? []) : []);
      setPackagesCount(pkgRes.status === 'fulfilled' ? (pkgRes.value.data?.length ?? 0) : 0);

      const failed = [pRes, cRes, bRes, sRes, gRes, pkgRes].filter(r => r.status === 'rejected').length;
      if (failed > 0) toast.error(`Some admin data failed to load (${failed}). Showing available data.`);
    } catch {
      toast.error('Failed to load admin data.');
    } finally {
      setLoading(false);
    }

    setProductRefreshTick(t => t + 1);
    setOrderRefreshTick(t => t + 1);
    setUserRefreshTick(t => t + 1);
    setFeedbackRefreshTick(t => t + 1);
  };

  useEffect(() => {
    if (!isHydrated) return;

    if (!isAuthenticated) {
      router.replace('/auth/login');
      return;
    }

    if (!isAdmin()) {
      router.replace('/');
      return;
    }

    loadCore();
  }, [isHydrated, isAuthenticated, isAdmin, router]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedProductSearch(productSearch), 350);
    return () => clearTimeout(timer);
  }, [productSearch]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedOrderSearch(orderSearch), 350);
    return () => clearTimeout(timer);
  }, [orderSearch]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedUserSearch(userSearch), 350);
    return () => clearTimeout(timer);
  }, [userSearch]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedFeedbackSearch(feedbackSearch), 350);
    return () => clearTimeout(timer);
  }, [feedbackSearch]);

  useEffect(() => {
    let active = true;
    productsApi.getAll({ search: debouncedProductSearch || undefined, page: productTablePage, pageSize: ADMIN_PAGE_SIZE })
      .then(res => {
        if (!active) return;
        setProductTable({ items: res.data.items ?? [], totalCount: res.data.totalCount, totalPages: res.data.totalPages || 1 });
      })
      .catch(() => {
        if (active) setProductTable({ items: [], totalCount: 0, totalPages: 1 });
      })
      .finally(() => {
        if (active) setResolvedProductKey(productRequestKey);
      });
    return () => { active = false; };
    // productRequestKey already encodes search, page, and the manual refresh tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [productRequestKey]);

  useEffect(() => {
    let active = true;
    ordersApi.getAllOrders({ search: debouncedOrderSearch || undefined, page: orderTablePage, pageSize: ADMIN_PAGE_SIZE })
      .then(res => {
        if (!active) return;
        setOrderTable({ items: res.data.items ?? [], totalCount: res.data.totalCount, totalPages: res.data.totalPages || 1 });
      })
      .catch(() => {
        if (active) setOrderTable({ items: [], totalCount: 0, totalPages: 1 });
      })
      .finally(() => {
        if (active) setResolvedOrderKey(orderRequestKey);
      });
    return () => { active = false; };
    // orderRequestKey already encodes search, page, and the manual refresh tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderRequestKey]);

  useEffect(() => {
    let active = true;
    adminApi.getUsers({ search: debouncedUserSearch || undefined, page: userTablePage, pageSize: ADMIN_PAGE_SIZE })
      .then(res => {
        if (!active) return;
        setUserTable({ items: res.data.items ?? [], totalCount: res.data.totalCount, totalPages: res.data.totalPages || 1 });
      })
      .catch(() => {
        if (active) setUserTable({ items: [], totalCount: 0, totalPages: 1 });
      })
      .finally(() => {
        if (active) setResolvedUserKey(userRequestKey);
      });
    return () => { active = false; };
    // userRequestKey already encodes search, page, and the manual refresh tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userRequestKey]);

  useEffect(() => {
    let active = true;
    feedbacksApi.getAll({
      search: debouncedFeedbackSearch || undefined,
      status: feedbackStatusFilter !== 'All' ? feedbackStatusFilter : undefined,
      category: feedbackCategoryFilter !== 'All' ? feedbackCategoryFilter : undefined,
      page: feedbackTablePage,
      pageSize: ADMIN_PAGE_SIZE,
    })
      .then(res => {
        if (!active) return;
        setFeedbackTable({ items: res.data.items ?? [], totalCount: res.data.totalCount, totalPages: res.data.totalPages || 1 });
      })
      .catch(() => {
        if (active) setFeedbackTable({ items: [], totalCount: 0, totalPages: 1 });
      })
      .finally(() => {
        if (active) setResolvedFeedbackKey(feedbackRequestKey);
      });
    return () => { active = false; };
    // feedbackRequestKey already encodes search, filters, page, and the manual refresh tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [feedbackRequestKey]);

  const categoryTableResult = useMemo(
    () => paginateClient(
      categorySearch.trim()
        ? flatCategories.filter(c => c.name.toLowerCase().includes(categorySearch.trim().toLowerCase()))
        : flatCategories,
      categoryTablePage, ADMIN_PAGE_SIZE
    ),
    [flatCategories, categorySearch, categoryTablePage]
  );

  const brandTableResult = useMemo(
    () => paginateClient(
      brandSearch.trim()
        ? brands.filter(b => b.name.toLowerCase().includes(brandSearch.trim().toLowerCase()))
        : brands,
      brandTablePage, ADMIN_PAGE_SIZE
    ),
    [brands, brandSearch, brandTablePage]
  );

  const serviceTableResult = useMemo(
    () => {
      const sortedServices = [...services]
        .sort((a, b) => a.displayOrder - b.displayOrder || a.id - b.id)
        .map((service, index) => service.displayOrder > 0
          ? service
          : { ...service, displayOrder: index + 1 });
      const term = serviceSearch.trim().toLowerCase();
      const filteredServices = term
        ? sortedServices.filter(s => s.name.toLowerCase().includes(term)
          || (s.shortDescription ?? '').toLowerCase().includes(term)
          || (s.description ?? '').toLowerCase().includes(term))
        : sortedServices;
      return paginateClient(filteredServices, serviceTablePage, ADMIN_PAGE_SIZE);
    },
    [services, serviceSearch, serviceTablePage]
  );

  const groupTableResult = useMemo(
    () => paginateClient(
      groupSearch.trim()
        ? groups.filter(g => g.name.toLowerCase().includes(groupSearch.trim().toLowerCase()) || g.key.toLowerCase().includes(groupSearch.trim().toLowerCase()))
        : groups,
      groupTablePage, ADMIN_PAGE_SIZE
    ),
    [groups, groupSearch, groupTablePage]
  );

  if (!canAccessAdmin) return null;

  const clearStagedImages = () => {
    stagedImages.forEach(s => URL.revokeObjectURL(s.previewUrl));
    setStagedImages([]);
  };

  const resetProductForm = () => {
    setProductDetails(null);
    clearStagedImages();
    setProductForm({
      id: 0,
      name: '',
      description: '',
      shortDescription: '',
      price: 0,
      discountPrice: 0,
      sku: '',
      stock: 0,
      availability: 'InStock',
      categoryId: (
        flatCategories.find(category => category.isActive && !category.subCategories?.length) ??
        flatCategories.find(category => category.isActive)
      )?.id ?? 0,
      brandId: brands[0]?.id ?? 0,
      isFeatured: false,
      isActive: true,
      notes: '',
    });
    setProductSpecifications([]);
  };

  const refreshProductDetails = async (slug: string) => {
    try {
      const res = await productsApi.getBySlug(slug);
      setProductDetails(res.data);
    } catch {
      toast.error('Failed to refresh product images.');
    }
  };

  const uploadImagesToProduct = async (id: number, files: File[]) => {
    setUploadingImage(true);
    try {
      for (const file of files) {
        try {
          const { url } = await productImagesApi.upload(file);
          await productsApi.addImage(id, url);
        } catch {
          toast.error(`Failed to upload ${file.name}.`);
        }
      }
    } finally {
      setUploadingImage(false);
    }
  };

  const handleFilesSelected = async (files: File[]) => {
    if (productForm.id > 0) {
      await uploadImagesToProduct(productForm.id, files);
      if (productDetails) await refreshProductDetails(productDetails.slug);
      await loadCore();
    } else {
      setStagedImages(prev => [...prev, ...files.map(file => ({ file, previewUrl: URL.createObjectURL(file) }))]);
    }
  };

  const handleRemoveStaged = (index: number) => {
    setStagedImages(prev => {
      const removed = prev[index];
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSetPrimaryImage = async (imageId: number) => {
    if (!productDetails) return;
    setBusyImageId(imageId);
    try {
      await productsApi.setPrimaryImage(productDetails.id, imageId);
      await refreshProductDetails(productDetails.slug);
      await loadCore();
    } catch {
      toast.error('Failed to set primary image.');
    } finally {
      setBusyImageId(null);
    }
  };

  const handleDeleteImage = async (imageId: number) => {
    if (!productDetails) return;
    setBusyImageId(imageId);
    try {
      const image = productDetails.images.find(i => i.id === imageId);
      await productsApi.deleteImage(productDetails.id, imageId);
      if (image) await productImagesApi.remove(image.imageUrl);
      await refreshProductDetails(productDetails.slug);
      await loadCore();
      toast.success('Image removed.');
    } catch {
      toast.error('Failed to remove image.');
    } finally {
      setBusyImageId(null);
    }
  };

  const editProduct = async (slug: string) => {
    clearStagedImages();
    try {
      const res = await productsApi.getBySlug(slug);
      const p = res.data;
      setProductDetails(p);
      setProductForm({
        id: p.id,
        name: p.name,
        description: p.description ?? '',
        shortDescription: p.shortDescription ?? '',
        price: p.price,
        discountPrice: p.discountPrice ?? 0,
        sku: p.sku ?? '',
        stock: p.stock,
        availability: p.availability ?? 'InStock',
        categoryId: p.categoryId,
        brandId: p.brandId,
        isFeatured: p.isFeatured,
        isActive: p.isActive,
        notes: p.notes ?? '',
      });
      setProductSpecifications(
        (p.specifications || []).map(s => ({
          id: s.id,
          key: s.key,
          value: s.value,
          displayOrder: s.displayOrder,
        }))
      );
      setTab('products');
      scrollToForm();
    } catch {
      toast.error('Failed to load product details.');
    }
  };

  const saveProduct = async (e: FormEvent) => {
    e.preventDefault();
    await withBusy('save-product', async () => {
      try {
        const validSpecs = productSpecifications
          .filter(s => s.key.trim() !== '' || s.value.trim() !== '')
          .map((s, index) => ({
            key: s.key.trim(),
            value: s.value.trim(),
            displayOrder: index,
          }));

        const payload = {
          name: productForm.name,
          description: productForm.description,
          shortDescription: productForm.shortDescription,
          price: Number(productForm.price),
          discountPrice: productForm.discountPrice > 0 ? Number(productForm.discountPrice) : null,
          sku: productForm.sku,
          stock: Number(productForm.stock),
          availability: productForm.availability,
          categoryId: Number(productForm.categoryId),
          brandId: Number(productForm.brandId),
          isFeatured: productForm.isFeatured,
          isActive: productForm.isActive,
          notes: productForm.notes || undefined,
          specifications: validSpecs,
        };

        if (productForm.id) {
          await productsApi.update(productForm.id, payload);
          toast.success('Product updated.');
        } else {
          const created = await productsApi.create(payload);
          toast.success('Product created.');
          if (stagedImages.length > 0) {
            await uploadImagesToProduct(created.data.id, stagedImages.map(s => s.file));
          }
        }

        resetProductForm();
        await loadCore();
      } catch {
        toast.error('Failed to save product.');
      }
    });
  };

  const removeProduct = async (id: number) => {
    await withBusy(`delete-product-${id}`, async () => {
      try {
        await productsApi.delete(id);
        toast.success('Product removed.');
        await loadCore();
      } catch {
        toast.error('Failed to remove product.');
      }
    });
  };

  const saveCategory = async (e: FormEvent) => {
    e.preventDefault();
    await withBusy('save-category', async () => {
      try {
        const payload = {
          name: categoryForm.name,
          isActive: categoryForm.isActive,
          parentCategoryId: categoryForm.parentCategoryId ? categoryForm.parentCategoryId : null,
        };

        if (categoryForm.id) {
          await categoriesApi.update(categoryForm.id, payload);
          toast.success('Category updated.');
        } else {
          await categoriesApi.create(payload);
          toast.success('Category created.');
        }

        setCategoryForm({ id: 0, name: '', parentCategoryId: 0, isActive: true });
        await loadCore();
      } catch {
        toast.error('Failed to save category.');
      }
    });
  };

  const removeCategory = async (id: number) => {
    await withBusy(`delete-category-${id}`, async () => {
      try {
        await categoriesApi.delete(id);
        toast.success('Category removed.');
        await loadCore();
      } catch {
        toast.error('Failed to remove category.');
      }
    });
  };

  const saveBrand = async (e: FormEvent) => {
    e.preventDefault();
    await withBusy('save-brand', async () => {
      try {
        const payload = {
          name: brandForm.name,
          description: brandForm.description || null,
          logoUrl: brandForm.logoUrl || null,
          isActive: brandForm.isActive,
        };

        if (brandForm.id) {
          await brandsApi.update(brandForm.id, payload);
          toast.success('Brand updated.');
        } else {
          await brandsApi.create(payload);
          toast.success('Brand created.');
        }

        setBrandForm({ id: 0, name: '', description: '', logoUrl: '', isActive: true });
        await loadCore();
      } catch {
        toast.error('Failed to save brand.');
      }
    });
  };

  const removeBrand = async (id: number) => {
    await withBusy(`delete-brand-${id}`, async () => {
      try {
        await brandsApi.delete(id);
        toast.success('Brand removed.');
        await loadCore();
      } catch {
        toast.error('Failed to remove brand.');
      }
    });
  };

  const saveService = async (e: FormEvent) => {
    e.preventDefault();
    await withBusy('save-service', async () => {
      const uploadedImages: string[] = [];
      try {
        const images = [...serviceForm.images];
        setUploadingImage(true);
        for (const file of serviceFiles) {
          const uploaded = await productImagesApi.upload(file);
          uploadedImages.push(uploaded.url);
          images.push(uploaded.url);
        }

        const payload = {
          name: serviceForm.name.trim(),
          images,
          price: Number(serviceForm.price),
          shortDescription: serviceForm.shortDescription,
          description: serviceForm.description,
          isPerUnit: serviceForm.isPerUnit,
          isActive: serviceForm.isActive,
          displayOrder: Number(serviceForm.displayOrder),
        };
        if (serviceForm.id) {
          await adminServicesApi.update(serviceForm.id, payload);
          serviceRevisionRef.current += 1;
          setServices(current => current.map(service => service.id === serviceForm.id
            ? { ...service, ...payload }
            : service));
          setServiceLoadError(false);
          toast.success('Service updated.');
        } else {
          const created = await adminServicesApi.create({
            name: payload.name,
            images: payload.images,
            price: payload.price,
            shortDescription: payload.shortDescription,
            description: payload.description,
            isPerUnit: payload.isPerUnit,
            isActive: payload.isActive,
            displayOrder: payload.displayOrder,
          });
          serviceRevisionRef.current += 1;
          setServices(current => [...current, created.data]);
          setServiceLoadError(false);
          setServiceSearch('');
          setServiceTablePage(1);
          toast.success('Service created.');
        }

        const removedImages = serviceForm.images.filter(image => !images.includes(image));
        setServiceForm({ id: 0, name: '', images: [], price: 0, shortDescription: '', description: '', isPerUnit: false, isActive: true, displayOrder: 0 });
        setServiceFiles([]);
        const cleanupResults = await Promise.allSettled(removedImages.map(image => productImagesApi.remove(image)));
        if (cleanupResults.some(result => result.status === 'rejected')) {
          toast.error('Service saved, but one or more removed images could not be deleted.');
        }
      } catch {
        await Promise.allSettled(uploadedImages.map(image => productImagesApi.remove(image)));
        toast.error('Failed to save service.');
      } finally {
        setUploadingImage(false);
      }
    });
  };

  const removeService = async (id: number) => {
    await withBusy(`delete-service-${id}`, async () => {
      try {
        const service = services.find(item => item.id === id);
        await adminServicesApi.delete(id);
        serviceRevisionRef.current += 1;
        setServices(current => current.filter(item => item.id !== id));
        toast.success('Service removed.');
        try {
          const remainingServices = await adminServicesApi.getAll();
          const stillUsedImages = new Set(remainingServices.data.flatMap(item => item.images ?? []));
          const unusedImages = (service?.images ?? []).filter(image => !stillUsedImages.has(image));
          const cleanupResults = await Promise.allSettled(unusedImages.map(image => productImagesApi.remove(image)));
          if (cleanupResults.some(result => result.status === 'rejected')) {
            toast.error('Service removed, but one or more unused service images could not be deleted.');
          }
        } catch {
          toast.error('Service removed, but image cleanup could not be checked.');
        }
      } catch {
        toast.error('Failed to remove service.');
      }
    });
  };

  const saveServiceOrder = async (service: ServiceItemDto, value: string) => {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed < 0) {
      setServiceOrderDrafts(prev => ({ ...prev, [service.id]: String(service.displayOrder) }));
      toast.error('Order must be a whole number greater than or equal to zero.');
      return;
    }

    setServiceOrderDrafts(prev => ({ ...prev, [service.id]: String(parsed) }));
    if (parsed === service.displayOrder) return;

    await withBusy(`save-service-order-${service.id}`, async () => {
      try {
        await adminServicesApi.update(service.id, {
          name: service.name,
          images: service.images ?? [],
          price: service.price,
          shortDescription: service.shortDescription,
          description: service.description,
          isPerUnit: service.isPerUnit,
          isActive: service.isActive,
          displayOrder: parsed,
        });
        serviceRevisionRef.current += 1;
        setServices(current => current.map(item => item.id === service.id
          ? { ...item, displayOrder: parsed }
          : item));
        toast.success('Service order updated.');
      } catch {
        setServiceOrderDrafts(prev => ({ ...prev, [service.id]: String(service.displayOrder) }));
        toast.error('Failed to update service order.');
      }
    });
  };

  const refreshServices = async () => {
    try {
      const response = await adminServicesApi.getAll();
      serviceRevisionRef.current += 1;
      setServices(response.data ?? []);
      setServiceLoadError(false);
    } catch {
      setServiceLoadError(true);
      toast.error('Failed to load services. The existing list was kept.');
    }
  };

  const duplicateService = async (service: ServiceItemDto) => {
    setServiceActionMenuId(null);
    await withBusy(`duplicate-service-${service.id}`, async () => {
      try {
        const response = await adminServicesApi.create({
          name: `${service.name} (copy)`,
          images: service.images ?? [],
          price: service.price,
          shortDescription: service.shortDescription,
          description: service.description,
          isPerUnit: service.isPerUnit,
          isActive: true,
          displayOrder: 0,
        });
        serviceRevisionRef.current += 1;
        setServices(current => [...current, response.data]);
        setServiceLoadError(false);
        setServiceSearch('');
        setServiceTablePage(1);
        toast.success('Service duplicated.');
      } catch {
        toast.error('Failed to duplicate service.');
      }
    });
  };

  const saveGroup = async (e: FormEvent) => {
    e.preventDefault();
    await withBusy('save-group', async () => {
      try {
        if (groupForm.id) {
          await adminProductGroupsApi.update(groupForm.id, {
            name: groupForm.name,
            isActive: groupForm.isActive,
            productIds: groupForm.productIds,
          });
          toast.success('Group updated.');
        } else {
          await adminProductGroupsApi.create({
            key: groupForm.key,
            name: groupForm.name,
            isActive: groupForm.isActive,
            productIds: groupForm.productIds,
          });
          toast.success('Group created.');
        }

        setGroupForm({ id: 0, key: 'best-sellers', name: '', isActive: true, productIds: [] });
        await loadCore();
      } catch {
        toast.error('Failed to save group.');
      }
    });
  };

  const removeGroup = async (id: number) => {
    await withBusy(`delete-group-${id}`, async () => {
      try {
        await adminProductGroupsApi.delete(id);
        toast.success('Group removed.');
        await loadCore();
      } catch {
        toast.error('Failed to remove group.');
      }
    });
  };

  const updateOrder = async (id: number, status: string, notes?: string, adminNotes?: string, emiCompletedMonths?: number, emiTenureMonths?: number) => {
    await withBusy(`save-order-${id}`, async () => {
      try {
        await ordersApi.updateAdmin(id, status, notes, adminNotes, emiCompletedMonths, emiTenureMonths);
        toast.success('Order updated.');
        await loadCore();
      } catch {
        toast.error('Failed to update order.');
      }
    });
  };

  const editCategory = (c: CategoryDto) => {
    setCategoryForm({ id: c.id, name: c.name, parentCategoryId: c.parentCategoryId || 0, isActive: c.isActive });
    setTab('categories');
    scrollToForm();
  };

  const editBrand = (b: BrandDto) => {
    setBrandForm({ id: b.id, name: b.name, description: b.description ?? '', logoUrl: b.logoUrl ?? '', isActive: b.isActive });
    setTab('brands');
    scrollToForm();
  };

  const editService = (s: ServiceItemDto) => {
    setServiceForm({
      id: s.id,
      name: s.name,
      images: s.images ?? [],
      price: s.price ?? 0,
      shortDescription: s.shortDescription ?? '',
      description: s.description ?? '',
      isPerUnit: s.isPerUnit ?? false,
      isActive: s.isActive,
      displayOrder: s.displayOrder ?? 0,
    });
    setServiceFiles([]);
    setTab('services');
    scrollToForm();
  };

  const editGroup = (g: ProductGroupDto) => {
    setGroupForm({ id: g.id, key: g.key, name: g.name, isActive: g.isActive, productIds: g.productIds });
    setTab('groups');
    scrollToForm();
  };

  const resetUserForm = () => {
    setUserForm({
      id: '',
      email: '',
      password: '',
      firstName: '',
      lastName: '',
      role: 'User',
    });
  };

  const saveUser = async (e: FormEvent) => {
    e.preventDefault();
    await withBusy('save-user', async () => {
      try {
        if (userForm.id) {
          await adminApi.updateUser(userForm.id, {
            firstName: userForm.firstName,
            lastName: userForm.lastName,
            role: userForm.role,
          });
          toast.success('User updated.');
        } else {
          await adminApi.createUser({
            email: userForm.email,
            password: userForm.password,
            firstName: userForm.firstName,
            lastName: userForm.lastName,
            role: userForm.role,
          });
          toast.success('User created.');
        }

        resetUserForm();
        await loadCore();
      } catch {
        toast.error('Failed to save user.');
      }
    });
  };

  const removeUser = async (id: string) => {
    await withBusy(`delete-user-${id}`, async () => {
      try {
        await adminApi.deleteUser(id);
        toast.success('User removed.');
        await loadCore();
      } catch {
        toast.error('Failed to remove user.');
      }
    });
  };

  const removeFeedback = async (id: number) => {
    await withBusy(`delete-feedback-${id}`, async () => {
      try {
        await feedbacksApi.delete(id);
        toast.success('Feedback removed.');
        setFeedbackRefreshTick(t => t + 1);
        if (selectedFeedback?.id === id) {
          setSelectedFeedback(null);
        }
      } catch {
        toast.error('Failed to remove feedback.');
      }
    });
  };

  const handleSaveFeedbackStatus = async () => {
    if (!selectedFeedback) return;
    setSavingFeedback(true);
    try {
      const res = await feedbacksApi.updateStatus(selectedFeedback.id, feedbackStatusDraft);
      toast.success('Feedback status updated.');
      setSelectedFeedback(res.data);
      setFeedbackRefreshTick(t => t + 1);
    } catch {
      toast.error('Failed to update feedback.');
    } finally {
      setSavingFeedback(false);
    }
  };

  const editUser = (u: UserDto) => {
    setUserForm({ id: u.id, email: u.email, password: '', firstName: u.firstName, lastName: u.lastName, role: u.role });
    setTab('users');
    scrollToForm();
  };

  const duplicateProduct = async (product: ProductListDto) => {
    setProductActionMenuId(null);
    try {
      const detailsRes = await productsApi.getBySlug(product.slug);
      const source = detailsRes.data;
      const payload = {
        name: `${source.name} Copy`,
        description: source.description ?? '',
        shortDescription: source.shortDescription ?? '',
        price: Number(source.price),
        discountPrice: source.discountPrice && source.discountPrice > 0 ? Number(source.discountPrice) : null,
        sku: source.sku ? `${source.sku}-COPY` : `COPY-${Date.now()}`,
        stock: Number(source.stock),
        availability: source.availability ?? 'InStock',
        categoryId: Number(source.categoryId),
        brandId: Number(source.brandId),
        isFeatured: source.isFeatured,
        isActive: source.isActive,
        notes: source.notes ?? undefined,
        specifications: (source.specifications ?? []).map((spec, idx) => ({
          key: spec.key,
          value: spec.value,
          displayOrder: idx,
        })),
      };

      const created = await productsApi.create(payload);
      for (const image of source.images ?? []) {
        await productsApi.addImage(created.data.id, image.imageUrl);
      }

      toast.success('Product duplicated.');
      setProductRefreshTick(t => t + 1);
      setTab('products');
    } catch {
      toast.error('Failed to duplicate product.');
    }
  };

  const confirmDeleteLabel = (target: DeleteTarget) =>
    `Delete ${target.type === 'group' ? 'homepage group' : target.type} "${target.label}"? This action cannot be undone.`;

  const handleConfirmDelete = () => {
    const target = confirmDelete;
    setConfirmDelete(null);
    if (!target) return;
    switch (target.type) {
      case 'product': return void removeProduct(target.id as number);
      case 'category': return void removeCategory(target.id as number);
      case 'brand': return void removeBrand(target.id as number);
      case 'service': return void removeService(target.id as number);
      case 'group': return void removeGroup(target.id as number);
      case 'user': return void removeUser(target.id as string);
      case 'feedback': return void removeFeedback(target.id as number);
    }
  };

  return (
    <div className={styles.adminPage}>
      <div className="container">
        <Card className={styles.heroCard}>
          <CardContent className={styles.heroContent}>
            <div>
              <p className="section-label">Control Center</p>
              <h1 className={styles.pageTitle}>Admin Panel</h1>
              <p className={styles.muted}>Manage products, categories, services, homepage groups, orders, users, and customer feedback from one dashboard.</p>
            </div>
            <div className={styles.heroActions}>
              <Button variant="secondary" onClick={loadCore} loading={loading}>
                <RefreshCcw size={16} /> Refresh
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className={styles.metrics}>
          <Metric icon={<Boxes size={16} />} label="Products" value={productTable.totalCount} />
          <Metric icon={<FolderTree size={16} />} label="Categories" value={flatCategories.length} />
          <Metric icon={<Wrench size={16} />} label="Services" value={services.length} />
          <Metric icon={<ShoppingBag size={16} />} label="Orders" value={orderTable.totalCount} />
          <Metric icon={<PackageSearch size={16} />} label="Groups" value={groups.length} />
          <Metric icon={<Package size={16} />} label="Packages" value={packagesCount} />
          <Metric icon={<Users size={16} />} label="Users" value={userTable.totalCount} />
          <Metric icon={<MessageSquare size={16} />} label="Feedbacks" value={feedbackTable.totalCount} />
          <Metric icon={<Megaphone size={16} />} label="Banners" value={2} />
        </div>

        <Tabs>
          <TabsList>
            {[
              { key: 'orders', label: 'Orders' },
              { key: 'products', label: 'Products' },
              { key: 'categories', label: 'Categories' },
              { key: 'brands', label: 'Brands' },
              { key: 'services', label: 'Services' },
              { key: 'groups', label: 'Groups' },
              { key: 'packages', label: 'Packages' },
              { key: 'users', label: 'Users' },
              { key: 'feedbacks', label: 'Feedbacks' },
              { key: 'banners', label: 'Banners' },
              { key: 'customers', label: 'Happy Customers' },
              { key: 'flashSale', label: 'Flash Sale' },
            ].map(t => (
              <TabsTrigger key={t.key} active={tab === t.key} onClick={() => setTab(t.key as TabKey)}>
                {t.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {tab === 'products' && (
          <div className={styles.panelGrid}>
            <Card>
              <div ref={formTopRef} />
              <CardHeader>
                <CardTitle>{productForm.id ? `Edit Product #${productForm.id}` : 'Create Product'}</CardTitle>
                <CardDescription>Every product must have a valid category and brand.</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={saveProduct} className={styles.grid2}>
                  <Field label="Name"><Input value={productForm.name} onChange={e => setProductForm(p => ({ ...p, name: e.target.value }))} required /></Field>
                  <Field label="SKU"><Input value={productForm.sku} onChange={e => setProductForm(p => ({ ...p, sku: e.target.value }))} /></Field>
                  <Field label="Price"><Input type="number" min="0" step="0.01" value={productForm.price} onChange={e => setProductForm(p => ({ ...p, price: Number(e.target.value) }))} required /></Field>
                  <Field label="Discount Price"><Input type="number" min="0" step="0.01" value={productForm.discountPrice} onChange={e => setProductForm(p => ({ ...p, discountPrice: Number(e.target.value) }))} /></Field>
                  <Field label="Stock"><Input type="number" min="0" value={productForm.stock} onChange={e => {
                    const stock = Number(e.target.value);
                    // Typing 0 suggests Out of stock; the admin can still pick another status below.
                    setProductForm(p => ({ ...p, stock, availability: stock <= 0 && p.stock > 0 ? 'OutOfStock' : p.availability }));
                  }} required /></Field>
                  <Field label="Availability">
                    <Select
                      value={productForm.availability}
                      onChange={e => setProductForm(p => ({ ...p, availability: e.target.value as ProductAvailability }))}
                    >
                      {(Object.keys(AVAILABILITY_LABELS) as ProductAvailability[]).map(key => (
                        <option key={key} value={key}>{AVAILABILITY_LABELS[key]}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Type">
                    <Select
                      value={selectedProductTypeId}
                      onChange={e => {
                        const selectedType = categories.find(category => category.id === Number(e.target.value));
                        const firstSubcategory = selectedType?.subCategories?.find(category => category.isActive);
                        setProductForm(p => ({ ...p, categoryId: firstSubcategory?.id ?? selectedType?.id ?? 0 }));
                      }}
                      required
                    >
                      <option value={0}>Select type</option>
                      {categories.filter(category => !category.parentCategoryId).map(category => (
                        <option key={category.id} value={category.id}>{category.name}</option>
                      ))}
                    </Select>
                  </Field>
                  {productSubcategories.length > 0 && (
                    <Field label="Subcategory">
                      <Select
                        value={selectedProductSubcategoryId}
                        onChange={e => setProductForm(p => ({ ...p, categoryId: Number(e.target.value) }))}
                        required
                      >
                        <option value={0}>Select subcategory</option>
                        {productSubcategories.map(category => (
                          <option key={category.id} value={category.id}>{category.name}</option>
                        ))}
                      </Select>
                    </Field>
                  )}
                  <Field label="Brand">
                    <Select value={productForm.brandId} onChange={e => setProductForm(p => ({ ...p, brandId: Number(e.target.value) }))} required>
                      <option value={0}>Select brand</option>
                      {brands.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </Select>
                  </Field>
                  <Field label="Short Description">
                    <Textarea rows={3} value={productForm.shortDescription} onChange={e => setProductForm(p => ({ ...p, shortDescription: e.target.value }))} />
                  </Field>
                  <div className={styles.fullWidth}>
                    <Label>Description</Label>
                    <RichTextEditor
                      ariaLabel="Product description"
                      value={productForm.description}
                      onChange={value => setProductForm(p => ({ ...p, description: value }))}
                    />
                  </div>
                  <div className={styles.fullWidth}>
                    <Label>Product Notes & Dynamic Notice</Label>
                    <Textarea
                      rows={2}
                      placeholder="Special notice, terms, or dynamic instructions shown in the product banner section…"
                      value={productForm.notes}
                      onChange={e => setProductForm(p => ({ ...p, notes: e.target.value }))}
                    />
                  </div>
                  <div className={styles.fullWidth}>
                    <ProductSpecificationManager
                      specifications={productSpecifications}
                      onChange={setProductSpecifications}
                    />
                  </div>
                  <div className={styles.fullWidth}>
                    <Label>Images</Label>
                    <ProductImageManager
                      images={productDetails?.images ?? []}
                      stagedImages={stagedImages}
                      uploading={uploadingImage}
                      busyImageId={busyImageId}
                      onFilesSelected={handleFilesSelected}
                      onRemoveStaged={handleRemoveStaged}
                      onSetPrimary={handleSetPrimaryImage}
                      onDelete={handleDeleteImage}
                    />
                  </div>
                  <Field label="Featured">
                    <Select value={String(productForm.isFeatured)} onChange={e => setProductForm(p => ({ ...p, isFeatured: e.target.value === 'true' }))}>
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </Select>
                  </Field>
                  <Field label="Active">
                    <Select value={String(productForm.isActive)} onChange={e => setProductForm(p => ({ ...p, isActive: e.target.value === 'true' }))}>
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </Select>
                  </Field>
                  <div className={`${styles.actions} ${styles.fullWidth}`}>
                    <Button type="submit" loading={busy === 'save-product'}>Save Product</Button>
                    <Button variant="ghost" type="button" onClick={resetProductForm}>Clear</Button>
                    {productDetails && <Badge variant="secondary">Slug: {productDetails.slug}</Badge>}
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Products List</CardTitle>
                <CardDescription>Quick edit, verify stock and remove items.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className={styles.searchBar}>
                  <Search size={15} />
                  <Input placeholder="Search products by name or description…" value={productSearch} onChange={e => setProductSearch(e.target.value)} />
                </div>
                <TableWrap>
                  <Table>
                    <thead><tr><TH>Image</TH><TH>ID</TH><TH>Name</TH><TH>Category</TH><TH>Brand</TH><TH>Price</TH><TH>Stock</TH><TH>Availability</TH><TH>Actions</TH></tr></thead>
                    <tbody>
                      {productTableLoading ? (
                        <SkeletonRows cols={8} />
                      ) : productTable.items.length === 0 ? (
                        <tr><TD colSpan={9}>No products found.</TD></tr>
                      ) : productTable.items.map(p => (
                        <tr key={p.id}>
                          <TD>
                            {p.primaryImageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element -- tiny admin table thumbnail, not worth next/image config here
                              <img src={p.primaryImageUrl} alt="" className={styles.thumbnail} />
                            ) : (
                              <div className={styles.thumbnailPlaceholder} />
                            )}
                          </TD>
                          <TD>{p.id}</TD><TD>{p.name}</TD><TD>{p.categoryName}</TD><TD>{p.brandName}</TD>
                          <TD>{(p.discountPrice ?? p.price).toLocaleString()}</TD><TD>{p.stock}</TD>
                          <TD>{(() => {
                            const a = productAvailability(p);
                            return <Badge variant={a === 'InStock' ? 'success' : a === 'OutOfStock' ? 'destructive' : 'warning'}>{AVAILABILITY_LABELS[a]}</Badge>;
                          })()}</TD>
                          <TD>
                            <div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
                              <span
                                role="button"
                                tabIndex={0}
                                aria-haspopup="menu"
                                aria-expanded={productActionMenuId === p.id}
                                aria-label={`Product actions for ${p.name}`}
                                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                                onClick={event => {
                                  if (productActionMenuId === p.id) {
                                    setProductActionMenuId(null);
                                  } else {
                                    openProductActionMenu(p.id, event.currentTarget);
                                  }
                                }}
                                onKeyDown={event => {
                                  if (event.key === 'Enter' || event.key === ' ') {
                                    event.preventDefault();
                                    if (productActionMenuId === p.id) {
                                      setProductActionMenuId(null);
                                    } else {
                                      openProductActionMenu(p.id, event.currentTarget);
                                    }
                                  }
                                }}
                              >
                                <MoreVertical size={18} />
                              </span>
                            </div>
                          </TD>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
                {productActionMenuId !== null && typeof document !== 'undefined' && createPortal(
                  <div
                    ref={productActionMenuRef}
                    role="menu"
                    style={{
                      position: 'fixed',
                      top: productActionMenuPosition.top,
                      left: productActionMenuPosition.left,
                      width: 150,
                      background: '#fff',
                      border: '1px solid #d0d7de',
                      borderRadius: 10,
                      boxShadow: '0 8px 24px rgba(15, 23, 42, 0.16)',
                      zIndex: 1000,
                      overflow: 'hidden',
                    }}
                  >
                    {(() => {
                      const product = productTable.items.find(item => item.id === productActionMenuId);
                      if (!product) return null;
                      return (
                        <>
                          <button type="button" role="menuitem" onClick={() => { setProductActionMenuId(null); editProduct(product.slug); }} style={{ width: '100%', textAlign: 'left', padding: '10px 12px', border: 'none', background: '#fff', cursor: 'pointer' }}>Edit</button>
                          <button type="button" role="menuitem" onClick={() => duplicateProduct(product)} style={{ width: '100%', textAlign: 'left', padding: '10px 12px', border: 'none', background: '#fff', cursor: 'pointer' }}>Duplicate</button>
                          <button type="button" role="menuitem" onClick={() => { setProductActionMenuId(null); setConfirmDelete({ type: 'product', id: product.id, label: product.name }); }} style={{ width: '100%', textAlign: 'left', padding: '10px 12px', border: 'none', background: '#fff', color: '#b42318', cursor: 'pointer' }}>Delete</button>
                        </>
                      );
                    })()}
                  </div>,
                  document.body,
                )}
                <AdminPagination
                  page={productTablePage}
                  totalPages={productTable.totalPages}
                  totalCount={productTable.totalCount}
                  pageSize={ADMIN_PAGE_SIZE}
                  onPageChange={setProductTablePage}
                />
              </CardContent>
            </Card>
          </div>
        )}

        {tab === 'categories' && (
          <div className={styles.panelGrid}>
            <Card>
              <div ref={formTopRef} />
              <CardHeader><CardTitle>Category Form</CardTitle><CardDescription>Create or update categories and subcategory relationships.</CardDescription></CardHeader>
              <CardContent>
                <form onSubmit={saveCategory} className={styles.grid2}>
                  <Field label="Name"><Input value={categoryForm.name} onChange={e => setCategoryForm(f => ({ ...f, name: e.target.value }))} required /></Field>
                  <Field label="Parent Category (Optional)">
                    <Select
                      value={String(categoryForm.parentCategoryId || 0)}
                      onChange={e => setCategoryForm(f => ({ ...f, parentCategoryId: Number(e.target.value) }))}
                    >
                      <option value="0">None (Top-Level Category)</option>
                      {categories.filter(c => c.id !== categoryForm.id).map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Active">
                    <Select value={String(categoryForm.isActive)} onChange={e => setCategoryForm(f => ({ ...f, isActive: e.target.value === 'true' }))}>
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </Select>
                  </Field>
                  <div className={`${styles.actions} ${styles.fullWidth}`}>
                    <Button type="submit" loading={busy === 'save-category'}>Save Category</Button>
                    <Button variant="ghost" type="button" onClick={() => setCategoryForm({ id: 0, name: '', parentCategoryId: 0, isActive: true })}>Clear</Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Category List</CardTitle><CardDescription>Browse and maintain existing categories.</CardDescription></CardHeader>
              <CardContent>
                <div className={styles.searchBar}>
                  <Search size={15} />
                  <Input placeholder="Search categories by name…" value={categorySearch} onChange={e => setCategorySearch(e.target.value)} />
                </div>
                <TableWrap>
                  <Table>
                    <thead><tr><TH>ID</TH><TH>Name</TH><TH>Status</TH><TH>Actions</TH></tr></thead>
                    <tbody>
                      {loading ? (
                        <SkeletonRows cols={4} />
                      ) : categoryTableResult.pageItems.length === 0 ? (
                        <tr><TD colSpan={4}>No categories found.</TD></tr>
                      ) : categoryTableResult.pageItems.map(c => (
                        <tr key={c.id}>
                          <TD>{c.id}</TD><TD>{c.name}</TD><TD><Badge variant={c.isActive ? 'success' : 'secondary'}>{c.isActive ? 'Active' : 'Inactive'}</Badge></TD>
                          <TD>
                            <div className={styles.actions}>
                              <Button size="sm" variant="outline" onClick={() => editCategory(c)}>Edit</Button>
                              <Button size="sm" variant="destructive" loading={busy === `delete-category-${c.id}`} onClick={() => setConfirmDelete({ type: 'category', id: c.id, label: c.name })}>Delete</Button>
                            </div>
                          </TD>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
                <AdminPagination
                  page={categoryTableResult.page}
                  totalPages={categoryTableResult.totalPages}
                  totalCount={categoryTableResult.totalCount}
                  pageSize={ADMIN_PAGE_SIZE}
                  onPageChange={setCategoryTablePage}
                />
              </CardContent>
            </Card>
          </div>
        )}

        {tab === 'brands' && (
          <div className={styles.panelGrid}>
            <Card>
              <div ref={formTopRef} />
              <CardHeader><CardTitle>Brand Form</CardTitle><CardDescription>Create and update brands used by products.</CardDescription></CardHeader>
              <CardContent>
                <form onSubmit={saveBrand} className={styles.grid2}>
                  <Field label="Name"><Input value={brandForm.name} onChange={e => setBrandForm(f => ({ ...f, name: e.target.value }))} required /></Field>
                  <Field label="Logo URL"><Input value={brandForm.logoUrl} onChange={e => setBrandForm(f => ({ ...f, logoUrl: e.target.value }))} /></Field>
                  <Field label="Description"><Input value={brandForm.description} onChange={e => setBrandForm(f => ({ ...f, description: e.target.value }))} /></Field>
                  <Field label="Active">
                    <Select value={String(brandForm.isActive)} onChange={e => setBrandForm(f => ({ ...f, isActive: e.target.value === 'true' }))}>
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </Select>
                  </Field>
                  <div className={`${styles.actions} ${styles.fullWidth}`}>
                    <Button type="submit" loading={busy === 'save-brand'}>Save Brand</Button>
                    <Button variant="ghost" type="button" onClick={() => setBrandForm({ id: 0, name: '', description: '', logoUrl: '', isActive: true })}>Clear</Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Brand List</CardTitle><CardDescription>Existing brands from database.</CardDescription></CardHeader>
              <CardContent>
                <div className={styles.searchBar}>
                  <Search size={15} />
                  <Input placeholder="Search brands by name…" value={brandSearch} onChange={e => setBrandSearch(e.target.value)} />
                </div>
                <TableWrap>
                  <Table>
                    <thead><tr><TH>ID</TH><TH>Name</TH><TH>Status</TH><TH>Actions</TH></tr></thead>
                    <tbody>
                      {loading ? (
                        <SkeletonRows cols={4} />
                      ) : brandTableResult.pageItems.length === 0 ? (
                        <tr><TD colSpan={4}>No brands found.</TD></tr>
                      ) : brandTableResult.pageItems.map(b => (
                        <tr key={b.id}>
                          <TD>{b.id}</TD>
                          <TD>{b.name}</TD>
                          <TD><Badge variant={b.isActive ? 'success' : 'secondary'}>{b.isActive ? 'Active' : 'Inactive'}</Badge></TD>
                          <TD>
                            <div className={styles.actions}>
                              <Button size="sm" variant="outline" onClick={() => editBrand(b)}>Edit</Button>
                              <Button size="sm" variant="destructive" loading={busy === `delete-brand-${b.id}`} onClick={() => setConfirmDelete({ type: 'brand', id: b.id, label: b.name })}>Delete</Button>
                            </div>
                          </TD>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
                <AdminPagination
                  page={brandTableResult.page}
                  totalPages={brandTableResult.totalPages}
                  totalCount={brandTableResult.totalCount}
                  pageSize={ADMIN_PAGE_SIZE}
                  onPageChange={setBrandTablePage}
                />
              </CardContent>
            </Card>
          </div>
        )}

        {tab === 'services' && (
          <div className={styles.panelGrid}>
            <Card>
              <div ref={formTopRef} />
              <CardHeader><CardTitle>Service Form</CardTitle><CardDescription>Define service offerings shown in the platform.</CardDescription></CardHeader>
              <CardContent>
                <form onSubmit={saveService} className={styles.grid2}>
                  <Field label="Name"><Input value={serviceForm.name} onChange={e => setServiceForm(f => ({ ...f, name: e.target.value }))} required /></Field>
                  <Field label="Price (৳)"><Input type="number" min="0" step="0.01" value={serviceForm.price} onChange={e => setServiceForm(f => ({ ...f, price: Number(e.target.value) }))} required /></Field>
                  <Field label={serviceForm.id ? 'Display order' : 'Display order (0 = add at end)'}>
                    <Input
                      type="number"
                      min={serviceForm.id ? '1' : '0'}
                      step="1"
                      value={serviceForm.displayOrder}
                      onChange={e => setServiceForm(f => ({ ...f, displayOrder: Number(e.target.value) }))}
                    />
                  </Field>
                  <Field label="Per unit cost">
                    <Select value={String(serviceForm.isPerUnit)} onChange={e => setServiceForm(f => ({ ...f, isPerUnit: e.target.value === 'true' }))}>
                      <option value="false">No — fixed price</option>
                      <option value="true">Yes — price per unit</option>
                    </Select>
                  </Field>
                  <Field label="Active">
                    <Select value={String(serviceForm.isActive)} onChange={e => setServiceForm(f => ({ ...f, isActive: e.target.value === 'true' }))}>
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </Select>
                  </Field>
                  <div className={styles.fullWidth}>
                    <Label>Images <span style={{ color: 'var(--color-text-muted)', fontWeight: 400 }}>— use 16:9 images for best results</span></Label>
                    <Input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      multiple
                      onChange={e => setServiceFiles(prev => [...prev, ...Array.from(e.target.files ?? [])])}
                    />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
                      {serviceForm.images.map((image, index) => (
                        <div key={`${image}-${index}`} style={{ position: 'relative', width: 120, aspectRatio: '16 / 9' }}>
                          {/* eslint-disable-next-line @next/next/no-img-element -- admin image preview */}
                          <img src={image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 6 }} />
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            onClick={() => setServiceForm(f => ({ ...f, images: f.images.filter((_, imageIndex) => imageIndex !== index) }))}
                            style={{ position: 'absolute', top: 2, right: 2, minHeight: 24, padding: '0 6px' }}
                          >×</Button>
                        </div>
                      ))}
                      {serviceFiles.map((file, index) => (
                        <div key={`${file.name}-${index}`} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span>{file.name}</span>
                          <Button type="button" size="sm" variant="ghost" onClick={() => setServiceFiles(prev => prev.filter((_, fileIndex) => fileIndex !== index))}>Remove</Button>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className={styles.fullWidth}>
                    <Label>Short description</Label>
                    <Input value={serviceForm.shortDescription} onChange={e => setServiceForm(f => ({ ...f, shortDescription: e.target.value }))} />
                  </div>
                  <div className={styles.fullWidth}><Label>Description</Label><Textarea rows={6} value={serviceForm.description} onChange={e => setServiceForm(f => ({ ...f, description: e.target.value }))} /></div>
                  <div className={`${styles.actions} ${styles.fullWidth}`}>
                    <Button type="submit" loading={busy === 'save-service' || uploadingImage}>Save Service</Button>
                    <Button variant="ghost" type="button" onClick={() => {
                      setServiceForm({ id: 0, name: '', images: [], price: 0, shortDescription: '', description: '', isPerUnit: false, isActive: true, displayOrder: 0 });
                      setServiceFiles([]);
                    }}>Clear</Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Services List</CardTitle><CardDescription>Manage active and inactive services.</CardDescription></CardHeader>
              <CardContent>
                <div className={styles.searchBar}>
                  <Search size={15} />
                  <Input placeholder="Search services by name or description…" value={serviceSearch} onChange={e => setServiceSearch(e.target.value)} />
                </div>
                <TableWrap>
                  <Table>
                    <thead><tr><TH>ID</TH><TH>Order</TH><TH>Name</TH><TH>Price</TH><TH>Description</TH><TH>Status</TH><TH>Actions</TH></tr></thead>
                    <tbody>
                      {loading ? (
                        <SkeletonRows cols={7} />
                      ) : serviceLoadError && serviceTableResult.pageItems.length === 0 ? (
                        <tr>
                          <TD colSpan={7}>
                            Couldn’t load services. <Button size="sm" variant="outline" onClick={() => void refreshServices()}>Retry</Button>
                          </TD>
                        </tr>
                      ) : serviceTableResult.pageItems.length === 0 ? (
                        <tr><TD colSpan={7}>No services found.</TD></tr>
                      ) : serviceTableResult.pageItems.map(s => (
                        <tr key={s.id}>
                          <TD>{s.id}</TD>
                          <TD>
                            <Input
                              aria-label={`Display order for ${s.name}`}
                              type="number"
                              min="1"
                              step="1"
                              value={serviceOrderDrafts[s.id] ?? String(s.displayOrder)}
                              onChange={e => setServiceOrderDrafts(prev => ({ ...prev, [s.id]: e.target.value }))}
                              onBlur={e => void saveServiceOrder(s, e.currentTarget.value)}
                              onKeyDown={e => {
                                if (e.key === 'Enter') e.currentTarget.blur();
                              }}
                              style={{ width: 82 }}
                            />
                          </TD>
                          <TD>{s.name}</TD><TD>৳{s.price.toLocaleString()}{s.isPerUnit ? ' / unit' : ''}</TD><TD>{s.shortDescription || s.description}</TD>
                          <TD><Badge variant={s.isActive ? 'success' : 'secondary'}>{s.isActive ? 'Active' : 'Inactive'}</Badge></TD>
                          <TD>
                            <div style={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
                              <button
                                type="button"
                                aria-haspopup="menu"
                                aria-expanded={serviceActionMenuId === s.id}
                                aria-label={`Service actions for ${s.name}`}
                                style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', border: 0, background: 'transparent', cursor: 'pointer' }}
                                onClick={event => {
                                  if (serviceActionMenuId === s.id) setServiceActionMenuId(null);
                                  else openServiceActionMenu(s.id, event.currentTarget);
                                }}
                              >
                                <MoreVertical size={18} />
                              </button>
                            </div>
                          </TD>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
                <AdminPagination
                  page={serviceTableResult.page}
                  totalPages={serviceTableResult.totalPages}
                  totalCount={serviceTableResult.totalCount}
                  pageSize={ADMIN_PAGE_SIZE}
                  onPageChange={setServiceTablePage}
                />
              </CardContent>
            </Card>
            {serviceActionMenuId !== null && typeof document !== 'undefined' && createPortal(
              <div
                ref={serviceActionMenuRef}
                role="menu"
                style={{
                  position: 'fixed',
                  top: serviceActionMenuPosition.top,
                  left: serviceActionMenuPosition.left,
                  width: 150,
                  background: '#fff',
                  border: '1px solid #d0d7de',
                  borderRadius: 10,
                  boxShadow: '0 8px 24px rgba(15, 23, 42, 0.16)',
                  zIndex: 1000,
                  overflow: 'hidden',
                }}
              >
                {(() => {
                  const service = serviceTableResult.pageItems.find(item => item.id === serviceActionMenuId);
                  if (!service) return null;
                  return (
                    <>
                      <button type="button" role="menuitem" onClick={() => { setServiceActionMenuId(null); editService(service); }} style={{ width: '100%', textAlign: 'left', padding: '10px 12px', border: 'none', background: '#fff', cursor: 'pointer' }}>Edit</button>
                      <button type="button" role="menuitem" onClick={() => void duplicateService(service)} style={{ width: '100%', textAlign: 'left', padding: '10px 12px', border: 'none', background: '#fff', cursor: 'pointer' }}>Duplicate</button>
                      <button type="button" role="menuitem" onClick={() => { setServiceActionMenuId(null); setConfirmDelete({ type: 'service', id: service.id, label: service.name }); }} style={{ width: '100%', textAlign: 'left', padding: '10px 12px', border: 'none', background: '#fff', color: '#b42318', cursor: 'pointer' }}>Delete</button>
                    </>
                  );
                })()}
              </div>,
              document.body,
            )}
          </div>
        )}

        {tab === 'groups' && (
          <div className={styles.panelGrid}>
            <Card>
              <div ref={formTopRef} />
              <CardHeader><CardTitle>Homepage Group Form</CardTitle><CardDescription>Control homepage spotlight sections.</CardDescription></CardHeader>
              <CardContent>
                <form onSubmit={saveGroup} className={styles.grid2}>
                  <Field label="Group Key">
                    <Select value={groupForm.key} onChange={e => setGroupForm(f => ({ ...f, key: e.target.value }))} disabled={groupForm.id > 0}>
                      <option value="best-sellers">best-sellers</option>
                      <option value="most-popular">most-popular</option>
                      <option value="new-arrivals">new-arrivals</option>
                    </Select>
                  </Field>
                  <Field label="Group Name"><Input value={groupForm.name} onChange={e => setGroupForm(f => ({ ...f, name: e.target.value }))} required /></Field>
                  <Field label="Active">
                    <Select value={String(groupForm.isActive)} onChange={e => setGroupForm(f => ({ ...f, isActive: e.target.value === 'true' }))}>
                      <option value="true">Yes</option>
                      <option value="false">No</option>
                    </Select>
                  </Field>
                  <div className={styles.fullWidth}>
                    <Label>Pick Products</Label>
                    <div className={styles.productListBox}>
                      {products.map(p => (
                        <label key={p.id} className={styles.productPick}>
                          <input
                            type="checkbox"
                            checked={groupForm.productIds.includes(p.id)}
                            onChange={(e) => {
                              setGroupForm(f => ({
                                ...f,
                                productIds: e.target.checked
                                  ? [...f.productIds, p.id]
                                  : f.productIds.filter(id => id !== p.id),
                              }));
                            }}
                          />
                          <span>#{p.id} {p.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div className={`${styles.actions} ${styles.fullWidth}`}>
                    <Button type="submit" loading={busy === 'save-group'}>Save Group</Button>
                    <Button variant="ghost" type="button" onClick={() => setGroupForm({ id: 0, key: 'best-sellers', name: '', isActive: true, productIds: [] })}>Clear</Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Group List</CardTitle><CardDescription>Manage homepage group membership.</CardDescription></CardHeader>
              <CardContent>
                <div className={styles.searchBar}>
                  <Search size={15} />
                  <Input placeholder="Search groups by name or key…" value={groupSearch} onChange={e => setGroupSearch(e.target.value)} />
                </div>
                <TableWrap>
                  <Table>
                    <thead><tr><TH>ID</TH><TH>Key</TH><TH>Name</TH><TH>Products</TH><TH>Actions</TH></tr></thead>
                    <tbody>
                      {loading ? (
                        <SkeletonRows cols={5} />
                      ) : groupTableResult.pageItems.length === 0 ? (
                        <tr><TD colSpan={5}>No groups found.</TD></tr>
                      ) : groupTableResult.pageItems.map(g => (
                        <tr key={g.id}>
                          <TD>{g.id}</TD><TD><Badge variant="secondary">{g.key}</Badge></TD><TD>{g.name}</TD><TD>{g.productIds.join(', ')}</TD>
                          <TD>
                            <div className={styles.actions}>
                              <Button size="sm" variant="outline" onClick={() => editGroup(g)}>Edit</Button>
                              <Button size="sm" variant="destructive" loading={busy === `delete-group-${g.id}`} onClick={() => setConfirmDelete({ type: 'group', id: g.id, label: g.name })}>Delete</Button>
                            </div>
                          </TD>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
                <AdminPagination
                  page={groupTableResult.page}
                  totalPages={groupTableResult.totalPages}
                  totalCount={groupTableResult.totalCount}
                  pageSize={ADMIN_PAGE_SIZE}
                  onPageChange={setGroupTablePage}
                />
              </CardContent>
            </Card>
          </div>
        )}

        {tab === 'packages' && <PackageManager />}

        {tab === 'users' && (
          <div className={styles.panelGrid}>
            <Card>
              <div ref={formTopRef} />
              <CardHeader><CardTitle>{userForm.id ? `Edit User` : 'Create User'}</CardTitle><CardDescription>Manage user accounts and roles.</CardDescription></CardHeader>
              <CardContent>
                <form onSubmit={saveUser} className={styles.grid2}>
                  <Field label="Email"><Input type="email" value={userForm.email} onChange={e => setUserForm(f => ({ ...f, email: e.target.value }))} required disabled={userForm.id !== ''} /></Field>
                  {!userForm.id && <Field label="Password"><Input type="password" value={userForm.password} onChange={e => setUserForm(f => ({ ...f, password: e.target.value }))} required /></Field>}
                  <Field label="First Name"><Input value={userForm.firstName} onChange={e => setUserForm(f => ({ ...f, firstName: e.target.value }))} required /></Field>
                  <Field label="Last Name"><Input value={userForm.lastName} onChange={e => setUserForm(f => ({ ...f, lastName: e.target.value }))} required /></Field>
                  <Field label="Role">
                    <Select value={userForm.role} onChange={e => setUserForm(f => ({ ...f, role: e.target.value }))}>
                      <option value="User">User</option>
                      <option value="Admin">Admin</option>
                    </Select>
                  </Field>
                  <div className={`${styles.actions} ${styles.fullWidth}`}>
                    <Button type="submit" loading={busy === 'save-user'}>Save User</Button>
                    <Button variant="ghost" type="button" onClick={resetUserForm}>Clear</Button>
                  </div>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Users List</CardTitle><CardDescription>Manage user accounts and permissions.</CardDescription></CardHeader>
              <CardContent>
                <div className={styles.searchBar}>
                  <Search size={15} />
                  <Input placeholder="Search users by name or email…" value={userSearch} onChange={e => setUserSearch(e.target.value)} />
                </div>
                <TableWrap>
                  <Table>
                    <thead><tr><TH>ID</TH><TH>Email</TH><TH>Name</TH><TH>Role</TH><TH>Actions</TH></tr></thead>
                    <tbody>
                      {userTableLoading ? (
                        <SkeletonRows cols={5} />
                      ) : userTable.items.length === 0 ? (
                        <tr><TD colSpan={5}>No users found.</TD></tr>
                      ) : userTable.items.map(u => (
                        <tr key={u.id}>
                          <TD>{u.id.slice(0, 8)}…</TD>
                          <TD>{u.email}</TD>
                          <TD>{u.firstName} {u.lastName}</TD>
                          <TD><Badge variant={u.role === 'Admin' ? 'default' : 'secondary'}>{u.role}</Badge></TD>
                          <TD>
                            <div className={styles.actions}>
                              <Button size="sm" variant="outline" onClick={() => editUser(u)}>Edit</Button>
                              <Button size="sm" variant="destructive" loading={busy === `delete-user-${u.id}`} onClick={() => setConfirmDelete({ type: 'user', id: u.id, label: `${u.firstName} ${u.lastName}` })}>Delete</Button>
                            </div>
                          </TD>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
                <AdminPagination
                  page={userTablePage}
                  totalPages={userTable.totalPages}
                  totalCount={userTable.totalCount}
                  pageSize={ADMIN_PAGE_SIZE}
                  onPageChange={setUserTablePage}
                />
              </CardContent>
            </Card>
          </div>
        )}

        {tab === 'orders' && (
          <div className={styles.panelGrid}>
            <Card>
              <CardHeader><CardTitle>Orders</CardTitle><CardDescription>Update status and admin notes for incoming orders.</CardDescription></CardHeader>
              <CardContent>
                <div className={styles.searchBar}>
                  <Search size={15} />
                  <Input placeholder="Search orders by ID, customer name, email, or phone…" value={orderSearch} onChange={e => setOrderSearch(e.target.value)} />
                </div>
                <TableWrap>
                  <Table>
                    <thead><tr><TH>Order #</TH><TH>Customer</TH><TH>Shipping Address</TH><TH>Total</TH><TH>Status</TH><TH>Notes</TH><TH>Actions</TH></tr></thead>
                    <tbody>
                      {orderTableLoading ? (
                        <SkeletonRows cols={7} />
                      ) : orderTable.items.length === 0 ? (
                        <tr><TD colSpan={7}>No orders found.</TD></tr>
                      ) : orderTable.items.map(o => (
                        <OrderRow key={o.id} order={o} saving={busy === `save-order-${o.id}`} onSave={updateOrder} />
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
                <AdminPagination
                  page={orderTablePage}
                  totalPages={orderTable.totalPages}
                  totalCount={orderTable.totalCount}
                  pageSize={ADMIN_PAGE_SIZE}
                  onPageChange={setOrderTablePage}
                />
              </CardContent>
            </Card>
          </div>
        )}

        {tab === 'feedbacks' && (
          <div className={styles.panelGrid}>
            <Card>
              <CardHeader>
                <CardTitle>Feedbacks & Inquiries</CardTitle>
                <CardDescription>Review messages from users, update resolution status, and track admin notes.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className={styles.feedbackFilterRow}>
                  <div className={styles.searchBar} style={{ flex: 1 }}>
                    <Search size={15} />
                    <Input
                      placeholder="Search feedback by name, email, subject, or message content…"
                      value={feedbackSearch}
                      onChange={e => setFeedbackSearch(e.target.value)}
                    />
                  </div>
                  <div className={styles.filterSelectWrap}>
                    <Label style={{ fontSize: '0.75rem', marginBottom: 2 }}>Status</Label>
                    <Select value={feedbackStatusFilter} onChange={e => setFeedbackStatusFilter(e.target.value)}>
                      <option value="All">All Statuses</option>
                      {FEEDBACK_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </Select>
                  </div>
                  <div className={styles.filterSelectWrap}>
                    <Label style={{ fontSize: '0.75rem', marginBottom: 2 }}>Category</Label>
                    <Select value={feedbackCategoryFilter} onChange={e => setFeedbackCategoryFilter(e.target.value)}>
                      {FEEDBACK_CATEGORIES.map(c => <option key={c} value={c}>{c === 'All' ? 'All Categories' : c}</option>)}
                    </Select>
                  </div>
                </div>

                <TableWrap>
                  <Table>
                    <thead>
                      <tr>
                        <TH>ID / Date</TH>
                        <TH>Contact</TH>
                        <TH>Category</TH>
                        <TH>Rating</TH>
                        <TH>Subject & Message</TH>
                        <TH>Status</TH>
                        <TH>Actions</TH>
                      </tr>
                    </thead>
                    <tbody>
                      {feedbackTableLoading ? (
                        <SkeletonRows cols={7} />
                      ) : feedbackTable.items.length === 0 ? (
                        <tr><TD colSpan={7}>No feedback or inquiries found.</TD></tr>
                      ) : feedbackTable.items.map(f => {
                        const createdDate = f.createdAt ? new Date(f.createdAt) : null;
                        return (
                          <tr key={f.id}>
                            <TD>
                              <div className={styles.orderNumBadge}>#FB-{String(f.id).padStart(5, '0')}</div>
                              {createdDate && (
                                <div className={styles.muted} style={{ fontSize: '0.75rem', marginTop: 4 }}>
                                  {createdDate.toLocaleDateString()} {createdDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </div>
                              )}
                            </TD>
                            <TD>
                              <strong>{f.name || 'Anonymous'}</strong>
                              {f.email && <div className={styles.muted}>{f.email}</div>}
                              {f.phone && <div className={styles.muted}>{f.phone}</div>}
                            </TD>
                            <TD>
                              <Badge variant="secondary">{f.category || 'General'}</Badge>
                            </TD>
                            <TD>
                              {f.rating ? (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: '#eab308', fontWeight: 600, fontSize: '0.85rem' }}>
                                  <Star size={14} fill="#eab308" color="#eab308" /> {f.rating}/5
                                </div>
                              ) : (
                                <span className={styles.muted} style={{ fontSize: '0.78rem' }}>—</span>
                              )}
                            </TD>
                            <TD>
                              <div style={{ fontWeight: 600, color: 'var(--foreground)', marginBottom: 2 }}>{f.subject}</div>
                              <div className={styles.muted} style={{ fontSize: '0.8rem', maxWidth: '300px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {f.message}
                              </div>
                            </TD>
                            <TD>
                              <Badge
                                variant={
                                  f.status === 'Resolved' ? 'default' :
                                  f.status === 'InProgress' ? 'secondary' :
                                  f.status === 'New' ? 'default' : 'outline'
                                }
                              >
                                {f.status}
                              </Badge>
                            </TD>
                            <TD>
                              <div className={styles.actions}>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setSelectedFeedback(f);
                                    setFeedbackStatusDraft({ status: f.status, adminNotes: f.adminNotes || '' });
                                  }}
                                >
                                  <Eye size={13} style={{ marginRight: 4 }} /> View
                                </Button>
                                <Button
                                  size="sm"
                                  variant="destructive"
                                  loading={busy === `delete-feedback-${f.id}`}
                                  onClick={() => setConfirmDelete({ type: 'feedback', id: f.id, label: f.subject || `Feedback #${f.id}` })}
                                >
                                  Delete
                                </Button>
                              </div>
                            </TD>
                          </tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </TableWrap>
                <AdminPagination
                  page={feedbackTablePage}
                  totalPages={feedbackTable.totalPages}
                  totalCount={feedbackTable.totalCount}
                  pageSize={ADMIN_PAGE_SIZE}
                  onPageChange={setFeedbackTablePage}
                />
              </CardContent>
            </Card>
          </div>
        )}

        {tab === 'banners' && (
          <BannersAdminManager />
        )}
        {tab === 'customers' && (
          <HappyCustomersAdminManager />
        )}
        {tab === 'flashSale' && (
          <FlashSaleAdminManager />
        )}
      </div>

      {selectedFeedback && (
        <div className={styles.modalOverlay} onClick={() => setSelectedFeedback(null)}>
          <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <h3 className={styles.modalTitle}>Feedback #{String(selectedFeedback.id).padStart(5, '0')}</h3>
                <p className={styles.muted} style={{ fontSize: '0.8rem', margin: 0 }}>
                  Submitted on {new Date(selectedFeedback.createdAt).toLocaleString()}
                </p>
              </div>
              <button
                type="button"
                className={styles.modalClose}
                onClick={() => setSelectedFeedback(null)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.modalBody}>
              <div className={styles.detailGrid}>
                <div className={styles.detailCard}>
                  <div className={styles.detailLabel}>Sender Name</div>
                  <div className={styles.detailValue}>{selectedFeedback.name || 'Anonymous User'}</div>
                </div>
                <div className={styles.detailCard}>
                  <div className={styles.detailLabel}>Category</div>
                  <div className={styles.detailValue}>
                    <Badge variant="secondary">{selectedFeedback.category || 'General'}</Badge>
                  </div>
                </div>
                <div className={styles.detailCard}>
                  <div className={styles.detailLabel}>Email Address</div>
                  <div className={styles.detailValue}>
                    {selectedFeedback.email ? (
                      <a href={`mailto:${selectedFeedback.email}`} style={{ color: 'var(--color-primary, #0babcb)', textDecoration: 'underline' }}>
                        {selectedFeedback.email}
                      </a>
                    ) : (
                      <span className={styles.muted}>Not provided</span>
                    )}
                  </div>
                </div>
                <div className={styles.detailCard}>
                  <div className={styles.detailLabel}>Phone Number</div>
                  <div className={styles.detailValue}>
                    {selectedFeedback.phone ? (
                      <a href={`tel:${selectedFeedback.phone}`} style={{ color: 'var(--color-primary, #0babcb)', textDecoration: 'underline' }}>
                        {selectedFeedback.phone}
                      </a>
                    ) : (
                      <span className={styles.muted}>Not provided</span>
                    )}
                  </div>
                </div>
                <div className={styles.detailCard}>
                  <div className={styles.detailLabel}>Rating Score</div>
                  <div className={styles.detailValue}>
                    {selectedFeedback.rating ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#eab308', fontWeight: 600 }}>
                        <Star size={15} fill="#eab308" color="#eab308" /> {selectedFeedback.rating} / 5 Stars
                      </div>
                    ) : (
                      <span className={styles.muted}>No rating given</span>
                    )}
                  </div>
                </div>
                <div className={styles.detailCard}>
                  <div className={styles.detailLabel}>Status</div>
                  <div className={styles.detailValue}>
                    <Badge
                      variant={
                        selectedFeedback.status === 'Resolved' ? 'default' :
                        selectedFeedback.status === 'InProgress' ? 'secondary' :
                        selectedFeedback.status === 'New' ? 'default' : 'outline'
                      }
                    >
                      {selectedFeedback.status}
                    </Badge>
                  </div>
                </div>
                <div className={`${styles.detailCard} ${styles.detailCardFull}`}>
                  <div className={styles.detailLabel}>Subject</div>
                  <div className={styles.detailValue} style={{ fontWeight: 600, fontSize: '0.98rem' }}>
                    {selectedFeedback.subject}
                  </div>
                </div>
              </div>

              <div className={styles.messageSection}>
                <Label style={{ fontWeight: 600, fontSize: '0.85rem' }}>User Message</Label>
                <div className={styles.messageBox}>
                  {selectedFeedback.message}
                </div>
              </div>

              <div className={styles.formGrid}>
                <Field label="Update Resolution Status">
                  <Select
                    value={feedbackStatusDraft.status}
                    onChange={e => setFeedbackStatusDraft(prev => ({ ...prev, status: e.target.value }))}
                  >
                    {FEEDBACK_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                  </Select>
                </Field>

                <div>
                  <Label style={{ fontWeight: 600, fontSize: '0.85rem', marginBottom: '6px', display: 'block' }}>
                    Admin Internal Notes
                  </Label>
                  <Textarea
                    rows={3}
                    placeholder="Record support resolution notes, communication logs, or internal comments…"
                    value={feedbackStatusDraft.adminNotes}
                    onChange={e => setFeedbackStatusDraft(prev => ({ ...prev, adminNotes: e.target.value }))}
                  />
                </div>
              </div>
            </div>

            <div className={styles.modalFooter}>
              <Button variant="secondary" onClick={() => setSelectedFeedback(null)}>
                Cancel
              </Button>
              <Button loading={savingFeedback} onClick={handleSaveFeedbackStatus}>
                Save Changes
              </Button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <ConfirmDialog
          title="Confirm deletion"
          message={confirmDeleteLabel(confirmDelete)}
          loading={busy === `delete-${confirmDelete.type}-${confirmDelete.id}`}
          onConfirm={handleConfirmDelete}
          onCancel={() => setConfirmDelete(null)}
        />
      )}
    </div>
  );
}

function Metric({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <Card>
      <CardContent className={styles.metricCard}>
        <div className={styles.metricIcon}>{icon}</div>
        <div>
          <div className={styles.metricValue}>{value}</div>
          <div className={styles.metricLabel}>{label}</div>
        </div>
      </CardContent>
    </Card>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function SkeletonRows({ rows = 4, cols }: { rows?: number; cols: number }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={`skeleton-row-${r}`}>
          {Array.from({ length: cols }).map((_, c) => (
            <TD key={`skeleton-cell-${r}-${c}`}><Skeleton width={c === cols - 1 ? '4rem' : '80%'} /></TD>
          ))}
        </tr>
      ))}
    </>
  );
}

function OrderRow({
  order,
  saving,
  onSave,
}: {
  order: OrderDto;
  saving: boolean;
  onSave: (id: number, status: string, notes?: string, adminNotes?: string, emiCompletedMonths?: number, emiTenureMonths?: number) => Promise<void>;
}) {
  const [status, setStatus] = useState(order.status);
  const [adminNotes, setAdminNotes] = useState(order.adminNotes ?? order.notes ?? '');
  const [emiCompleted, setEmiCompleted] = useState(order.emiCompletedMonths ?? 0);
  const [emiTenure, setEmiTenure] = useState(order.emiTenureMonths ?? 12);
  const [expanded, setExpanded] = useState(false);

  const isEmi = order.isEmi || order.paymentMethod?.toLowerCase() === 'emi';

  const orderNum = order.orderNumber
    ? (order.orderNumber.startsWith('#') ? order.orderNumber : `#${order.orderNumber}`)
    : `#ET-${String(order.id).padStart(6, '0')}`;

  const createdDate = order.createdAt ? new Date(order.createdAt) : null;

  const lineItems = order.items ?? [];
  const unitCount = lineItems.reduce((sum, i) => sum + i.quantity, 0);
  const itemsSubtotal = lineItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);
  const orderPackages = order.packages ?? [];
  const packagesSubtotal = orderPackages.reduce((sum, p) => sum + p.packagePrice * p.quantity, 0);
  const orderServices = order.services ?? [];
  const servicesSubtotal = orderServices.reduce((sum, service) => sum + service.unitPrice * service.quantity, 0);
  const orderLineCount = lineItems.length + orderPackages.length + orderServices.length;

  return (
    <>
    <tr>
      <TD>
        <button
          type="button"
          className={styles.orderNumToggle}
          onClick={() => setExpanded(v => !v)}
          aria-expanded={expanded}
          title={expanded ? 'Hide order details' : 'Show order details'}
        >
          {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <span className={styles.orderNumBadge}>{orderNum}</span>
        </button>
        <div className={styles.muted} style={{ fontSize: '0.75rem', marginTop: 2 }}>ID: #{order.id}</div>
        {createdDate && (
          <div className={styles.muted} style={{ fontSize: '0.75rem' }}>
            {createdDate.toLocaleDateString()} {createdDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
        )}
      </TD>
      <TD>
        <strong>{order.customer?.fullName || order.shippingAddress?.fullName}</strong>
        <div className={styles.muted}>{order.customer?.email || 'No email'}</div>
        <div className={styles.muted}>{order.customer?.phone || order.shippingAddress?.phone}</div>
      </TD>
      <TD>
        <div className={styles.addressBlock}>
          <div className={styles.streetAddress}>{order.shippingAddress?.address || 'No street address'}</div>
          <div className={styles.cityStateZip}>
            {[
              order.shippingAddress?.city,
              order.shippingAddress?.state,
              order.shippingAddress?.postalCode,
            ]
              .filter(Boolean)
              .join(', ')}
          </div>
          {order.shippingAddress?.country && (
            <div className={styles.muted} style={{ fontSize: '0.78rem' }}>
              {order.shippingAddress.country}
            </div>
          )}
        </div>
      </TD>
      <TD>
        <div style={{ fontWeight: 600 }}>৳{order.totalAmount.toLocaleString()}</div>
        {order.paymentMethod && (
          <div style={{ marginTop: 3 }}>
            <Badge variant={isEmi ? 'default' : 'secondary'}>{order.paymentMethod.toUpperCase()}</Badge>
          </div>
        )}
        {isEmi && (
          <div style={{ marginTop: 6, fontSize: '0.75rem' }}>
            <div style={{ color: 'var(--primary)', fontWeight: 600 }}>
              EMI: {emiCompleted}/{emiTenure} Paid
            </div>
            {order.emiMonthlyAmount && (
              <div className={styles.muted}>৳{order.emiMonthlyAmount.toLocaleString()}/mo</div>
            )}
            {order.emiBank && <div className={styles.muted}>{order.emiBank}</div>}
          </div>
        )}
        <button type="button" className={styles.itemCountLink} onClick={() => setExpanded(v => !v)}>
          {orderLineCount} line{orderLineCount === 1 ? '' : 's'} · {expanded ? 'hide' : 'view'} details
        </button>
        {order.packages && order.packages.length > 0 && (
          <div style={{ fontSize: '0.75rem', marginTop: 2, color: 'var(--primary)', fontWeight: 600 }}>
            {order.packages.map(pkg => `${pkg.name}${pkg.quantity > 1 ? ` ×${pkg.quantity}` : ''}`).join(', ')}
          </div>
        )}
        {orderServices.length > 0 && (
          <div style={{ fontSize: '0.75rem', marginTop: 2, color: 'var(--primary)', fontWeight: 600 }}>
            {orderServices.map(service => `${service.name}${service.isPerUnit ? ` ×${service.quantity} units` : ''}`).join(', ')}
          </div>
        )}
      </TD>
      <TD>
        <Select value={status} onChange={e => setStatus(e.target.value)}>
          {ORDER_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </Select>
        {isEmi && (
          <div style={{ marginTop: 8 }}>
            <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginBottom: 2 }}>
              Paid EMIs:
            </label>
            <Input
              type="number"
              min={0}
              max={emiTenure}
              value={emiCompleted}
              onChange={e => setEmiCompleted(Number(e.target.value))}
              style={{ width: '80px', padding: '4px 8px', fontSize: '0.8rem' }}
            />
          </div>
        )}
      </TD>
      <TD>
        <div className={styles.notesContainer}>
          {order.notes && (
            <div className={styles.customerNoteBox}>
              <span className={styles.customerNoteLabel}>Customer Note:</span>
              <span>{order.notes}</span>
            </div>
          )}
          <Textarea
            rows={2}
            placeholder="Admin internal notes…"
            value={adminNotes}
            onChange={e => setAdminNotes(e.target.value)}
          />
        </div>
      </TD>
      <TD>
        <Button
          size="sm"
          loading={saving}
          onClick={() => onSave(order.id, status, order.notes, adminNotes, isEmi ? emiCompleted : undefined, isEmi ? emiTenure : undefined)}
        >
          Save
        </Button>
      </TD>
    </tr>

    {expanded && (
      <tr className={styles.detailRow}>
        <TD colSpan={7}>
          <div className={styles.detailPanel}>
            {/* Ordered products */}
            <div className={styles.detailMain}>
              <div className={styles.detailHeading}>
                Ordered Products
                <span className={styles.detailCount}>
                  {lineItems.length} product{lineItems.length === 1 ? '' : 's'} · {unitCount} unit{unitCount === 1 ? '' : 's'}
                </span>
              </div>

              {lineItems.length === 0 ? (
                <div className={styles.detailEmpty}>No line items were recorded for this order.</div>
              ) : (
                <table className={styles.itemsTable}>
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th className={styles.numCol}>Unit Price</th>
                      <th className={styles.numCol}>Qty</th>
                      <th className={styles.numCol}>Line Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lineItems.map(item => (
                      <tr key={item.id}>
                        <td>
                          <div className={styles.itemCell}>
                            {item.imageUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element -- tiny admin table thumbnail, not worth next/image config here
                              <img src={item.imageUrl} alt="" className={styles.itemThumb} />
                            ) : (
                              <div className={styles.itemThumbPlaceholder}><Package size={15} /></div>
                            )}
                            <div>
                              <div className={styles.itemName}>{item.productName}</div>
                              <div className={styles.itemMeta}>Product ID: {item.productId}</div>
                            </div>
                          </div>
                        </td>
                        <td className={styles.numCol}>৳{item.unitPrice.toLocaleString()}</td>
                        <td className={styles.numCol}>×{item.quantity}</td>
                        <td className={`${styles.numCol} ${styles.lineTotal}`}>
                          ৳{(item.unitPrice * item.quantity).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colSpan={3} className={styles.numCol}>Items subtotal</td>
                      <td className={styles.numCol}>৳{itemsSubtotal.toLocaleString()}</td>
                    </tr>
                    <tr className={styles.grandTotalRow}>
                      <td colSpan={3} className={styles.numCol}>Order total</td>
                      <td className={styles.numCol}>৳{order.totalAmount.toLocaleString()}</td>
                    </tr>
                  </tfoot>
                </table>
              )}

              {orderPackages.length > 0 && (
                <div style={{ marginTop: lineItems.length > 0 ? 20 : 0 }}>
                  <div className={styles.detailHeading}>
                    Packages
                    <span className={styles.detailCount}>{orderPackages.length} bundle{orderPackages.length === 1 ? '' : 's'}</span>
                  </div>
                  {orderPackages.map((pkg, pi) => (
                    <div key={`op-${pi}`} style={{ padding: '10px 0', borderBottom: '1px solid var(--color-glass-border)' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'baseline' }}>
                        <strong>{pkg.name}{pkg.quantity > 1 ? ` ×${pkg.quantity}` : ''}</strong>
                        <span className={styles.lineTotal}>
                          ৳{(pkg.packagePrice * pkg.quantity).toLocaleString()}
                          {pkg.regularPrice > pkg.packagePrice && (
                            <span className={styles.muted} style={{ marginLeft: 6, textDecoration: 'line-through', fontWeight: 400 }}>
                              ৳{(pkg.regularPrice * pkg.quantity).toLocaleString()}
                            </span>
                          )}
                        </span>
                      </div>
                      <div className={styles.itemMeta}>
                        {pkg.items.map(i => `${i.productName}${i.quantity > 1 ? ` ×${i.quantity}` : ''}`).join(', ')}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {orderServices.length > 0 && (
                <div style={{ marginTop: lineItems.length > 0 || orderPackages.length > 0 ? 20 : 0 }}>
                  <div className={styles.detailHeading}>
                    Services
                    <span className={styles.detailCount}>{orderServices.length} service{orderServices.length === 1 ? '' : 's'}</span>
                  </div>
                  {orderServices.map((service, index) => (
                    <div key={`os-${service.serviceId}-${index}`} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--color-glass-border)' }}>
                      <div>
                        <strong>{service.name}</strong>
                        <div className={styles.itemMeta}>{service.isPerUnit ? `${service.quantity} unit${service.quantity === 1 ? '' : 's'} × ৳${service.unitPrice.toLocaleString()}` : 'Fixed price'}</div>
                      </div>
                      <span className={styles.lineTotal}>৳{(service.unitPrice * service.quantity).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              )}

              {(lineItems.length > 0 || orderPackages.length > 0 || orderServices.length > 0)
                && Math.round(itemsSubtotal + packagesSubtotal + servicesSubtotal + (order.codCharge ?? 0)) !== Math.round(order.totalAmount) && (
                <div className={styles.detailWarn}>
                  Order line subtotal does not match the recorded order total. A price may have
                  changed after this order was placed.
                </div>
              )}
            </div>

            {/* Everything else about the order */}
            <aside className={styles.detailSide}>
              <div className={styles.detailCard}>
                <div className={styles.detailCardTitle}>Customer</div>
                <div className={styles.detailKv}><span>Name</span><strong>{order.customer?.fullName || order.shippingAddress?.fullName || '—'}</strong></div>
                <div className={styles.detailKv}><span>Email</span><strong>{order.customer?.email || '—'}</strong></div>
                <div className={styles.detailKv}><span>Phone</span><strong>{order.customer?.phone || order.shippingAddress?.phone || '—'}</strong></div>
              </div>

              <div className={styles.detailCard}>
                <div className={styles.detailCardTitle}>Delivery Address</div>
                <div className={styles.detailAddress}>
                  <div><strong>{order.shippingAddress?.fullName || '—'}</strong></div>
                  <div>{order.shippingAddress?.address || '—'}</div>
                  <div>
                    {[order.shippingAddress?.city, order.shippingAddress?.state, order.shippingAddress?.postalCode]
                      .filter(Boolean).join(', ') || '—'}
                  </div>
                  <div>{order.shippingAddress?.country}</div>
                </div>
                <div className={styles.detailKv} style={{ marginTop: 6 }}>
                  <span>Est. delivery</span>
                  <strong>
                    {order.shippingAddress?.city?.toLowerCase().includes('dhaka')
                      ? 'Inside Dhaka — 5 working days'
                      : 'Outside Dhaka — 10 working days'}
                  </strong>
                </div>
              </div>

              <div className={styles.detailCard}>
                <div className={styles.detailCardTitle}>Payment</div>
                <div className={styles.detailKv}><span>Method</span><strong>{order.paymentMethod ? order.paymentMethod.toUpperCase() : '—'}</strong></div>
                {(order.codCharge ?? 0) > 0 && (
                  <div className={styles.detailKv}><span>COD charge (1%)</span><strong>৳{order.codCharge!.toLocaleString()}</strong></div>
                )}
                <div className={styles.detailKv}><span>Status</span><strong>{order.status}</strong></div>
                {isEmi ? (
                  <>
                    <div className={styles.detailKv}><span>EMI bank</span><strong>{order.emiBank || '—'}</strong></div>
                    <div className={styles.detailKv}><span>Tenure</span><strong>{order.emiTenureMonths ?? emiTenure} months</strong></div>
                    <div className={styles.detailKv}><span>Monthly</span><strong>৳{(order.emiMonthlyAmount ?? 0).toLocaleString()}</strong></div>
                    <div className={styles.detailKv}><span>Installments paid</span><strong>{order.emiCompletedMonths ?? 0} of {order.emiTenureMonths ?? emiTenure}</strong></div>
                    <div className={styles.detailKv}>
                      <span>Outstanding</span>
                      <strong>
                        ৳{Math.max(0, ((order.emiTenureMonths ?? emiTenure) - (order.emiCompletedMonths ?? 0)) * (order.emiMonthlyAmount ?? 0)).toLocaleString()}
                      </strong>
                    </div>
                  </>
                ) : (
                  <div className={styles.detailKv}><span>Plan</span><strong>Full payment</strong></div>
                )}
              </div>

              <div className={styles.detailCard}>
                <div className={styles.detailCardTitle}>Notes</div>
                <div className={styles.detailKv} style={{ display: 'block' }}>
                  <span style={{ display: 'block', marginBottom: 2 }}>Customer note</span>
                  <div className={styles.detailNoteText}>{order.notes || 'None provided.'}</div>
                </div>
                <div className={styles.detailKv} style={{ display: 'block', marginTop: 8 }}>
                  <span style={{ display: 'block', marginBottom: 2 }}>Saved admin note</span>
                  <div className={styles.detailNoteText}>{order.adminNotes || 'None saved yet.'}</div>
                </div>
                {createdDate && (
                  <div className={styles.detailKv} style={{ marginTop: 8 }}>
                    <span>Placed</span>
                    <strong>{createdDate.toLocaleString()}</strong>
                  </div>
                )}
              </div>
            </aside>
          </div>
        </TD>
      </tr>
    )}
    </>
  );
}
