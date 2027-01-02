import { NavigatorScreenParams } from '@react-navigation/native';
import { ProductItem } from '../types/config';

export type TabParamList = {
  Home: undefined;
  Categories: undefined;
  Cart: undefined;
  Wishlist: undefined;
  Account: undefined;
};

export type ProductListMode =
  | 'search'
  | 'category'
  | 'featured'
  | 'latest'
  | 'best_sellings'
  | 'top_rated'
  | 'featured_deals';

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<TabParamList> | undefined;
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
    paymentMethod?: string;
    paymentStatus?: string;
    orderAmount?: number;
  };
  ProfileEdit: undefined;
  Auth:
    | {
        initialMode?: 'login' | 'register';
      }
    | undefined;
};
