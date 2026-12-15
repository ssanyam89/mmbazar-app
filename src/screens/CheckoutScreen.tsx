import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAddress } from '../context/AddressContext';
import { useAppConfig } from '../context/AppConfigContext';
import { useCart } from '../context/CartContext';
import { RootStackParamList } from '../navigation/types';
import {
  CartItem,
  fetchCart,
  fetchCodAvailability,
  CodAvailability,
} from '../services/cartService';
import {
  applyCoupon,
  chooseShippingMethod,
  fetchShippingMethodsBySeller,
  placeCodOrder,
  ShippingMethodItem,
} from '../services/customerService';
import { formatPrice } from '../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'Checkout'>;

export const CheckoutScreen: React.FC<Props> = ({ navigation }) => {
  const { config, theme } = useAppConfig();
  const { refreshCartCount } = useCart();
  const { selectedAddress, loading: addrLoading, refreshAddresses } =
    useAddress();

  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [loadingCart, setLoadingCart] = useState(true);
  const [placing, setPlacing] = useState(false);

  const [orderNote, setOrderNote] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const [shippingMethods, setShippingMethods] = useState<ShippingMethodItem[]>([]);
  const [selectedShippingId, setSelectedShippingId] = useState<number | null>(
    null
  );
  const [cartGroupId, setCartGroupId] = useState<string>('default');
  const [cod, setCod] = useState<CodAvailability | null>(null);

  const loadCheckoutData = useCallback(async () => {
    try {
      const [items, methods, codInfo] = await Promise.all([
        fetchCart(),
        fetchShippingMethodsBySeller(0, 'admin').catch(() => []),
        fetchCodAvailability().catch(() => null),
      ]);
      setCartItems(items);
      setCod(codInfo);
      const firstGroup = (items?.[0] as { cart_group_id?: string })
        ?.cart_group_id;
      if (firstGroup) setCartGroupId(firstGroup);

      setShippingMethods(methods);
      if (methods.length > 0) {
        setSelectedShippingId((prev) => prev ?? methods[0].id);
      }
    } finally {
      setLoadingCart(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshAddresses();
      loadCheckoutData();
    }, [refreshAddresses, loadCheckoutData])
  );

  useEffect(() => {
    loadCheckoutData();
  }, [loadCheckoutData]);

  const selectedShipping = useMemo(
    () =>
      shippingMethods.find((m) => m.id === selectedShippingId) ||
      shippingMethods[0] ||
      null,
    [shippingMethods, selectedShippingId]
  );

  const bill = useMemo(() => {
    let itemTotal = 0;
    let productDiscount = 0;
    let itemShipping = 0;

    cartItems.forEach((item) => {
      const qty = Number(item.quantity || 1);
      itemTotal += Number(item.price || 0) * qty;
      productDiscount += Number(item.discount || 0) * qty;
      itemShipping += Number(item.shipping_cost || 0);
    });

    const netBeforeShipping = Math.max(
      0,
      itemTotal - productDiscount - couponDiscount
    );

    const shippingFee = selectedShipping
      ? Number(selectedShipping.cost || 0)
      : itemShipping;

    const freeThreshold = Number(config?.free_delivery_over_amount || 0);
    const isFreeDelivery =
      Number(config?.free_delivery_status || 0) === 1 &&
      freeThreshold > 0 &&
      netBeforeShipping >= freeThreshold;

    const finalShipping = isFreeDelivery ? 0 : shippingFee;
    const toPay = Math.max(0, netBeforeShipping + finalShipping);

    return {
      itemTotal,
      productDiscount,
      finalShipping,
      isFreeDelivery,
      toPay,
    };
  }, [cartItems, couponDiscount, selectedShipping, config]);

  const deliveryEta =
    selectedShipping?.duration || 'Expected Delivery: 1–3 Business Days';

  const handlePlaceOrder = async () => {
    if (!selectedAddress?.id) {
      Alert.alert(
        'Delivery Address Required',
        'Please add or select a delivery address first.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Add Address',
            onPress: () =>
              navigation.navigate('AddressManager', { selectMode: true }),
          },
        ]
      );
      return;
    }

    if (cartItems.length === 0) {
      Alert.alert('Cart Empty', 'Your cart has no items.');
      return;
    }

    try {
      setPlacing(true);
      await placeCodOrder({
        address_id: selectedAddress.id,
        order_note: orderNote.trim(),
        coupon_code: couponDiscount > 0 ? couponCode.trim() : '',
        coupon_discount: couponDiscount,
      });
      await refreshCartCount();
      Alert.alert('Order Placed!', 'Your order has been placed successfully.', [
        {
          text: 'View Orders',
          onPress: () => navigation.replace('Orders'),
        },
      ]);
    } catch (err) {
      Alert.alert(
        'Order Failed',
        err instanceof Error ? err.message : 'Could not place order'
      );
    } finally {
      setPlacing(false);
    }
  };

  const isLoading = addrLoading && loadingCart;

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: theme.background }]}
      edges={['top', 'bottom']}
    >
      <View
        style={[
          styles.topBar,
          { backgroundColor: theme.surface, borderBottomColor: theme.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.topTitle, { color: theme.text }]}>Checkout</Text>
        <View style={styles.backBtn} />
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.scroll}>
            {/* Delivery Expectation Banner */}
            <View
              style={[
                styles.etaBanner,
                {
                  backgroundColor: theme.primaryLight,
                  borderRadius: theme.cardRadius,
                },
              ]}
            >
              <Ionicons name="flash" size={18} color={theme.primary} />
              <Text style={[styles.etaText, { color: theme.primary }]}>
                {deliveryEta}
              </Text>
            </View>

            {/* Delivery Address Card */}
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Delivering To
              </Text>
              <TouchableOpacity
                onPress={() =>
                  navigation.navigate('AddressManager', { selectMode: true })
                }
              >
                <Text style={{ color: theme.primary, fontWeight: '700' }}>
                  {selectedAddress ? 'Change' : '+ Add Address'}
                </Text>
              </TouchableOpacity>
            </View>

            {selectedAddress ? (
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.primary,
                    borderWidth: 1.5,
                    borderRadius: theme.cardRadius,
                  },
                ]}
              >
                <View style={styles.addrRow}>
                  <Ionicons
                    name="location"
                    size={20}
                    color={theme.primary}
                  />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.addrName, { color: theme.text }]}>
                      {selectedAddress.contact_person_name} (
                      {String(selectedAddress.address_type || 'home').toUpperCase()})
                    </Text>
                    <Text style={{ fontSize: 12, color: theme.textMuted }}>
                      {selectedAddress.address},{' '}
                      {selectedAddress.village ? `${selectedAddress.village}, ` : ''}
                      {selectedAddress.city} -{' '}
                      {selectedAddress.zip}, {selectedAddress.country}
                    </Text>
                    <Text style={{ fontSize: 12, color: theme.textMuted }}>
                      Phone: {selectedAddress.phone}
                    </Text>
                  </View>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                onPress={() =>
                  navigation.navigate('AddressManager', { selectMode: true })
                }
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderStyle: 'dashed',
                    borderRadius: theme.cardRadius,
                    alignItems: 'center',
                  },
                ]}
              >
                <Ionicons
                  name="add-circle-outline"
                  size={24}
                  color={theme.primary}
                />
                <Text style={{ color: theme.primary, fontWeight: '700' }}>
                  Add a Delivery Address
                </Text>
              </TouchableOpacity>
            )}

            {/* Shipping Method */}
            {shippingMethods.length > 0 ? (
              <>
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  Shipping Method
                </Text>
                {shippingMethods.map((method) => {
                  const selected = method.id === selectedShipping?.id;
                  return (
                    <TouchableOpacity
                      key={method.id}
                      onPress={async () => {
                        setSelectedShippingId(method.id);
                        try {
                          await chooseShippingMethod({
                            id: method.id,
                            cart_group_id: cartGroupId,
                          });
                        } catch {
                          // Keep local selection
                        }
                      }}
                      style={[
                        styles.card,
                        {
                          backgroundColor: theme.surface,
                          borderColor: selected ? theme.primary : theme.border,
                          borderWidth: selected ? 2 : 1,
                          borderRadius: theme.cardRadius,
                        },
                      ]}
                    >
                      <View style={styles.addrRow}>
                        <Ionicons
                          name={
                            selected ? 'radio-button-on' : 'radio-button-off'
                          }
                          size={20}
                          color={selected ? theme.primary : theme.textMuted}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.addrName, { color: theme.text }]}>
                            {method.title}
                          </Text>
                          {method.duration ? (
                            <Text
                              style={{ fontSize: 12, color: theme.textMuted }}
                            >
                              Est. Delivery: {method.duration}
                            </Text>
                          ) : null}
                        </View>
                        <Text
                          style={{
                            color: theme.primary,
                            fontWeight: '700',
                            fontSize: 14,
                          }}
                        >
                          {formatPrice(Number(method.cost || 0), config)}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </>
            ) : null}

            {/* Coupon Code */}
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Apply Coupon
            </Text>
            <View style={styles.row}>
              <TextInput
                value={couponCode}
                onChangeText={setCouponCode}
                placeholder="Enter promo code"
                placeholderTextColor={theme.textMuted}
                autoCapitalize="characters"
                style={[
                  styles.input,
                  {
                    flex: 1,
                    backgroundColor: theme.surface,
                    color: theme.text,
                    borderColor: theme.border,
                  },
                ]}
              />
              <TouchableOpacity
                disabled={applyingCoupon || !couponCode.trim()}
                onPress={async () => {
                  try {
                    setApplyingCoupon(true);
                    const res = await applyCoupon(couponCode);
                    const disc = Number(res?.coupon_discount || 0);
                    setCouponDiscount(disc);
                    Alert.alert(
                      'Coupon Applied',
                      `Savings: ${formatPrice(disc, config)}`
                    );
                  } catch (err) {
                    setCouponDiscount(0);
                    Alert.alert(
                      'Invalid Coupon',
                      err instanceof Error
                        ? err.message
                        : 'Could not apply coupon'
                    );
                  } finally {
                    setApplyingCoupon(false);
                  }
                }}
                style={[
                  styles.applyBtn,
                  {
                    backgroundColor: theme.primary,
                    borderRadius: theme.cardRadius,
                  },
                ]}
              >
                <Text style={styles.btnText}>
                  {applyingCoupon ? '...' : 'Apply'}
                </Text>
              </TouchableOpacity>
            </View>

            {/* Bill Details (Blinkit/Zepto style) */}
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
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                Bill Details ({cartItems.length} items)
              </Text>
              <View style={styles.billRow}>
                <Text style={{ color: theme.textMuted, fontSize: 13 }}>
                  Item Total
                </Text>
                <Text style={{ color: theme.text, fontWeight: '600' }}>
                  {formatPrice(bill.itemTotal, config)}
                </Text>
              </View>
              {bill.productDiscount > 0 ? (
                <View style={styles.billRow}>
                  <Text style={{ color: theme.textMuted, fontSize: 13 }}>
                    Product Discount
                  </Text>
                  <Text style={{ color: '#16A34A', fontWeight: '600' }}>
                    -{formatPrice(bill.productDiscount, config)}
                  </Text>
                </View>
              ) : null}
              {couponDiscount > 0 ? (
                <View style={styles.billRow}>
                  <Text style={{ color: theme.textMuted, fontSize: 13 }}>
                    Coupon Discount
                  </Text>
                  <Text style={{ color: '#16A34A', fontWeight: '600' }}>
                    -{formatPrice(couponDiscount, config)}
                  </Text>
                </View>
              ) : null}
              <View style={styles.billRow}>
                <Text style={{ color: theme.textMuted, fontSize: 13 }}>
                  Delivery Charge
                </Text>
                <Text
                  style={{
                    color: bill.isFreeDelivery ? '#16A34A' : theme.text,
                    fontWeight: '600',
                  }}
                >
                  {bill.isFreeDelivery || bill.finalShipping === 0
                    ? 'FREE'
                    : formatPrice(bill.finalShipping, config)}
                </Text>
              </View>
              <View
                style={[styles.billDivider, { borderTopColor: theme.border }]}
              />
              <View style={styles.billRow}>
                <Text
                  style={{
                    color: theme.text,
                    fontSize: 15,
                    fontWeight: '800',
                  }}
                >
                  To Pay
                </Text>
                <Text
                  style={{
                    color: theme.primary,
                    fontSize: 17,
                    fontWeight: '800',
                  }}
                >
                  {formatPrice(bill.toPay, config)}
                </Text>
              </View>
            </View>

            {/* Payment Method */}
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Payment Method
            </Text>
            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.primary,
                  borderWidth: 1.5,
                  borderRadius: theme.cardRadius,
                },
              ]}
            >
              <View style={styles.addrRow}>
                <Ionicons
                  name="cash-outline"
                  size={20}
                  color={theme.primary}
                />
                <Text style={[styles.addrName, { color: theme.text }]}>
                  Cash on Delivery (Pay on delivery)
                </Text>
              </View>
              {cod && !cod.cod_available && (
                <Text style={{ fontSize: 12, color: '#B45309', marginTop: 6 }}>
                  {cod.message ||
                    'Cash on Delivery is not available for some items in your cart.'}
                  {'\n'}Please remove those items to place the order.
                </Text>
              )}
            </View>

            {/* Order Note */}
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Delivery Instructions (Optional)
            </Text>
            <TextInput
              value={orderNote}
              onChangeText={setOrderNote}
              placeholder="Ring doorbell, leave at gate, etc."
              placeholderTextColor={theme.textMuted}
              multiline
              style={[
                styles.noteInput,
                {
                  backgroundColor: theme.surface,
                  color: theme.text,
                  borderColor: theme.border,
                  borderRadius: theme.cardRadius,
                },
              ]}
            />
          </ScrollView>

          <View
            style={[
              styles.bottomBar,
              {
                backgroundColor: theme.surface,
                borderTopColor: theme.border,
              },
            ]}
          >
            <View>
              <Text style={{ fontSize: 11, color: theme.textMuted }}>
                To Pay
              </Text>
              <Text
                style={{
                  fontSize: 17,
                  fontWeight: '800',
                  color: theme.primary,
                }}
              >
                {formatPrice(bill.toPay, config)}
              </Text>
            </View>
            <TouchableOpacity
              disabled={placing || (cod !== null && !cod.cod_available)}
              onPress={handlePlaceOrder}
              style={[
                styles.placeBtn,
                {
                  backgroundColor: theme.primary,
                  borderRadius: theme.cardRadius,
                  opacity: cod !== null && !cod.cod_available ? 0.5 : 1,
                },
              ]}
            >
              {placing ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.btnText}>Place Order</Text>
              )}
            </TouchableOpacity>
          </View>
        </>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    padding: 14,
    gap: 12,
  },
  etaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  etaText: {
    fontSize: 13,
    fontWeight: '700',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  card: {
    padding: 14,
    borderWidth: 1,
    gap: 8,
  },
  addrRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  addrName: {
    fontSize: 14,
    fontWeight: '700',
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  applyBtn: {
    height: 44,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  billDivider: {
    borderTopWidth: 1,
    marginVertical: 4,
  },
  noteInput: {
    minHeight: 68,
    borderWidth: 1,
    padding: 12,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    gap: 16,
  },
  placeBtn: {
    flex: 1,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
