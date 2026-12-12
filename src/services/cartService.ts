import { ENDPOINTS } from '../config/env';
import { apiRequest, getOrCreateGuestId } from './api';
import { ImagePath } from '../types/config';

export interface CartItem {
  id: number;
  product_id: number;
  name: string;
  slug?: string;
  thumbnail?: string;
  thumbnail_full_url?: ImagePath;
  variant?: string;
  price: number;
  discount: number;
  quantity: number;
  shipping_cost?: number;
  is_checked?: number;
  shop_info?: string;
}

export async function fetchCart(): Promise<CartItem[]> {
  const guestId = await getOrCreateGuestId();
  const data = await apiRequest<CartItem[]>(ENDPOINTS.CART, {
    query: { guest_id: guestId },
  });
  return Array.isArray(data) ? data : [];
}

export async function updateCartQuantity(
  cartKey: number,
  quantity: number
): Promise<unknown> {
  const guestId = await getOrCreateGuestId();
  return apiRequest(ENDPOINTS.CART_UPDATE, {
    method: 'PUT',
    body: JSON.stringify({
      key: cartKey,
      quantity,
      guest_id: guestId,
    }),
  });
}

export async function removeFromCart(cartKey: number): Promise<unknown> {
  const guestId = await getOrCreateGuestId();
  return apiRequest(ENDPOINTS.CART_REMOVE, {
    method: 'DELETE',
    body: JSON.stringify({
      key: cartKey,
      guest_id: guestId,
    }),
  });
}
