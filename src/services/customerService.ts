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
  latitude?: string | number | null;
  longitude?: string | number | null;
}

/** Delivery charge by distance (server decides; the app only shows it). */
export interface DeliveryQuote {
  enabled: boolean;
  status: 'ok' | 'out_of_range' | 'no_location' | 'disabled';
  deliverable: boolean;
  charge: number;
  distance_km: number | null;
  store_name: string | null;
  message: string;
}

export async function fetchDeliveryQuote(lat: number, lng: number): Promise<DeliveryQuote> {
  return apiRequest<DeliveryQuote>(ENDPOINTS.DELIVERY_QUOTE, { query: { lat, lng } });
}

export async function fetchDeliveryCharge(addressId: number): Promise<DeliveryQuote> {
  return apiRequest<DeliveryQuote>(ENDPOINTS.DELIVERY_CHARGE, { query: { address_id: addressId } });
}

/** True when lat/lng is a real location (not empty or 0,0). */
export function hasLocation(lat?: string | number | null, lng?: string | number | null): boolean {
  const a = Number(lat);
  const b = Number(lng);
  return Number.isFinite(a) && Number.isFinite(b) && !(Math.abs(a) < 1e-6 && Math.abs(b) < 1e-6) && lat !== '' && lng !== '' && lat != null && lng != null;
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
  /** 0 none, 1 pending, 2 approved, 3 rejected, 4 completed */
  refund_request?: number;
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

/**
 * Cancels an order. A paid order also sends where to put the refund (UPI / bank) — in the body,
 * never in the web address. Returns the server's message.
 */
export async function cancelOrder(
  orderId: number,
  reason?: string,
  refund?: Record<string, string>
): Promise<string> {
  const res = await apiRequest<{ message?: string } | string>(ENDPOINTS.ORDER_CANCEL, {
    method: 'POST',
    body: JSON.stringify({ order_id: orderId, reason: reason || undefined, ...(refund || {}) }),
  });
  return typeof res === 'string' ? res : res?.message || '';
}

/** Permanently delete the signed-in customer's account (store requirement). */
export async function deleteAccount(userId: number): Promise<unknown> {
  return apiRequest(`${ENDPOINTS.ACCOUNT_DELETE}/${userId}`);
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

export type ReturnRequestType = 'return' | 'exchange';

export interface ReturnInfo {
  /** false when the item is not delivered yet (message explains why) */
  eligible: boolean;
  alreadyRequested: boolean;
  expired: boolean;
  amount: number;
  message?: string;
}

export async function fetchReturnInfo(orderDetailsId: number): Promise<ReturnInfo> {
  const res = await apiRequest<{
    already_requested?: boolean;
    expired?: boolean;
    refund?: { refund_amount?: number };
    message?: string;
  }>(ENDPOINTS.ORDER_RETURN_INFO, {
    query: { order_details_id: orderDetailsId },
  });
  const hasData = !!res && typeof res.refund === 'object';
  return {
    eligible: hasData,
    alreadyRequested: !!res?.already_requested,
    expired: !!res?.expired,
    amount: Number(res?.refund?.refund_amount || 0),
    message: res?.message,
  };
}

export async function submitReturnRequest(payload: {
  orderDetailsId: number;
  amount: number;
  reason: string;
  type: ReturnRequestType;
  exchangeNote?: string;
  /** UPI / bank details for the money back (returns only) */
  refund?: Record<string, string>;
}): Promise<unknown> {
  return apiRequest(ENDPOINTS.ORDER_RETURN_STORE, {
    method: 'POST',
    body: JSON.stringify({
      order_details_id: payload.orderDetailsId,
      amount: payload.amount,
      refund_reason: payload.reason.trim(),
      request_type: payload.type,
      exchange_note: payload.type === 'exchange' ? (payload.exchangeNote || '').trim() : null,
      ...(payload.type === 'return' ? payload.refund || {} : {}),
    }),
  });
}

/** Where the payment page sends the customer back to the app (see app.json "scheme"). */
export const PAYMENT_RETURN_URL = 'mmbazar://payment-result';

/**
 * Starts an online payment (Razorpay etc.) for the current cart.
 * Returns the payment page link; the order is created by the server after a successful payment.
 */
export async function startOnlinePayment(params: {
  paymentMethod: string;
  customerId: number | string;
  isGuest: boolean;
  address_id: number;
  billing_address_id?: number;
  order_note?: string;
  coupon_code?: string;
  coupon_discount?: number;
}): Promise<string> {
  const guestId = await getOrCreateGuestId();
  const res = await apiRequest<{ redirect_link?: string }>(ENDPOINTS.DIGITAL_PAYMENT, {
    method: 'POST',
    body: JSON.stringify({
      payment_method: params.paymentMethod,
      // 'web' lets the server send the customer back to PAYMENT_RETURN_URL after paying
      payment_platform: 'web',
      payment_request_from: 'app',
      external_redirect_link: PAYMENT_RETURN_URL,
      customer_id: params.isGuest ? guestId : params.customerId,
      is_guest: params.isGuest ? 1 : 0,
      guest_id: guestId,
      address_id: params.address_id,
      billing_address_id: params.billing_address_id ?? params.address_id,
      order_note: params.order_note || '',
      coupon_code: params.coupon_code || '',
      coupon_discount: params.coupon_discount || 0,
    }),
  });
  // the server sends back the checkout page instead of a payment link when the profile has no phone number
  if (!res?.redirect_link || !/^https?:\/\//.test(res.redirect_link) || /\/checkout-payment/.test(res.redirect_link)) {
    throw new Error('Could not start online payment. Please check your phone number in profile and try again.');
  }
  return res.redirect_link;
}

/** The payment id inside a payment link (…/pay/?payment_id=<uuid>). */
export function paymentIdFromLink(link: string): string | null {
  const m = /[?&]payment_id=([0-9a-fA-F-]{36})/.exec(link);
  return m ? m[1] : null;
}

/** Asks the server whether a payment was completed (used when the payment browser was closed by hand). */
export async function isPaymentCompleted(paymentId: string): Promise<boolean> {
  try {
    const res = await apiRequest<{ is_paid?: boolean }>(ENDPOINTS.DIGITAL_PAYMENT_STATUS, {
      query: { payment_id: paymentId },
    });
    return res?.is_paid === true;
  } catch {
    return false;
  }
}

/** Order statuses where a Cash on Delivery order can still be paid online (same list as the server). */
const PAY_ONLINE_STATUSES = ['pending', 'confirmed', 'processing', 'out_for_delivery'];

export function canPayOrderOnline(order: { payment_method?: string; payment_status?: string; order_status?: string }): boolean {
  return (
    order.payment_method === 'cash_on_delivery' &&
    order.payment_status !== 'paid' &&
    PAY_ONLINE_STATUSES.includes(String(order.order_status))
  );
}

/** Starts an online payment for a Cash on Delivery order; returns the Razorpay page link. */
export async function startCodOrderPayment(orderId: number): Promise<string> {
  const res = await apiRequest<{ redirect_link?: string; message?: string }>(ENDPOINTS.ORDER_PAY_ONLINE, {
    method: 'POST',
    body: JSON.stringify({ order_id: orderId }),
  });
  if (!res?.redirect_link) throw new Error(res?.message || 'Online payment is not available right now');
  return res.redirect_link;
}
