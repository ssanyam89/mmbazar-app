import { ENDPOINTS } from '../config/env';
import { apiRequest, getOrCreateGuestId } from './api';
import { ProductItem } from '../types/config';

export interface WishlistEntry {
  id: number;
  product_id: number;
  productFullInfo?: ProductItem;
  product?: ProductItem;
}

export interface AddressItem {
  id: number;
  contact_person_name: string;
  address_type: string;
  address: string;
  village?: string | null;
  city: string;
  zip: string;
  country: string;
  phone: string;
  is_billing?: number;
}

export interface OrderItem {
  id: number;
  order_status: string;
  payment_status: string;
  payment_method: string;
  order_amount: number;
  created_at: string;
  details_count?: number;
}

export async function fetchWishlist(): Promise<WishlistEntry[]> {
  const res = await apiRequest<WishlistEntry[]>(ENDPOINTS.WISHLIST);
  return Array.isArray(res) ? res : [];
}

export async function addToWishlist(productId: number): Promise<unknown> {
  return apiRequest(ENDPOINTS.WISHLIST_ADD, {
    method: 'POST',
    body: JSON.stringify({ product_id: productId }),
  });
}

export async function removeFromWishlist(productId: number): Promise<unknown> {
  return apiRequest(ENDPOINTS.WISHLIST_REMOVE, {
    method: 'DELETE',
    body: JSON.stringify({ product_id: productId }),
  });
}

export async function fetchAddresses(): Promise<AddressItem[]> {
  const guestId = await getOrCreateGuestId();
  const res = await apiRequest<AddressItem[]>(ENDPOINTS.ADDRESS_LIST, {
    query: { guest_id: guestId },
  });
  return Array.isArray(res) ? res : [];
}

export async function addAddress(payload: {
  contact_person_name: string;
  address_type: string;
  address: string;
  village?: string | null;
  city: string;
  zip: string;
  country: string;
  phone: string;
  latitude?: string | number;
  longitude?: string | number;
  is_billing?: number;
}): Promise<unknown> {
  const guestId = await getOrCreateGuestId();
  return apiRequest(ENDPOINTS.ADDRESS_ADD, {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      latitude: String(payload.latitude ?? '0'),
      longitude: String(payload.longitude ?? '0'),
      is_billing: payload.is_billing ?? 0,
      guest_id: guestId,
    }),
  });
}

export async function updateAddress(payload: {
  id: number;
  contact_person_name: string;
  address_type: string;
  address: string;
  village?: string | null;
  city: string;
  zip: string;
  country: string;
  phone: string;
  latitude?: string | number;
  longitude?: string | number;
  is_billing?: number;
}): Promise<unknown> {
  const guestId = await getOrCreateGuestId();
  return apiRequest(ENDPOINTS.ADDRESS_UPDATE, {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      latitude: String(payload.latitude ?? '0'),
      longitude: String(payload.longitude ?? '0'),
      is_billing: payload.is_billing ?? 0,
      guest_id: guestId,
    }),
  });
}

export async function deleteAddress(addressId: number): Promise<unknown> {
  const guestId = await getOrCreateGuestId();
  return apiRequest(ENDPOINTS.ADDRESS_DELETE, {
    method: 'DELETE',
    body: JSON.stringify({
      address_id: addressId,
      guest_id: guestId,
    }),
  });
}

export async function placeCodOrder(params: {
  address_id: number;
  billing_address_id?: number;
  order_note?: string;
  coupon_code?: string;
  coupon_discount?: number;
}): Promise<unknown> {
  const guestId = await getOrCreateGuestId();
  return apiRequest(ENDPOINTS.ORDER_PLACE, {
    query: {
      address_id: params.address_id,
      billing_address_id: params.billing_address_id ?? params.address_id,
      order_note: params.order_note || '',
      coupon_code: params.coupon_code || '',
      coupon_discount: params.coupon_discount || 0,
      guest_id: guestId,
    },
  });
}

export async function applyCoupon(code: string): Promise<{
  coupon_discount: number;
}> {
  return apiRequest<{ coupon_discount: number }>(ENDPOINTS.COUPON_APPLY, {
    query: { code: code.trim() },
  });
}

export interface OrderDetailItem {
  id: number;
  product_id: number;
  qty: number;
  price: number;
  discount: number;
  tax: number;
  variant?: string;
  delivery_status?: string;
  product_details?: ProductItem;
}

export async function fetchOrderDetails(
  orderId: number
): Promise<OrderDetailItem[]> {
  const guestId = await getOrCreateGuestId();
  const res = await apiRequest<OrderDetailItem[]>(ENDPOINTS.ORDER_DETAILS, {
    query: { order_id: orderId, guest_id: guestId },
  });
  return Array.isArray(res) ? res : [];
}

export async function cancelOrder(orderId: number): Promise<unknown> {
  return apiRequest(ENDPOINTS.ORDER_CANCEL, {
    query: { order_id: orderId },
  });
}

export async function updateProfile(payload: {
  f_name: string;
  l_name: string;
  phone: string;
  password?: string;
}): Promise<unknown> {
  return apiRequest(ENDPOINTS.CUSTOMER_UPDATE_PROFILE, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export interface ShippingMethodItem {
  id: number;
  title: string;
  cost: number;
  duration?: string;
}

export async function fetchShippingMethodsBySeller(
  sellerId = 0,
  sellerIs: 'admin' | 'seller' = 'admin'
): Promise<ShippingMethodItem[]> {
  const res = await apiRequest<ShippingMethodItem[]>(
    ENDPOINTS.SHIPPING_BY_SELLER(sellerId, sellerIs)
  );
  return Array.isArray(res) ? res : [];
}

export async function chooseShippingMethod(params: {
  id: number;
  cart_group_id: string;
}): Promise<unknown> {
  const guestId = await getOrCreateGuestId();
  return apiRequest(ENDPOINTS.SHIPPING_CHOOSE, {
    method: 'POST',
    body: JSON.stringify({
      id: params.id,
      cart_group_id: params.cart_group_id,
      guest_id: guestId,
    }),
  });
}

export async function fetchChosenShipping(): Promise<
  Array<{ id: number; cart_group_id: string; shipping_method_id: number; shipping_cost: number }>
> {
  const guestId = await getOrCreateGuestId();
  const res = await apiRequest<
    Array<{ id: number; cart_group_id: string; shipping_method_id: number; shipping_cost: number }>
  >(ENDPOINTS.SHIPPING_CHOSEN, {
    query: { guest_id: guestId },
  });
  return Array.isArray(res) ? res : [];
}

export async function fetchOrders(): Promise<OrderItem[]> {
  const res = await apiRequest<OrderItem[] | { orders?: OrderItem[] }>(
    ENDPOINTS.ORDER_LIST
  );
  return Array.isArray(res) ? res : res?.orders || [];
}
