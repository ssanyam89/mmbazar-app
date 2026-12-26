import { AppConfig } from '../types/config';

export interface FreeDeliveryNudge {
  threshold: number;
  need: number;
  reached: boolean;
}

/**
 * "Shop for ₹X more to get FREE delivery" — Admin > Business Settings > Orders > Free delivery.
 * Same basis as the server: item total after product discounts (coupon not counted).
 */
export function getFreeDeliveryNudge(
  config: AppConfig | null | undefined,
  itemsAmount: number
): FreeDeliveryNudge | null {
  const on = Number(config?.free_delivery_status || 0) === 1;
  const threshold = Number(config?.free_delivery_over_amount || 0);
  if (!on || threshold <= 0) return null;
  const need = Math.max(0, Math.round((threshold - itemsAmount) * 100) / 100);
  return { threshold, need, reached: need <= 0 };
}
