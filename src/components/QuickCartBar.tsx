import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppConfig } from '../context/AppConfigContext';
import { useCart } from '../context/CartContext';
import { RootStackParamList } from '../navigation/types';
import { resolveImageUrl } from '../utils/format';

/**
 * Small floating "View cart" pill (Blinkit style): up to 3 product photos,
 * "View cart" + item count, and an arrow. Sits centred above the bottom bar.
 */
export const QuickCartBar: React.FC<{ bottom?: number }> = ({ bottom = 12 }) => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { config, theme, activeTheme } = useAppConfig();
  const { cartCount, items } = useCart();

  if (activeTheme !== 'quick_commerce' || cartCount <= 0) return null;

  // newest items first, max 3 photos
  const thumbs = [...items]
    .reverse()
    .map((i) => resolveImageUrl(i.thumbnail_full_url, config?.base_urls?.product_thumbnail_url, i.thumbnail))
    .filter((u): u is string => !!u)
    .slice(0, 3);

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => navigation.navigate('MainTabs', { screen: 'Cart' })}
        style={[styles.pill, { backgroundColor: theme.primary }]}
        accessibilityLabel={`View cart, ${cartCount} items`}
      >
        {thumbs.length ? (
          <View style={[styles.thumbs, { width: 26 + (thumbs.length - 1) * 14 }]}>
            {thumbs.map((uri, i) => (
              <View key={uri + i} style={[styles.thumbWrap, { left: i * 14, zIndex: 3 - i }]}>
                <Image source={{ uri }} style={styles.thumb} contentFit="cover" cachePolicy="memory-disk" />
              </View>
            ))}
          </View>
        ) : (
          <Ionicons name="cart" size={18} color="#FFFFFF" />
        )}
        <View>
          <Text style={styles.title}>View cart</Text>
          <Text style={styles.count}>
            {cartCount} {cartCount === 1 ? 'item' : 'items'}
          </Text>
        </View>
        <View style={styles.arrow}>
          <Ionicons name="chevron-forward" size={14} color={theme.primary} />
        </View>
      </TouchableOpacity>
    </View>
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
    gap: 8,
    paddingVertical: 6,
    paddingLeft: 6,
    paddingRight: 8,
    borderRadius: 999,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  thumbs: { height: 26 },
  thumbWrap: {
    position: 'absolute',
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
  },
  thumb: { width: '100%', height: '100%' },
  title: { color: '#FFFFFF', fontSize: 13, fontWeight: '800', lineHeight: 16 },
  count: { color: '#FFFFFF', fontSize: 11, fontWeight: '600', opacity: 0.85, lineHeight: 13 },
  arrow: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 2,
  },
});
