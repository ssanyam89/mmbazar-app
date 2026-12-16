import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppConfig } from '../context/AppConfigContext';
import { useCart } from '../context/CartContext';
import { RootStackParamList } from '../navigation/types';
import { formatPrice } from '../utils/format';

/** Floating "N items · ₹total  View cart" bar, same as the website's Quick Commerce theme. */
export const QuickCartBar: React.FC<{ bottom?: number }> = ({ bottom = 12 }) => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { config, theme, activeTheme } = useAppConfig();
  const { cartCount, cartTotal } = useCart();

  if (activeTheme !== 'quick_commerce' || cartCount <= 0) return null;

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => navigation.navigate('MainTabs', { screen: 'Cart' })}
        style={[styles.bar, { backgroundColor: theme.primary }]}
        accessibilityLabel="View cart"
      >
        <View style={styles.iconBox}>
          <Ionicons name="cart" size={20} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.count}>
            {cartCount} {cartCount === 1 ? 'item' : 'items'}
          </Text>
          <Text style={styles.total}>{formatPrice(cartTotal, config)}</Text>
        </View>
        <Text style={styles.view}>View cart</Text>
        <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 12,
    right: 12,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { color: '#FFFFFF', fontSize: 12, fontWeight: '600', opacity: 0.9 },
  total: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  view: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
});
