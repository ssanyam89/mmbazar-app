import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAppConfig } from '../context/AppConfigContext';
import { RootStackParamList } from '../navigation/types';
import { canPayOrderOnline, fetchOrders, OrderItem } from '../services/customerService';
import { formatPrice } from '../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'Orders'>;

export const OrdersScreen: React.FC<Props> = ({ navigation }) => {
  const { config, theme } = useAppConfig();

  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadOrders = useCallback(async () => {
    try {
      const list = await fetchOrders();
      setOrders(list);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // reload every time the list is shown, so a cancel or an online payment shows up straight away
  useFocusEffect(
    useCallback(() => {
      loadOrders();
    }, [loadOrders])
  );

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
        <Text style={[styles.topTitle, { color: theme.text }]}>My Orders</Text>
        <View style={styles.backBtn} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="receipt-outline" size={52} color={theme.textMuted} />
          <Text style={[styles.emptyText, { color: theme.textMuted }]}>
            No orders found yet.
          </Text>
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadOrders();
              }}
              tintColor={theme.primary}
            />
          }
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() =>
                navigation.navigate('OrderDetails', {
                  orderId: item.id,
                  orderStatus: item.order_status,
                  paymentMethod: item.payment_method,
                  paymentStatus: item.payment_status,
                  orderAmount: Number(item.order_amount) || 0,
                })
              }
              style={[
                styles.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  borderRadius: theme.cardRadius,
                },
              ]}
            >
              <View style={styles.rowBetween}>
                <Text style={[styles.orderId, { color: theme.text }]}>
                  Order #{item.id}
                </Text>
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: theme.primaryLight },
                  ]}
                >
                  <Text style={[styles.statusText, { color: theme.primary }]}>
                    {String(item.order_status || 'pending').toUpperCase()}
                  </Text>
                </View>
              </View>

              <View style={styles.rowBetween}>
                <Text style={{ fontSize: 12, color: theme.textMuted }}>
                  {new Date(item.created_at).toLocaleDateString()}
                </Text>
                <Text style={[styles.amount, { color: theme.primary }]}>
                  {formatPrice(Number(item.order_amount || 0), config)}
                </Text>
              </View>

              <Text style={{ fontSize: 12, color: theme.textMuted }}>
                {item.payment_status === 'paid'
                  ? item.payment_method === 'cash_on_delivery'
                    ? 'Paid (cash on delivery)'
                    : 'Paid online'
                  : canPayOrderOnline(item)
                    ? 'Cash on Delivery · Pay online available'
                    : item.payment_method === 'cash_on_delivery'
                      ? 'Cash on Delivery'
                      : `Payment: ${item.payment_status}`}
              </Text>
            </TouchableOpacity>
          )}
        />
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
    gap: 8,
  },
  emptyText: {
    fontSize: 14,
  },
  list: {
    padding: 12,
    gap: 10,
  },
  card: {
    padding: 14,
    borderWidth: 1,
    gap: 6,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  orderId: {
    fontSize: 15,
    fontWeight: '700',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
  },
  amount: {
    fontSize: 15,
    fontWeight: '800',
  },
});
