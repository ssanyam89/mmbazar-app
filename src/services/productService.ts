import { ENDPOINTS } from '../config/env';
import { apiRequest, getOrCreateGuestId } from './api';
import { ProductDetail, ProductItem } from '../types/config';

export interface ProductReviewItem {
  id: number;
  comment?: string;
  rating: number;
  created_at?: string;
  customer?: {
    f_name?: string;
    l_name?: string;
  };
}

export async function fetchProductReviews(
  productId: number
): Promise<ProductReviewItem[]> {
  const res = await apiRequest<ProductReviewItem[]>(
    ENDPOINTS.PRODUCT_REVIEWS(productId)
  );
  return Array.isArray(res) ? res : [];
}

export async function fetchRelatedProducts(
  productId: number
): Promise<ProductItem[]> {
  const res = await apiRequest<ProductItem[]>(
    ENDPOINTS.RELATED_PRODUCTS(productId)
  );
  return Array.isArray(res) ? res : [];
}

export async function fetchProductDetails(slug: string): Promise<ProductDetail> {
  return apiRequest<ProductDetail>(ENDPOINTS.PRODUCT_DETAILS(slug));
}

export async function fetchCategoryProducts(
  categoryId: number
): Promise<ProductItem[]> {
  const res = await apiRequest<
    ProductItem[] | { products?: ProductItem[] }
  >(ENDPOINTS.CATEGORY_PRODUCTS(categoryId));
  return Array.isArray(res) ? res : res?.products || [];
}

export async function searchProducts(
  name: string,
  limit = 20,
  offset = 1
): Promise<ProductItem[]> {
  const res = await apiRequest<
    ProductItem[] | { products?: ProductItem[] }
  >(ENDPOINTS.PRODUCTS_SEARCH, {
    query: { name, limit, offset },
  });
  return Array.isArray(res) ? res : res?.products || [];
}

export interface AddToCartPayload {
  id: number;
  quantity: number;
  color?: string;
  choices?: Record<string, string>;
}

export interface AddToCartResponse {
  status?: number;
  message?: string;
  in_cart_key?: number;
}

export async function addToCart(
  payload: AddToCartPayload
): Promise<AddToCartResponse> {
  const guestId = await getOrCreateGuestId();
  const body: Record<string, unknown> = {
    id: payload.id,
    quantity: payload.quantity,
    guest_id: guestId,
  };

  if (payload.color) {
    body.color = payload.color;
  }
  if (payload.choices) {
    Object.entries(payload.choices).forEach(([key, value]) => {
      body[key] = value;
    });
  }

  return apiRequest<AddToCartResponse>(ENDPOINTS.CART_ADD, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}
