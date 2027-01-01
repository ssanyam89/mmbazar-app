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
import * as WebBrowser from 'expo-web-browser';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAddress } from '../context/AddressContext';
import { useAuth } from '../context/AuthContext';
import { useAppConfig } from '../context/AppConfigContext';
import { useToast } from '../context/ToastContext';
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
  DeliveryQuote,
  fetchDeliveryCharge,
  fetchShippingMethodsBySeller,
  PAYMENT_RETURN_URL,
  placeCodOrder,
  ShippingMethodItem,
  startOnlinePayment,
  paymentIdFromLink,
  isPaymentCompleted,
  updateAddress,
} from '../services/customerService';
import { formatPrice } from '../utils/format';
import { OrderSuccessOverlay } from '../components/OrderSuccessOverlay';
import { PressableScale } from '../components/anim';
import { getFreeDeliveryNudge } from '../utils/freeDelivery';
import { DELIVERY } from '../config/delivery';
import { getCurrentCoords, requestLocationPermission } from '../utils/location';

type Props = NativeStackScreenProps<RootStackParamList, 'Checkout'>;

export const CheckoutScreen: React.FC<Props> = ({ navigation }) => {
  const { config, theme } = useAppConfig();
  const { showToast } = useToast();
  const { refreshCartCount } = useCart();
  const { isLoggedIn, user } = useAuth();

  // Shipping-method choice follows the website switch (config.shipping_method_selection).
  const shippingChoiceOn = !!config?.shipping_method_selection;
  // Online gateways switched on in Admin -> Payment methods (Razorpay etc.)
  const onlineGateway =
    config?.digital_payment && config?.payment_methods?.length ? config.payment_methods[0] : null;
  const codOn = config?.cash_on_delivery !== false;
  const [paymentMode, setPaymentMode] = useState<'cod' | 'online'>('cod');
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
        shippingChoiceOn
          ? fetchShippingMethodsBySeller(0, 'admin').catch(() => [])
          : Promise.resolve([] as ShippingMethodItem[]),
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
  }, [shippingChoiceOn]);

  useFocusEffect(
    useCallback(() => {
      refreshAddresses();
      loadCheckoutData();
    }, [refreshAddresses, loadCheckoutData])
  );

  useEffect(() => {
    loadCheckoutData();
  }, [loadCheckoutData]);

  useEffect(() => {
    const codUsable = codOn && !(cod && !cod.cod_available);
    if (!codUsable && onlineGateway) setPaymentMode('online');
  }, [codOn, cod, onlineGateway]);

  // Delivery charge by distance from the nearest store (server decides the amount)
  const distanceOn = Number(config?.distance_delivery?.status || 0) === 1;
  const [deliveryQuote, setDeliveryQuote] = useState<DeliveryQuote | null>(null);
  const selectedAddressKey = selectedAddress
    ? `${selectedAddress.id}:${selectedAddress.latitude ?? ''}:${selectedAddress.longitude ?? ''}`
    : '';
  useEffect(() => {
    let alive = true;
    if (!distanceOn || !selectedAddress?.id) {
      setDeliveryQuote(null);
      return;
    }
    fetchDeliveryCharge(selectedAddress.id)
      .then((q) => alive && setDeliveryQuote(q))
      .catch(() => alive && setDeliveryQuote(null));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [distanceOn, selectedAddressKey]);
  const outOfRange = distanceOn && deliveryQuote?.enabled === true && !deliveryQuote.deliverable;

  // Address saved without a location: add the phone's current location to it right here
  const [locatingAddress, setLocatingAddress] = useState(false);
  const addLocationToAddress = async () => {
    if (!selectedAddress) return;
    try {
      setLocatingAddress(true);
      const permission = await requestLocationPermission();
      if (!permission.granted) {
        showToast({ type: 'error', message: 'Location permission is off. Allow it in Settings to get the exact delivery charge.' });
        return;
      }
      const point = await getCurrentCoords({ maxAgeMs: 0 });
      if (!point) {
        showToast({ type: 'error', message: 'Could not get your location. Please turn on GPS and try again.' });
        return;
      }
      await updateAddress({
        id: selectedAddress.id,
        contact_person_name: selectedAddress.contact_person_name,
        address_type: selectedAddress.address_type,
        address: selectedAddress.address,
        village: selectedAddress.village ?? '',
        city: selectedAddress.city,
        zip: selectedAddress.zip,
        country: selectedAddress.country,
        phone: selectedAddress.phone,
        latitude: point.lat.toFixed(7),
        longitude: point.lng.toFixed(7),
        is_billing: selectedAddress.is_billing ?? 0,
      });
      await refreshAddresses();
      showToast({ type: 'success', message: 'Location added. Delivery charge updated.' });
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Could not add the location' });
    } finally {
      setLocatingAddress(false);
    }
  };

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

    const hasPhysical = cartItems.some((item) => item.product_type !== 'digital');
    const shippingFee =
      distanceOn && deliveryQuote?.enabled
        ? hasPhysical
          ? Number(deliveryQuote.charge || 0)
          : 0
        : selectedShipping
          ? Number(selectedShipping.cost || 0)
          : itemShipping;

    // Free delivery over an amount (admin setting) — same basis as the server: items after product discount
    const freeNudge = hasPhysical ? getFreeDeliveryNudge(config, itemTotal - productDiscount) : null;
    const isFreeDelivery = !!freeNudge?.reached;

    // Distance delivery: no address chosen yet (or still loading) = charge not known yet, never "FREE"
    const shippingPending = distanceOn && hasPhysical && !isFreeDelivery && !deliveryQuote?.enabled;

    const finalShipping = isFreeDelivery || shippingPending ? 0 : shippingFee;
    const toPay = Math.max(0, netBeforeShipping + finalShipping);

    return {
      itemTotal,
      productDiscount,
      finalShipping,
      isFreeDelivery,
      shippingPending,
      freeNudge,
      toPay,
    };
  }, [cartItems, couponDiscount, selectedShipping, config, distanceOn, deliveryQuote]);

  const deliveryEta =
    selectedShipping?.duration || DELIVERY.checkoutBanner;

  // "Order placed!" celebration; when it closes we go to My Orders
  const [celebrate, setCelebrate] = useState<string | null>(null);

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
      showToast({ type: 'error', message: 'Your cart has no items.' });
      return;
    }

    if (outOfRange) {
      showToast({ type: 'error', message: deliveryQuote?.message || 'We do not deliver to this address yet.' });
      return;
    }

    if (paymentMode === 'online' && onlineGateway) {
      try {
        setPlacing(true);
        const link = await startOnlinePayment({
          paymentMethod: onlineGateway.key_name,
          customerId: user?.id ?? 0,
          isGuest: !isLoggedIn,
          address_id: selectedAddress.id,
          order_note: orderNote.trim(),
          coupon_code: couponDiscount > 0 ? couponCode.trim() : '',
          coupon_discount: couponDiscount,
        });
        // Razorpay page opens in an in-app browser and comes back to the app when done
        const result = await WebBrowser.openAuthSessionAsync(link, PAYMENT_RETURN_URL);
        let paid = result.type === 'success' && /flag=success/.test(result.url);
        if (!paid && result.type !== 'success') {
          // the customer closed the browser: the payment may still have gone through, so ask the server
          const paymentId = paymentIdFromLink(link);
          if (paymentId) {
            paid = await isPaymentCompleted(paymentId);
            if (!paid) {
              // a UPI payment can take a few seconds to be confirmed
              await new Promise((r) => setTimeout(r, 2500));
              paid = await isPaymentCompleted(paymentId);
            }
          }
        }
        if (paid) {
          await refreshCartCount();
          setCelebrate('Payment successful. Thank you for shopping with MM Bazar!\nWe are packing your order.');
        } else if (result.type === 'success') {
          showToast({ type: 'error', message: 'Payment failed. No money was taken, please try again.' });
        } else {
          showToast({ type: 'info', message: 'Payment cancelled' });
        }
      } catch (err) {
        showToast({ type: 'error', message: err instanceof Error ? err.message : 'Could not start payment' });
      } finally {
        setPlacing(false);
      }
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
      setCelebrate('Thank you for shopping with MM Bazar!\nPay cash when your order arrives.');
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Could not place order' });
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
                Deliver To
              </Text>
              {selectedAddress ? (
                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate('AddressManager', { selectMode: true })
                  }
                >
                  <Text style={{ color: theme.primary, fontWeight: '700' }}>Change</Text>
                </TouchableOpacity>
              ) : null}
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
                      {[selectedAddress.address, selectedAddress.village, selectedAddress.city]
                        .filter((v) => v && String(v).trim())
                        .join(', ')}{' '}
                      - {selectedAddress.zip}, {selectedAddress.country}
                    </Text>
                    <Text style={{ fontSize: 12, color: theme.textMuted }}>
                      Phone: {selectedAddress.phone}
                    </Text>
                  </View>
                </View>
                {distanceOn && deliveryQuote?.enabled ? (
                  outOfRange ? (
                    <Text style={[styles.distanceNote, { color: '#DC2626' }]}>{deliveryQuote.message}</Text>
                  ) : deliveryQuote.status === 'no_location' ? (
                    <View style={[styles.locNudge, { borderColor: theme.primary, backgroundColor: theme.primaryLight }]}>
                      <Text style={[styles.locNudgeText, { color: theme.text }]}>
                        This address has no exact location, so the highest delivery charge is applied. At the
                        delivery address? Add your location for the correct charge.
                      </Text>
                      <TouchableOpacity
                        onPress={addLocationToAddress}
                        disabled={locatingAddress}
                        style={[styles.locNudgeBtn, { backgroundColor: theme.primary }]}
                        activeOpacity={0.85}
                      >
                        {locatingAddress ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <Ionicons name="locate" size={16} color="#FFFFFF" />
                        )}
                        <Text style={styles.locNudgeBtnText}>Use my current location</Text>
                      </TouchableOpacity>
                    </View>
                  ) : deliveryQuote.status === 'ok' ? (
                    <Text style={[styles.distanceNote, { color: theme.textMuted }]}>
                      Nearest store: {deliveryQuote.store_name} · {deliveryQuote.distance_km} km
                    </Text>
                  ) : null
                ) : null}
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

            {/* Shipping Method: hidden (switched off on the website/admin side); kept for when it is switched back on */}
            {shippingChoiceOn && shippingMethods.length > 0 ? (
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
                    showToast({ type: 'success', message: `Savings: ${formatPrice(disc, config)}` });
                  } catch (err) {
                    setCouponDiscount(0);
                    showToast({ type: 'error', message: err instanceof Error
                        ? err.message
                        : 'Could not apply coupon' });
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
                    color: bill.isFreeDelivery ? '#16A34A' : bill.shippingPending ? theme.textMuted : theme.text,
                    fontWeight: '600',
                    fontSize: bill.shippingPending ? 12 : undefined,
                  }}
                >
                  {bill.isFreeDelivery
                    ? 'FREE'
                    : bill.shippingPending
                      ? selectedAddress
                        ? 'Calculating…'
                        : 'Add address to see'
                      : bill.finalShipping === 0
                        ? 'FREE'
                        : formatPrice(bill.finalShipping, config)}
                </Text>
              </View>
              {bill.freeNudge?.reached ? (
                <Text style={[styles.freeNudge, { color: '#15803D' }]}>Yay! You get FREE delivery</Text>
              ) : bill.freeNudge && (bill.finalShipping > 0 || bill.shippingPending) ? (
                <Text style={[styles.freeNudge, { color: '#C2410C' }]}>
                  Shop for {formatPrice(bill.freeNudge.need, config)} more to get FREE delivery
                </Text>
              ) : null}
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

            {/* Payment Method: Cash on Delivery and/or online (Razorpay), as switched on in admin */}
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              Payment Method
            </Text>
            {codOn ? (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setPaymentMode('cod')}
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.surface,
                    borderColor: paymentMode === 'cod' ? theme.primary : theme.border,
                    borderWidth: paymentMode === 'cod' ? 1.5 : 1,
                    borderRadius: theme.cardRadius,
                  },
                ]}
              >
                <View style={styles.addrRow}>
                  <Ionicons
                    name={paymentMode === 'cod' ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={paymentMode === 'cod' ? theme.primary : theme.textMuted}
                  />
                  <Ionicons name="cash-outline" size={20} color={theme.primary} />
                  <Text style={[styles.addrName, { color: theme.text }]}>
                    Cash on Delivery
                  </Text>
                </View>
                {cod && !cod.cod_available && (
                  <Text style={{ fontSize: 12, color: '#B45309', marginTop: 6 }}>
                    {cod.message ||
                      'Cash on Delivery is not available for some items in your cart.'}
                    {onlineGateway ? '\nPlease pay online instead.' : '\nPlease remove those items to place the order.'}
                  </Text>
                )}
              </TouchableOpacity>
            ) : null}
            {onlineGateway ? (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => setPaymentMode('online')}
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.surface,
                    borderColor: paymentMode === 'online' ? theme.primary : theme.border,
                    borderWidth: paymentMode === 'online' ? 1.5 : 1,
                    borderRadius: theme.cardRadius,
                  },
                ]}
              >
                <View style={styles.addrRow}>
                  <Ionicons
                    name={paymentMode === 'online' ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={paymentMode === 'online' ? theme.primary : theme.textMuted}
                  />
                  <Ionicons name="card-outline" size={20} color={theme.primary} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.addrName, { color: theme.text }]}>Pay Online</Text>
                    <Text style={{ fontSize: 12, color: theme.textMuted }}>
                      UPI, Cards, Netbanking ({onlineGateway.additional_datas?.gateway_title || 'Razorpay'})
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            ) : null}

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
            <PressableScale
              scaleTo={0.96}
              disabled={placing || outOfRange || (paymentMode === 'cod' && cod !== null && !cod.cod_available)}
              onPress={handlePlaceOrder}
              style={[
                styles.placeBtn,
                {
                  backgroundColor: theme.primary,
                  borderRadius: theme.cardRadius,
                  opacity: paymentMode === 'cod' && cod !== null && !cod.cod_available ? 0.5 : 1,
                },
              ]}
            >
              {placing ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.btnText}>
                  {paymentMode === 'online' ? 'Pay & Place Order' : 'Place Order'}
                </Text>
              )}
            </PressableScale>
          </View>
        </>
      )}
      <OrderSuccessOverlay
        visible={celebrate !== null}
        message={celebrate ?? undefined}
        onDone={() => {
          setCelebrate(null);
          navigation.replace('Orders');
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  distanceNote: { fontSize: 12, marginTop: 8, fontWeight: '600' },
  locNudge: { marginTop: 10, borderWidth: 1, borderRadius: 10, padding: 10, gap: 8 },
  locNudgeText: { fontSize: 12, lineHeight: 17, fontWeight: '600' },
  locNudgeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: 8,
  },
  locNudgeBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  freeNudge: { fontSize: 12, fontWeight: '600', marginTop: -4 },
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
