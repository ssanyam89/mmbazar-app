import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useAppConfig } from '../context/AppConfigContext';
import { ProductItem } from '../types/config';
import { QuickProductCard } from './QuickProductCard';
import {
  formatPrice,
  getDiscountedPrice,
  resolveImageUrl,
} from '../utils/format';

interface ProductCardProps {
  product: ProductItem;
  onPress?: () => void;
  width?: number;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onPress,
  width = 156,
}) => {
  const { config, theme, activeTheme } = useAppConfig();

  // Quick Commerce theme (chosen in admin) uses the ADD / − + card everywhere
  if (activeTheme === 'quick_commerce') {
    return <QuickProductCard product={product} onPress={onPress} width={width} />;
  }

  const imageUri = resolveImageUrl(
    product.thumbnail_full_url,
    config?.base_urls?.product_thumbnail_url,
    product.thumbnail
  );

  const finalPrice = getDiscountedPrice(product);
  const hasDiscount = Number(product.discount || 0) > 0;
  const ratingAvg = Number(product.rating?.[0]?.average || 0);

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={[
        styles.card,
        {
          width,
          backgroundColor: theme.cardBg,
          borderColor: theme.border,
          borderRadius: theme.cardRadius,
        },
        activeTheme === 'theme_aster' ? styles.asterShadow : styles.defaultShadow,
      ]}
    >
      <View
        style={[
          styles.imageWrap,
          {
            borderTopLeftRadius: theme.cardRadius,
            borderTopRightRadius: theme.cardRadius,
          },
        ]}
      >
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            style={styles.image}
            contentFit="cover"
            cachePolicy="memory-disk"
            recyclingKey={String(product.id)}
            transition={200}
          />
        ) : (
          <View style={[styles.image, styles.placeholder]}>
            <Ionicons name="image-outline" size={28} color={theme.textMuted} />
          </View>
        )}

        {hasDiscount ? (
          <View style={[styles.badge, { backgroundColor: theme.badgeBg }]}>
            <Text style={[styles.badgeText, { color: theme.badgeText }]}>
              {product.discount_type === 'percent'
                ? `-${product.discount}%`
                : `-${formatPrice(product.discount, config)}`}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <Text style={[styles.name, { color: theme.text }]} numberOfLines={2}>
          {product.name}
        </Text>

        {ratingAvg > 0 ? (
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={12} color="#F59E0B" />
            <Text style={[styles.ratingText, { color: theme.textMuted }]}>
              {ratingAvg.toFixed(1)} ({product.reviews_count || 0})
            </Text>
          </View>
        ) : null}

        <View style={styles.priceRow}>
          <Text style={[styles.price, { color: theme.primary }]}>
            {formatPrice(finalPrice, config)}
          </Text>
          {hasDiscount ? (
            <Text style={[styles.oldPrice, { color: theme.textMuted }]}>
              {formatPrice(product.unit_price, config)}
            </Text>
          ) : null}
        </View>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  defaultShadow: {
    elevation: 1,
    shadowColor: '#000',
    shadowOpacity: 0.04,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  asterShadow: {
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  imageWrap: {
    width: '100%',
    height: 140,
    backgroundColor: '#F1F3F5',
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
  body: {
    padding: 10,
    gap: 4,
  },
  name: {
    fontSize: 13,
    fontWeight: '500',
    minHeight: 34,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ratingText: {
    fontSize: 11,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  price: {
    fontSize: 14,
    fontWeight: '700',
  },
  oldPrice: {
    fontSize: 11,
    textDecorationLine: 'line-through',
  },
});
