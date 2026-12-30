import { AppConfig, ImagePath, ProductItem } from '../types/config';

export function resolveImageUrl(
  fullUrl?: ImagePath | string | null,
  fallbackBase?: string,
  filename?: string
): string | undefined {
  if (fullUrl && typeof fullUrl === 'object' && fullUrl.path) {
    return fullUrl.path;
  }
  if (typeof fullUrl === 'string' && fullUrl.startsWith('http')) {
    return fullUrl;
  }
  if (fallbackBase && filename) {
    return `${fallbackBase.replace(/\/$/, '')}/${filename}`;
  }
  return undefined;
}

export function getDiscountedPrice(product: ProductItem): number {
  const price = Number(product.unit_price || 0);
  const discount = Number(product.discount || 0);
  if (discount <= 0) return price;

  if (product.discount_type === 'percent') {
    return Math.max(0, price - (price * discount) / 100);
  }
  return Math.max(0, price - discount);
}

export function formatPrice(amount: number, config?: AppConfig | null): string {
  const decimals = config?.decimal_point_settings ?? 2;
  const currencies = config?.currency_list || [];
  const defaultCurrency =
    currencies.find((c) => c.id === config?.system_default_currency) ||
    currencies[0];

  const symbol = defaultCurrency?.symbol || '₹';
  // Prices from the server are already in the store's default currency (same as the website).
  // Never multiply by exchange_rate here: with INR's rate of 60 a ₹1 item showed as ₹60.
  const value = Number(amount || 0);
  let converted: string;
  try {
    converted = value.toLocaleString('en-IN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
  } catch {
    converted = value.toFixed(decimals);
  }

  if (config?.currency_symbol_position === 'right') {
    return `${converted}${symbol}`;
  }
  return `${symbol}${converted}`;
}
