import { ENDPOINTS } from '../config/env';
import { apiRequest } from './api';
import {
  BannerItem,
  CategoryItem,
  ProductItem,
  SellerItem,
} from '../types/config';

export interface ProductListResponse {
  total_size?: number;
  limit?: number;
  offset?: number;
  products: ProductItem[];
}

export interface HomeCategoryBlock {
  id: number;
  name: string;
  slug: string;
  products: ProductItem[];
}

export async function fetchBanners(bannerType = 'all'): Promise<BannerItem[]> {
  return apiRequest<BannerItem[]>(ENDPOINTS.BANNERS, {
    query: { banner_type: bannerType },
  });
}

export async function fetchCategories(): Promise<CategoryItem[]> {
  const res = await apiRequest<CategoryItem[]>(ENDPOINTS.CATEGORIES);
  return Array.isArray(res) ? res : [];
}

export async function fetchFeaturedProducts(limit = 10, offset = 1) {
  return apiRequest<ProductListResponse>(ENDPOINTS.PRODUCTS_FEATURED, {
    query: { limit, offset },
  });
}

export async function fetchLatestProducts(limit = 10, offset = 1) {
  return apiRequest<ProductListResponse>(ENDPOINTS.PRODUCTS_NEW_ARRIVAL, {
    query: { limit, offset },
  });
}

export async function fetchDealOfTheDay(): Promise<ProductItem | null> {
  const res = await apiRequest<ProductItem | null>(ENDPOINTS.DEAL_OF_THE_DAY);
  return res && (res as ProductItem).id ? (res as ProductItem) : null;
}

export async function fetchTopRatedProducts(limit = 10, offset = 1) {
  return apiRequest<ProductListResponse>(ENDPOINTS.PRODUCTS_TOP_RATED, {
    query: { limit, offset },
  });
}

export async function fetchBestSellingProducts(limit = 10, offset = 1) {
  return apiRequest<ProductListResponse>(ENDPOINTS.PRODUCTS_BEST_SELLINGS, {
    query: { limit, offset },
  });
}

export async function fetchHomeCategories(): Promise<HomeCategoryBlock[]> {
  return apiRequest<HomeCategoryBlock[]>(ENDPOINTS.PRODUCTS_HOME_CATEGORIES);
}

export async function fetchTopSellers(): Promise<SellerItem[]> {
  const res = await apiRequest<SellerItem[] | { sellers?: SellerItem[] }>(
    ENDPOINTS.TOP_SELLERS
  );
  return Array.isArray(res) ? res : res?.sellers || [];
}

export async function fetchFeaturedDeals(): Promise<ProductItem[]> {
  return apiRequest<ProductItem[]>(ENDPOINTS.FEATURED_DEALS);
}

export interface FlashDealInfo {
  id: number;
  title?: string;
  end_date?: string;
  status?: number;
}

export async function fetchFlashDeal(): Promise<FlashDealInfo | null> {
  return apiRequest<FlashDealInfo | null>(ENDPOINTS.FLASH_DEALS);
}

export async function fetchFlashDealProducts(
  dealId: number
): Promise<ProductItem[]> {
  const res = await apiRequest<ProductItem[]>(
    ENDPOINTS.FLASH_DEAL_PRODUCTS(dealId)
  );
  return Array.isArray(res) ? res : [];
}
