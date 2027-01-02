import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAppConfig } from '../context/AppConfigContext';
import { useToast } from '../context/ToastContext';
import { RootStackParamList } from '../navigation/types';
import * as WebBrowser from 'expo-web-browser';
import {
  cancelOrder,
  canPayOrderOnline,
  fetchOrderDetails,
  isPaymentCompleted,
  OrderDetailItem,
  paymentIdFromLink,
  PAYMENT_RETURN_URL,
  startCodOrderPayment,
} from '../services/customerService';
import { PressableScale } from '../components/anim';
import { formatPrice, resolveImageUrl } from '../utils/format';
import { ReturnRequestModal } from '../components/ReturnRequestModal';
import { CancelOrderSheet } from '../components/CancelOrderSheet';

const RETURN_STATUS: Record<number, { label: string; color: string }> = {
  1: { label: 'Return / exchange requested', color: '#B45309' },
  2: { label: 'Return / exchange approved', color: '#1D4ED8' },
  3: { label: 'Return / exchange rejected', color: '#DC2626' },
  4: { label: 'Return / exchange completed', color: '#15803D' },
};

type Props = NativeStackScreenProps<RootStackParamList, 'OrderDetails'>;

export const OrderDetailsScreen: React.FC<Props> = ({ route, navigation }) => {
  const { orderId, orderStatus, paymentMethod, paymentStatus, orderAmount } = route.params;
  const { config, theme } = useAppConfig();
  const { showToast } = useToast();

  const [items, setItems] = useState<OrderDetailItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [canceling, setCanceling] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [returnItem, setReturnItem] = useState<OrderDetailItem | null>(null);

  // "Pay online" for a Cash on Delivery order, like Flipkart
  const [paidOnline, setPaidOnline] = useState(false);
  const [paying, setPaying] = useState(false);
  // cancel: cash on delivery while pending; a paid order before packing (then we ask for UPI / bank details)
  const isPaid = paidOnline || (paymentStatus === 'paid' && !['cash_on_delivery', 'offline_payment'].includes(String(paymentMethod)));
  const canCancel = isPaid
    ? ['pending', 'confirmed'].includes(String(orderStatus))
    : paymentMethod === 'cash_on_delivery' || paymentMethod === undefined
      ? orderStatus === 'pending'
      : false;

  const showPayOnline =
    !paidOnline &&
    !!orderAmount &&
    orderAmount > 0 &&
    canPayOrderOnline({ payment_method: paymentMethod, payment_status: paymentStatus, order_status: orderStatus });

  const handlePayOnline = async () => {
    if (paying) return;
    setPaying(true);
    try {
      const link = await startCodOrderPayment(orderId);
      const result = await WebBrowser.openAuthSessionAsync(link, PAYMENT_RETURN_URL);
      let paid = result.type === 'success' && /flag=success/.test(result.url);
      if (!paid && result.type !== 'success') {
        // the browser was closed by hand: the payment may still have gone through
        const paymentId = paymentIdFromLink(link);
        if (paymentId) {
          paid = await isPaymentCompleted(paymentId);
          if (!paid) {
            await new Promise((r) => setTimeout(r, 2500));
            paid = await isPaymentCompleted(paymentId);
          }
        }
      }
      if (paid) {
        setPaidOnline(true);
        showToast({ type: 'success', message: 'Payment successful! Your order is now paid.' });
      } else if (result.type === 'success') {
        showToast({ type: 'error', message: 'Payment failed. No money was taken, you can pay cash on delivery.' });
      } else {
        showToast({ type: 'info', message: 'Payment cancelled. You can pay cash on delivery.' });
      }
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Could not start the payment' });
    } finally {
      setPaying(false);
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const list = await fetchOrderDetails(orderId);
        setItems(list);
      } finally {
        setLoading(false);
      }
    })();
  }, [orderId]);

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
        <Text style={[styles.topTitle, { color: theme.text }]}>
          Order #{orderId}
        </Text>
        <View style={styles.backBtn} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.center}>
          <Text style={{ color: theme.textMuted }}>No items found.</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          ListFooterComponent={
            <>
            {showPayOnline ? (
              <View
                style={[
                  styles.payBox,
                  { backgroundColor: theme.surface, borderColor: theme.border, borderRadius: theme.cardRadius },
                ]}
              >
                <Text style={[styles.payText, { color: theme.text }]}>Pay online for a smooth doorstep experience</Text>
                <PressableScale
                  disabled={paying}
                  onPress={handlePayOnline}
                  style={[styles.payBtn, { borderColor: theme.primary, borderRadius: 10 }]}
                  accessibilityRole="button"
                >
                  {paying ? (
                    <ActivityIndicator color={theme.primary} />
                  ) : (
                    <Text style={{ color: theme.primary, fontWeight: '800', fontSize: 16 }}>
                      Pay {formatPrice(orderAmount || 0, config)}
                    </Text>
                  )}
                </PressableScale>
              </View>
            ) : paidOnline ? (
              <View style={[styles.payBox, { backgroundColor: '#ECFDF3', borderColor: '#A7F3D0', borderRadius: theme.cardRadius }]}>
                <Ionicons name="checkmark-circle" size={20} color="#16A34A" />
                <Text style={[styles.payText, { color: '#166534', fontWeight: '700' }]}>Paid online. Nothing to pay at delivery.</Text>
              </View>
            ) : null}
            {canCancel ? (
              // right under the items, so the customer can find it easily
              <TouchableOpacity
                disabled={canceling}
                onPress={() => setCancelOpen(true)}
                style={[
                  styles.cancelBtn,
                  { borderColor: '#E53935', borderRadius: theme.cardRadius, backgroundColor: theme.surface },
                ]}
              >
                <Ionicons name="close-circle-outline" size={18} color="#E53935" />
                <Text style={{ color: '#E53935', fontWeight: '700', fontSize: 15 }}>
                  {canceling ? 'Cancelling...' : 'Cancel order'}
                </Text>
              </TouchableOpacity>
            ) : null}
            </>
          }
          renderItem={({ item }) => {
            const p = item.product_details;
            const imgUri = p
              ? resolveImageUrl(
                  p.thumbnail_full_url,
                  config?.base_urls?.product_thumbnail_url,
                  p.thumbnail
                )
              : undefined;

            return (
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
                      name="cube-outline"
                      size={24}
                      color={theme.textMuted}
                    />
                  )}
                </View>

                <View style={styles.info}>
                  <Text
                    style={[styles.name, { color: theme.text }]}
                    numberOfLines={2}
                  >
                    {p?.name || `Product #${item.product_id}`}
                  </Text>
                  {item.variant ? (
                    <Text style={{ fontSize: 12, color: theme.textMuted }}>
                      Variant: {item.variant}
                    </Text>
                  ) : null}
                  <Text style={{ fontSize: 12, color: theme.textMuted }}>
                    Qty: {item.qty} • Status:{' '}
                    {String(item.delivery_status || 'pending').toUpperCase()}
                  </Text>
                  <Text style={[styles.price, { color: theme.primary }]}>
                    {formatPrice(
                      Number(item.price || 0) * Number(item.qty || 1),
                      config
                    )}
                  </Text>
                  {item.refund_request && RETURN_STATUS[item.refund_request] ? (
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '600',
                        color: RETURN_STATUS[item.refund_request].color,
                      }}
                    >
                      {RETURN_STATUS[item.refund_request].label}
                    </Text>
                  ) : item.delivery_status === 'delivered' ? (
                    <TouchableOpacity
                      onPress={() => setReturnItem(item)}
                      style={[
                        styles.returnBtn,
                        { borderColor: theme.primary, borderRadius: theme.cardRadius },
                      ]}
                    >
                      <Ionicons name="swap-horizontal" size={14} color={theme.primary} />
                      <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 12 }}>
                        Return / Exchange
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>
            );
          }}
        />
      )}

      <ReturnRequestModal
        visible={!!returnItem}
        orderDetailsId={returnItem?.id ?? null}
        productName={returnItem?.product_details?.name}
        theme={theme}
        config={config}
        onClose={() => setReturnItem(null)}
        onSubmitted={(type) => {
          const id = returnItem?.id;
          setReturnItem(null);
          setItems((prev) =>
            prev.map((it) => (it.id === id ? { ...it, refund_request: 1 } : it))
          );
          showToast({ type: 'success', message: type === 'exchange'
              ? 'Your exchange request has been sent. We will contact you soon.'
              : 'Your return request has been sent. We will contact you soon.' });
        }}
      />

      {canCancel ? (
        <>
          <CancelOrderSheet
            visible={cancelOpen}
            orderId={orderId}
            submitting={canceling}
            needsRefund={isPaid}
            refundAmountText={orderAmount ? formatPrice(orderAmount, config) : undefined}
            onClose={() => setCancelOpen(false)}
            onConfirm={async (reason, refund) => {
              try {
                setCanceling(true);
                const message = await cancelOrder(orderId, reason, refund);
                setCancelOpen(false);
                showToast({ type: 'success', message: message || `Order #${orderId} cancelled` });
                navigation.goBack();
              } catch (err) {
                showToast({
                  type: 'error',
                  message: err instanceof Error ? err.message : 'Could not cancel order',
                });
              } finally {
                setCanceling(false);
              }
            }}
          />
        </>
      ) : null}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  payBox: {
    marginTop: 14,
    padding: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  payText: { flex: 1, fontSize: 14, lineHeight: 20 },
  payBtn: {
    borderWidth: 1.5,
    paddingHorizontal: 18,
    height: 44,
    minWidth: 110,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtn: {
    marginTop: 14,
    paddingVertical: 13,
    borderWidth: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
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
    width: 70,
    height: 70,
    borderRadius: 8,
    backgroundColor: '#F1F3F5',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: { width: '100%', height: '100%' },
  info: {
    flex: 1,
    gap: 4,
  },
  name: {
    fontSize: 14,
    fontWeight: '600',
  },
  price: {
    fontSize: 14,
    fontWeight: '700',
  },
  returnBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
  },
});
