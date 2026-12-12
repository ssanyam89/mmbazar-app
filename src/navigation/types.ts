import { ProductItem } from '../types/config';

export type ProductListMode =
  | 'search'
  | 'category'
  | 'featured'
  | 'latest'
  | 'best_sellings'
  | 'top_rated'
  | 'featured_deals';

export type RootStackParamList = {
  MainTabs: undefined;
  ProductDetails: {
    slug: string;
    initialProduct?: ProductItem;
  };
  ProductList: {
    title: string;
    mode: ProductListMode;
    categoryId?: number;
    initialQuery?: string;
  };
  Checkout: undefined;
  AddressManager: {
    selectMode?: boolean;
  } | undefined;
  Orders: undefined;
  OrderDetails: {
    orderId: number;
    orderStatus?: string;
  };
  ProfileEdit: undefined;
  Auth:
    | {
        initialMode?: 'login' | 'register';
      }
    | undefined;
};
