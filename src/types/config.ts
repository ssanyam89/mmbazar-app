export type ActiveTheme = 'default' | 'theme_aster' | 'quick_commerce';

export interface ImagePath {
  key?: string;
  path?: string;
  status?: number;
}

export interface CurrencyItem {
  id: number;
  name: string;
  symbol: string;
  code: string;
  exchange_rate: number;
  status: number;
}

export interface AppConfig {
  primary_color: string;
  secondary_color: string;
  primary_color_light?: string;
  company_name: string;
  company_phone: string;
  company_email: string;
  company_logo?: ImagePath | string;
  company_fav_icon?: ImagePath | string;
  company_cover_image?: ImagePath | string;
  active_theme: ActiveTheme;
  /** exact website theme from Admin -> Themes & Addons (e.g. 'quick_commerce') */
  web_theme?: string;
  business_mode: 'multi' | 'single' | string;
  guest_checkout: number;
  brand_setting: string;
  digital_product_setting: string;
  system_default_currency: number;
  currency_symbol_position: 'left' | 'right';
  decimal_point_settings: number;
  currency_list: CurrencyItem[];
  wallet_status: number;
  loyalty_point_status: number;
  cash_on_delivery: boolean;
  digital_payment: boolean;
  /** active online gateways from Admin -> Payment methods (e.g. razor_pay) */
  payment_methods?: { key_name: string; additional_datas?: { gateway_title?: string; gateway_image?: string } }[];
  /** false = customers don't choose a shipping method (same switch as the website) */
  shipping_method_selection?: boolean;
  /** Delivery charge by distance from the nearest store (Admin -> Delivery by Distance). */
  distance_delivery?: {
    status: number;
    max_km: number;
    fallback_charge: number;
  };
  free_delivery_status?: number;
  free_delivery_over_amount?: number;
  announcement?: {
    status?: string | number;
    color?: string;
    text_color?: string;
    announcement?: string;
  };
  maintenance_mode?: {
    maintenance_status: number;
    maintenance_messages?: {
      maintenance_message?: string;
      message_body?: string;
    };
  };
  base_urls: {
    product_image_url: string;
    product_thumbnail_url: string;
    brand_image_url: string;
    customer_image_url: string;
    banner_image_url: string;
    category_image_url: string;
    seller_image_url: string;
    shop_image_url: string;
    notification_image_url: string;
  };
}

export interface BannerItem {
  id: number;
  photo: string;
  photo_full_url?: ImagePath;
  banner_type: string;
  url?: string;
  resource_type?: string;
  resource_id?: number;
  /** filled by the API when resource_type is 'product' */
  product?: ProductItem | null;
}

export interface CategoryItem {
  id: number;
  name: string;
  slug: string;
  icon?: string;
  icon_full_url?: ImagePath;
  childes?: CategoryItem[];
}

export interface ProductItem {
  id: number;
  name: string;
  slug: string;
  thumbnail?: string;
  thumbnail_full_url?: ImagePath;
  unit_price: number;
  discount: number;
  discount_type: 'percent' | 'flat' | string;
  current_stock?: number;
  rating?: Array<{ average: string | number; count: number }>;
  reviews_count?: number;
  unit?: string;
  product_type?: 'physical' | 'digital' | string;
  minimum_order_qty?: number;
  /** list APIs send these decoded; some older endpoints send JSON strings */
  choice_options?: unknown[] | string | null;
  colors?: unknown[] | string | null;
}

export interface SellerItem {
  id: number;
  f_name?: string;
  l_name?: string;
  shop?: {
    id: number;
    name: string;
    slug?: string;
    image?: string;
    image_full_url?: ImagePath;
    banner_full_url?: ImagePath;
    temporary_close?: boolean;
  };
  average_rating?: number;
  review_count?: number;
}

export interface ColorOption {
  name: string;
  code: string;
}

export interface ChoiceOption {
  name: string;
  title: string;
  options: string[];
}

export interface ProductVariation {
  type: string;
  price: number;
  sku?: string;
  qty: number;
}

export interface ProductDetail extends ProductItem {
  details?: string;
  minimum_order_qty?: number;
  product_type?: 'physical' | 'digital' | string;
  images_full_url?: ImagePath[];
  colors_formatted?: ColorOption[];
  choice_options?: ChoiceOption[];
  variation?: ProductVariation[];
  average_review?: number | string;
  wish_list_count?: number;
  seller?: SellerItem;
}

