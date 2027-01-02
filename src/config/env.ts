export const API_BASE_URL = 'https://mmbazar.co.in';
export const API_V1_URL = `${API_BASE_URL}/api/v1`;

/**
 * Google sign-in. Paste the *Web* OAuth client ID from Google Cloud Console here
 * (looks like 1234567890-abc123.apps.googleusercontent.com). Empty = button hidden.
 * Can be changed later with an OTA update (no new build needed).
 */
export const GOOGLE_AUTH = {
  webClientId: '964827204155-3k9i3karqugamc5e6r6dc1bcvuuk80j3.apps.googleusercontent.com',
};

export const ENDPOINTS = {
  CONFIG: '/config',
  BANNERS: '/banners',
  CATEGORIES: '/categories',
  CATEGORY_PRODUCTS: (id: number | string) => `/categories/products/${id}`,
  BRANDS: '/brands',
  FLASH_DEALS: '/flash-deals',
  FLASH_DEAL_PRODUCTS: (id: number | string) => `/flash-deals/products/${id}`,
  FEATURED_DEALS: '/deals/featured',
  DEAL_OF_THE_DAY: '/dealsoftheday/deal-of-the-day',
  PRODUCTS_LATEST: '/products/latest',
  PRODUCTS_NEW_ARRIVAL: '/products/new-arrival',
  PRODUCTS_FEATURED: '/products/featured',
  PRODUCTS_TOP_RATED: '/products/top-rated',
  PRODUCTS_BEST_SELLINGS: '/products/best-sellings',
  PRODUCTS_HOME_CATEGORIES: '/products/home-categories',
  PRODUCTS_SEARCH: '/products/search',
  PRODUCT_DETAILS: (slug: string) => `/products/details/${slug}`,
  PRODUCT_REVIEWS: (id: number | string) => `/products/reviews/${id}`,
  RELATED_PRODUCTS: (id: number | string) => `/products/related-products/${id}`,
  TOP_SELLERS: '/seller/list/top',
  ALL_SELLERS: '/seller/all',
  CART: '/cart',
  CART_ADD: '/cart/add',
  CART_UPDATE: '/cart/update',
  CART_REMOVE: '/cart/remove',
  CART_COD_AVAILABILITY: '/cart/cod-availability',
  AUTH_LOGIN: '/auth/login',
  AUTH_REGISTER: '/auth/register',
  AUTH_LOGOUT: '/auth/logout',
  AUTH_CHECK_EMAIL: '/auth/check-email',
  AUTH_VERIFY_EMAIL: '/auth/verify-email',
  AUTH_FORGOT_PASSWORD: '/auth/forgot-password',
  AUTH_SOCIAL_LOGIN: '/auth/social-customer-login',
  AUTH_SOCIAL_REGISTER: '/auth/registration-with-social-media',
  CUSTOMER_INFO: '/customer/info',
  ACCOUNT_DELETE: '/customer/account-delete',
  CUSTOMER_UPDATE_PROFILE: '/customer/update-profile',
  WISHLIST: '/customer/wish-list',
  WISHLIST_ADD: '/customer/wish-list/add',
  WISHLIST_REMOVE: '/customer/wish-list/remove',
  ADDRESS_LIST: '/customer/address/list',
  ADDRESS_ADD: '/customer/address/add',
  ADDRESS_UPDATE: '/customer/address/update',
  ADDRESS_DELETE: '/customer/address',
  SHIPPING_BY_SELLER: (id: number | string, sellerIs: string) =>
    `/shipping-method/by-seller/${id}/${sellerIs}`,
  SHIPPING_CHOOSE: '/shipping-method/choose-for-order',
  SHIPPING_CHOSEN: '/shipping-method/chosen',
  ORDER_PLACE: '/customer/order/place',
  DIGITAL_PAYMENT: '/digital-payment',
  DIGITAL_PAYMENT_STATUS: '/digital-payment-status',
  DELIVERY_QUOTE: '/delivery-quote',
  DELIVERY_CHARGE: '/customer/delivery-charge',
  ORDER_LIST: '/customer/order/list',
  ORDER_DETAILS: '/customer/order/details',
  ORDER_CANCEL: '/order/cancel-order',
  ORDER_PAY_ONLINE: '/customer/order/pay-online',
  ORDER_RETURN_INFO: '/customer/order/refund',
  ORDER_RETURN_STORE: '/customer/order/refund-store',
  COUPON_APPLY: '/coupon/apply',
} as const;
