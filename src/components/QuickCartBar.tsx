import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppConfig } from '../context/AppConfigContext';
import { useCart } from '../context/CartContext';
import { RootStackParamList } from '../navigation/types';
import { resolveImageUrl } from '../utils/format';
import { ANIM_MS, usePop } from './anim';

/**
 * Small floating "View cart" pill (Blinkit style): up to 3 product photos,
 * "View cart" + item count, and an arrow. Sits centred above the bottom bar.
 */
export const QuickCartBar: React.FC<{ bottom?: number }> = ({ bottom = 12 }) => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { config, theme, activeTheme } = useAppConfig();
  const { cartCount, items } = useCart();
  const show = activeTheme === 'quick_commerce' && cartCount > 0;

  // slides up when the first item is added, and gives a small bounce every time the count changes
  const enter = useRef(new Animated.Value(show ? 1 : 0)).current;
  const pop = usePop(cartCount, 1.08);
  useEffect(() => {
    if (show) {
      enter.setValue(0);
      Animated.timing(enter, { toValue: 1, duration: ANIM_MS, easing: Easing.out(Easing.back(1.4)), useNativeDriver: true }).start();
    }
  }, [show, enter]);

  if (!show) return null;

  // newest items first, max 3 photos
  const thumbs = [...items]
    .reverse()
    .map((i) => resolveImageUrl(i.thumbnail_full_url, config?.base_urls?.product_thumbnail_url, i.thumbnail))
    .filter((u): u is string => !!u)
    .slice(0, 3);

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        {
          bottom,
          opacity: enter,
          transform: [
            { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) },
            { scale: pop },
          ],
        },
      ]}
    >
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => navigation.navigate('MainTabs', { screen: 'Cart' })}
        style={[styles.pill, { backgroundColor: theme.primary }]}
        accessibilityLabel={`View cart, ${cartCount} items`}
      >
        {thumbs.length ? (
          <View style={[styles.thumbs, { width: 34 + (thumbs.length - 1) * 18 }]}>
            {thumbs.map((uri, i) => (
              <View key={uri + i} style={[styles.thumbWrap, { left: i * 18, zIndex: 3 - i }]}>
                <Image source={{ uri }} style={styles.thumb} contentFit="cover" cachePolicy="memory-disk" />
              </View>
            ))}
          </View>
        ) : (
          <Ionicons name="cart" size={22} color="#FFFFFF" />
        )}
        <View>
          <Text style={styles.title}>View cart</Text>
          <Text style={styles.count}>
            {cartCount} {cartCount === 1 ? 'item' : 'items'}
          </Text>
        </View>
        <View style={styles.arrow}>
          <Ionicons name="chevron-forward" size={17} color={theme.primary} />
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingLeft: 10,
    paddingRight: 12,
    borderRadius: 999,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  thumbs: { height: 34 },
  thumbWrap: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  thumb: { width: '100%', height: '100%' },
  title: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', lineHeight: 19 },
  count: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '600', opacity: 0.85, lineHeight: 16 },
  arrow: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
  },
});
