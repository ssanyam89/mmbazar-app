import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppConfig } from '../context/AppConfigContext';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { RootStackParamList } from '../navigation/types';
import {
  CartItem,
  fetchCart,
  removeFromCart,
  updateCartQuantity,
} from '../services/cartService';
import { formatPrice, resolveImageUrl } from '../utils/format';
import { getFreeDeliveryNudge } from '../utils/freeDelivery';
import { addToCart } from '../services/productService';
import { FadeInView, PressableScale, usePop } from '../components/anim';
import { Animated } from 'react-native';

/** Quantity number that bounces when it changes. */
const PopText: React.FC<{ value: number | string; style: object }> = ({ value, style }) => {
  const scale = usePop(value, 1.3);
  return <Animated.Text style={[style, { transform: [{ scale }] }]}>{value}</Animated.Text>;
};

export const CartScreen: React.FC = () => {
  const { config, theme } = useAppConfig();
  const { showToast } = useToast();
  const { isLoggedIn } = useAuth();
  const { refreshCartCount } = useCart();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [items, setItems] = useState<CartItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadCart = useCallback(async () => {
    try {
      const list = await fetchCart();
      setItems(list);
      refreshCartCount();
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadCart();
    }, [loadCart])
  );

  // Blinkit-style: quantity changes and removals happen instantly, no pop-ups
  const removeItem = async (item: CartItem) => {
    setItems((prev) => prev.filter((i) => i.id !== item.id));
    try {
      setBusyId(item.id);
      await removeFromCart(item.id);
      showToast({
        type: 'info',
        message: 'Removed from cart',
        // items without size/colour can be put back with one tap
        ...(item.variant
          ? {}
          : {
              actionLabel: 'Undo',
              onAction: async () => {
                try {
                  await addToCart({ id: item.product_id, quantity: Number(item.quantity || 1) });
                } finally {
                  loadCart();
                }
              },
            }),
      });
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Could not remove item' });
    } finally {
      setBusyId(null);
      loadCart();
    }
  };

  const handleQtyChange = async (item: CartItem, nextQty: number) => {
    if (nextQty < 1) {
      await removeItem(item);
      return;
    }
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, quantity: nextQty } : i)));
    try {
      setBusyId(item.id);
      await updateCartQuantity(item.id, nextQty);
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Could not update quantity' });
    } finally {
      setBusyId(null);
      loadCart();
    }
  };

  const handleRemove = (item: CartItem) => {
    removeItem(item);
  };

  const summary = useMemo(() => {
    let subtotal = 0;
    let totalDiscount = 0;
    items.forEach((item) => {
      const qty = Number(item.quantity || 1);
      subtotal += Number(item.price || 0) * qty;
      totalDiscount += Number(item.discount || 0) * qty;
    });
    const total = Math.max(0, subtotal - totalDiscount);
    return {
      subtotal,
      totalDiscount,
      total,
      freeNudge: items.length ? getFreeDeliveryNudge(config, total) : null,
    };
  }, [items, config]);

  const handleCheckout = () => {
    if (!isLoggedIn && Number(config?.guest_checkout || 0) === 0) {
      Alert.alert('Sign In Required', 'Please sign in to proceed to checkout.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign In', onPress: () => navigation.navigate('Auth') },
      ]);
      return;
    }
    navigation.navigate('Checkout');
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: theme.background }]}
      edges={['top']}
    >
      <View
        style={[
          styles.header,
          { backgroundColor: theme.surface, borderBottomColor: theme.border },
        ]}
      >
        <Text style={[styles.headerTitle, { color: theme.text }]}>
          Shopping Cart ({items.length})
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="cart-outline" size={56} color={theme.textMuted} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            Your cart is empty
          </Text>
          <Text style={[styles.emptySub, { color: theme.textMuted }]}>
            Add products from Home to see them here.
          </Text>
        </View>
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={(item) => String(item.id)}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  loadCart();
                }}
                tintColor={theme.primary}
              />
            }
            contentContainerStyle={styles.list}
            renderItem={({ item, index }) => {
              const imgUri = resolveImageUrl(
                item.thumbnail_full_url,
                config?.base_urls?.product_thumbnail_url,
                item.thumbnail
              );
              const unitNet = Math.max(
                0,
                Number(item.price || 0) - Number(item.discount || 0)
              );

              return (
                <FadeInView delay={Math.min(index, 6) * 50}>
                <View
                  style={[
                    styles.card,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      borderRadius: theme.cardRadius,
                    },
                  ]}
                >
                  <View style={styles.thumbWrap}>
                    {imgUri ? (
                      <Image
                        source={{ uri: imgUri }}
                        style={styles.thumb}
                        contentFit="cover"
                      />
                    ) : (
                      <Ionicons
                        name="image-outline"
                        size={24}
                        color={theme.textMuted}
                      />
                    )}
                  </View>

                  <View style={styles.infoCol}>
                    <Text
                      style={[styles.itemName, { color: theme.text }]}
                      numberOfLines={2}
                    >
                      {item.name}
                    </Text>
                    {item.variant ? (
                      <Text
                        style={[styles.variantText, { color: theme.textMuted }]}
                      >
                        Variant: {item.variant}
                      </Text>
                    ) : null}
                    <Text style={[styles.priceText, { color: theme.primary }]}>
                      {formatPrice(unitNet, config)}
                    </Text>

                    <View style={styles.actionsRow}>
                      <View
                        style={[
                          styles.stepper,
                          { borderColor: theme.border },
                        ]}
                      >
                        <TouchableOpacity
                          disabled={busyId === item.id}
                          onPress={() =>
                            handleQtyChange(item, item.quantity - 1)
                          }
                          style={styles.stepBtn}
                          accessibilityLabel={item.quantity <= 1 ? 'Remove item' : 'Decrease quantity'}
                        >
                          <Ionicons
                            name={item.quantity <= 1 ? 'trash-outline' : 'remove'}
                            size={16}
                            color={item.quantity <= 1 ? '#DC2626' : theme.text}
                          />
                        </TouchableOpacity>
                        <PopText value={item.quantity} style={[styles.qtyText, { color: theme.text }]} />
                        <TouchableOpacity
                          disabled={busyId === item.id}
                          onPress={() =>
                            handleQtyChange(item, item.quantity + 1)
                          }
                          style={styles.stepBtn}
                        >
                          <Ionicons name="add" size={16} color={theme.text} />
                        </TouchableOpacity>
                      </View>

                      <TouchableOpacity
                        disabled={busyId === item.id}
                        onPress={() => handleRemove(item)}
                        style={styles.deleteBtn}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={18}
                          color="#DC2626"
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
                </FadeInView>
              );
            }}
          />

          <View
            style={[
              styles.summaryBar,
              {
                backgroundColor: theme.surface,
                borderTopColor: theme.border,
              },
            ]}
          >
            <View style={styles.summaryRow}>
              <Text style={{ color: theme.textMuted, fontSize: 13 }}>
                Subtotal
              </Text>
              <Text style={{ color: theme.text, fontWeight: '600' }}>
                {formatPrice(summary.subtotal, config)}
              </Text>
            </View>
            {summary.totalDiscount > 0 ? (
              <View style={styles.summaryRow}>
                <Text style={{ color: theme.textMuted, fontSize: 13 }}>
                  Discount
                </Text>
                <Text style={{ color: '#16A34A', fontWeight: '600' }}>
                  -{formatPrice(summary.totalDiscount, config)}
                </Text>
              </View>
            ) : null}
            {summary.freeNudge ? (
              <View style={styles.freeBox}>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '600',
                    color: summary.freeNudge.reached ? '#15803D' : '#C2410C',
                  }}
                >
                  {summary.freeNudge.reached
                    ? 'Yay! You get FREE delivery'
                    : `Shop for ${formatPrice(summary.freeNudge.need, config)} more to get FREE delivery`}
                </Text>
                <View style={[styles.freeTrack, { backgroundColor: theme.border }]}>
                  <View
                    style={[
                      styles.freeFill,
                      {
                        backgroundColor: summary.freeNudge.reached ? '#16A34A' : '#F97316',
                        width: `${Math.min(100, Math.round((summary.total / summary.freeNudge.threshold) * 100))}%`,
                      },
                    ]}
                  />
                </View>
              </View>
            ) : null}
            <View style={styles.summaryRow}>
              <Text
                style={{ color: theme.text, fontSize: 15, fontWeight: '700' }}
              >
                Total
              </Text>
              <Text
                style={{
                  color: theme.primary,
                  fontSize: 17,
                  fontWeight: '800',
                }}
              >
                {formatPrice(summary.total, config)}
              </Text>
            </View>

            <PressableScale
              scaleTo={0.96}
              onPress={handleCheckout}
              style={[
                styles.checkoutBtn,
                {
                  backgroundColor: theme.primary,
                  borderRadius: theme.cardRadius,
                },
              ]}
            >
              <Text style={styles.checkoutText}>Proceed to Checkout</Text>
            </PressableScale>
          </View>
        </>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  freeBox: { gap: 6, paddingVertical: 2 },
  freeTrack: { height: 4, borderRadius: 2, overflow: 'hidden' },
  freeFill: { height: 4, borderRadius: 2 },
  safe: { flex: 1 },
  header: {
    height: 52,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
  },
  list: {
    padding: 12,
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    padding: 12,
    borderWidth: 1,
    gap: 12,
  },
  thumbWrap: {
    width: 82,
    height: 82,
    borderRadius: 8,
    backgroundColor: '#F1F3F5',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  infoCol: {
    flex: 1,
    gap: 4,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '600',
  },
  variantText: {
    fontSize: 12,
  },
  priceText: {
    fontSize: 15,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 6,
  },
  stepBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  qtyText: {
    paddingHorizontal: 10,
    fontSize: 13,
    fontWeight: '700',
  },
  deleteBtn: {
    padding: 6,
  },
  summaryBar: {
    padding: 16,
    borderTopWidth: 1,
    gap: 8,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  checkoutBtn: {
    marginTop: 6,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkoutText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
