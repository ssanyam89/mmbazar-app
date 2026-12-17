import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  CartItem,
  fetchCart,
  removeFromCart,
  updateCartQuantity,
} from '../services/cartService';
import { addToCart } from '../services/productService';
import { ProductItem } from '../types/config';
import { getDiscountedPrice } from '../utils/format';
import { readCache, writeCache } from '../utils/cache';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

/** One line per product without variants: what the ADD / − + buttons need. */
export interface CartLine {
  key: number | null; // cart row id on the server (null while the first add is in flight)
  qty: number;
  unitPrice: number;
}

interface CartContextValue {
  cartCount: number;
  cartTotal: number;
  items: CartItem[];
  /** product id -> quantity in cart (only products added without a variant) */
  lines: Record<number, CartLine>;
  refreshCartCount: () => Promise<void>;
  /** ADD button: adds the minimum order quantity */
  addProduct: (product: ProductItem) => Promise<void>;
  /** + / − buttons; quantity 0 removes the item */
  setProductQty: (productId: number, qty: number) => Promise<void>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

function buildLines(items: CartItem[]): Record<number, CartLine> {
  const map: Record<number, CartLine> = {};
  items.forEach((item) => {
    if (item.variant) return; // variant rows are changed on the cart screen
    map[item.product_id] = {
      key: item.id,
      qty: Number(item.quantity || 0),
      unitPrice: Number(item.price || 0) - Number(item.discount || 0),
    };
  });
  return map;
}

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<CartItem[]>([]);
  // optimistic quantities shown on the buttons while the server catches up
  const [lines, setLines] = useState<Record<number, CartLine>>({});
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef(0);

  const applyServerItems = useCallback((list: CartItem[]) => {
    setItems(list);
    setLines(buildLines(list));
    writeCache('cart', list);
  }, []);

  const refreshCartCount = useCallback(async () => {
    try {
      const list = await fetchCart();
      // don't overwrite quantities the user is still tapping
      if (pending.current === 0) applyServerItems(list);
    } catch {
      // keep what we have; the next refresh will fix it
    }
  }, [applyServerItems]);

  // show the last cart instantly, then load the real one
  useEffect(() => {
    let alive = true;
    readCache<CartItem[]>('cart').then((cached) => {
      if (alive && cached && Array.isArray(cached)) {
        setItems((cur) => (cur.length ? cur : cached));
        setLines((cur) => (Object.keys(cur).length ? cur : buildLines(cached)));
      }
    });
    refreshCartCount();
    return () => {
      alive = false;
    };
  }, [refreshCartCount, token]);

  const scheduleSync = useCallback(() => {
    if (syncTimer.current) clearTimeout(syncTimer.current);
    syncTimer.current = setTimeout(() => {
      if (pending.current === 0) refreshCartCount();
    }, 600);
  }, [refreshCartCount]);

  // server calls run one after another so fast taps can't arrive out of order
  const queue = useRef<Promise<void>>(Promise.resolve());

  const run = useCallback(
    (task: () => Promise<unknown>) => {
      pending.current += 1;
      const next = queue.current.then(async () => {
        try {
          await task();
          pending.current -= 1;
          scheduleSync();
        } catch (err) {
          pending.current -= 1;
          showToast({ type: 'error', message: err instanceof Error ? err.message : 'Could not update the cart' });
          await refreshCartCount(); // put the real quantities back
        }
      });
      queue.current = next;
      return next;
    },
    [refreshCartCount, scheduleSync, showToast]
  );

  const addProduct = useCallback(
    async (product: ProductItem) => {
      const qty = Math.max(1, Number(product.minimum_order_qty || 1));
      setLines((cur) => ({
        ...cur,
        [product.id]: { key: cur[product.id]?.key ?? null, qty, unitPrice: getDiscountedPrice(product) },
      }));
      await run(async () => {
        const res = await addToCart({ id: product.id, quantity: qty });
        if (res && res.status === 0) {
          throw new Error(res.message || 'Could not add to cart');
        }
        if (res?.in_cart_key) {
          const key = Number(res.in_cart_key);
          setLines((cur) => (cur[product.id] ? { ...cur, [product.id]: { ...cur[product.id], key } } : cur));
        }
      });
    },
    [run]
  );

  const setProductQty = useCallback(
    async (productId: number, qty: number) => {
      const line = lines[productId];
      if (!line) return;
      setLines((cur) => {
        const next = { ...cur };
        if (qty <= 0) delete next[productId];
        else next[productId] = { ...cur[productId], qty };
        return next;
      });
      await run(async () => {
        let key = line.key;
        if (key === null) {
          // first add still in flight: read the key from the server
          const list = await fetchCart();
          key = list.find((i) => i.product_id === productId && !i.variant)?.id ?? null;
          if (key === null) return;
        }
        if (qty <= 0) await removeFromCart(key);
        else await updateCartQuantity(key, qty);
      });
    },
    [lines, run]
  );

  const value = useMemo<CartContextValue>(() => {
    // count and total follow the buttons instantly; variant rows come from the server list
    const variantItems = items.filter((i) => i.variant);
    let count = 0;
    let total = 0;
    Object.values(lines).forEach((l) => {
      count += l.qty;
      total += l.qty * l.unitPrice;
    });
    variantItems.forEach((i) => {
      const q = Number(i.quantity || 0);
      count += q;
      total += q * (Number(i.price || 0) - Number(i.discount || 0));
    });
    return {
      cartCount: count,
      cartTotal: total,
      items,
      lines,
      refreshCartCount,
      addProduct,
      setProductQty,
    };
  }, [items, lines, refreshCartCount, addProduct, setProductQty]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used inside CartProvider');
  }
  return ctx;
}
