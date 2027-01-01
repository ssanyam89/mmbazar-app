import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useAppConfig } from '../context/AppConfigContext';
import { useCart } from '../context/CartContext';
import { ProductItem } from '../types/config';
import { formatPrice, getDiscountedPrice, resolveImageUrl } from '../utils/format';
import { Animated } from 'react-native';
import { PopInView, PressableScale, usePop } from './anim';

interface Props {
  product: ProductItem;
  onPress?: () => void;
  width?: number;
}

function listLength(value: unknown): number {
  if (Array.isArray(value)) return value.length;
  if (typeof value === 'string' && value.trim().startsWith('[')) {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.length : 0;
    } catch {
      return 0;
    }
  }
  return 0;
}

/** Products with size / colour / digital variants open the product page to choose first (same as web). */
export function productNeedsOptions(product: ProductItem): boolean {
  return (
    listLength(product.choice_options) > 0 ||
    listLength(product.colors) > 0 ||
    product.product_type === 'digital'
  );
}

/** Blinkit-style card used by the Quick Commerce theme: ADD button that turns into − qty +. */
const QuickProductCardBase: React.FC<Props> = ({ product, onPress, width = 140 }) => {
  const { config, theme } = useAppConfig();
  const { lines, addProduct, setProductQty } = useCart();

  const imageUri = resolveImageUrl(
    product.thumbnail_full_url,
    config?.base_urls?.product_thumbnail_url,
    product.thumbnail
  );
  const price = getDiscountedPrice(product);
  const mrp = Number(product.unit_price || 0);
  const hasDiscount = Number(product.discount || 0) > 0 && price < mrp;
  const offLabel = hasDiscount
    ? product.discount_type === 'percent'
      ? `${Math.round(Number(product.discount))}% OFF`
      : `${formatPrice(mrp - price, config)} OFF`
    : null;

  const minQty = Math.max(1, Number(product.minimum_order_qty || 1));
  const stock = Number(product.current_stock ?? 0);
  const outOfStock = product.product_type !== 'digital' && product.current_stock !== undefined && stock < minQty;
  const needsOptions = productNeedsOptions(product);
  const line = lines[product.id];
  const unitText = product.unit ? `${minQty} ${product.unit}` : '';
  // the number bounces a little each time the quantity changes
  const qtyPop = usePop(line?.qty ?? 0, 1.35);

  const renderAction = () => {
    if (outOfStock) {
      return (
        <View style={[styles.add, styles.addDisabled, { borderColor: theme.border }]}>
          <Text style={[styles.addDisabledText, { color: theme.textMuted }]}>Out of stock</Text>
        </View>
      );
    }
    if (line && line.qty > 0 && !needsOptions) {
      const canAddMore = product.product_type === 'digital' || line.qty < stock || product.current_stock === undefined;
      return (
        <PopInView style={[styles.stepper, { backgroundColor: theme.primary }]}>
          <TouchableOpacity
            hitSlop={8}
            style={styles.stepBtn}
            onPress={() => setProductQty(product.id, line.qty - 1 < minQty ? 0 : line.qty - 1)}
            accessibilityLabel="Decrease quantity"
          >
            <Ionicons name="remove" size={16} color="#FFFFFF" />
          </TouchableOpacity>
          <Animated.Text style={[styles.stepQty, { transform: [{ scale: qtyPop }] }]} maxFontSizeMultiplier={1.15}>
            {line.qty}
          </Animated.Text>
          <TouchableOpacity
            hitSlop={8}
            style={[styles.stepBtn, !canAddMore && { opacity: 0.4 }]}
            disabled={!canAddMore}
            onPress={() => setProductQty(product.id, line.qty + 1)}
            accessibilityLabel="Increase quantity"
          >
            <Ionicons name="add" size={16} color="#FFFFFF" />
          </TouchableOpacity>
        </PopInView>
      );
    }
    return (
      <View style={styles.addWrap}>
        <PressableScale
          scaleTo={0.88}
          onPress={() => (needsOptions ? onPress?.() : addProduct(product))}
          style={[styles.add, { borderColor: theme.primary, backgroundColor: theme.primaryLight }]}
          accessibilityLabel={`Add ${product.name}`}
        >
          <Text style={[styles.addText, { color: theme.primary }]} maxFontSizeMultiplier={1.15}>ADD</Text>
        </PressableScale>
        {needsOptions ? <Text style={[styles.optionsHint, { color: theme.textMuted }]} maxFontSizeMultiplier={1.15}>options</Text> : null}
      </View>
    );
  };

  return (
    <PressableScale
      scaleTo={0.97}
      onPress={onPress}
      style={[styles.card, { width, backgroundColor: theme.cardBg, borderColor: theme.border, borderRadius: theme.cardRadius }]}
    >
      <View style={styles.media}>
        {imageUri ? (
          <Image
            source={{ uri: imageUri }}
            style={styles.image}
            contentFit="contain"
            cachePolicy="memory-disk"
            recyclingKey={String(product.id)}
            transition={120}
          />
        ) : (
          <Ionicons name="image-outline" size={28} color={theme.textMuted} />
        )}
        {offLabel ? (
          <View style={[styles.badge, { backgroundColor: theme.primary }]}>
            <Text style={styles.badgeText}>{offLabel}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <Text style={[styles.name, { color: theme.text }]} numberOfLines={2}>
          {product.name}
        </Text>
        <Text style={[styles.unit, { color: theme.textMuted }]} numberOfLines={1}>
          {unitText}
        </Text>
        <View style={styles.footer}>
          <View style={styles.priceCol}>
            <Text
              style={[styles.price, { color: theme.text }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              maxFontSizeMultiplier={1.15}
            >
              {cardPrice(price, config)}
            </Text>
            {hasDiscount ? (
              <Text
                style={[styles.mrp, { color: theme.textMuted }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                maxFontSizeMultiplier={1.15}
              >
                {cardPrice(mrp, config)}
              </Text>
            ) : null}
          </View>
          {renderAction()}
        </View>
      </View>
    </PressableScale>
  );
};

export const QuickProductCard = memo(QuickProductCardBase);

/** Card price: "₹4200" instead of "₹4200.00" so it fits on one line. */
function cardPrice(amount: number, config: Parameters<typeof formatPrice>[1]): string {
  return formatPrice(amount, config).replace(/\.0+(?=\D*$)/, '');
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  media: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  image: { width: '100%', height: '100%' },
  badge: {
    position: 'absolute',
    top: 0,
    left: 8,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
  },
  badgeText: { color: '#FFFFFF', fontSize: 9, fontWeight: '800' },
  body: { paddingHorizontal: 8, paddingBottom: 8, gap: 2 },
  eta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    alignSelf: 'flex-start',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
    marginBottom: 2,
  },
  etaText: { fontSize: 9.5, fontWeight: '800' },
  name: { fontSize: 12.5, fontWeight: '600', minHeight: 32, lineHeight: 16 },
  unit: { fontSize: 11, minHeight: 14 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    gap: 4,
  },
  priceCol: { flexShrink: 1 },
  price: { fontSize: 12, fontWeight: '800' },
  mrp: { fontSize: 9.5, textDecorationLine: 'line-through' },
  addWrap: { alignItems: 'center', gap: 2 },
  add: {
    minWidth: 50,
    height: 28,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  addText: { fontSize: 12, fontWeight: '800' },
  addDisabled: { backgroundColor: '#F3F4F6' },
  addDisabledText: { fontSize: 9, fontWeight: '700' },
  optionsHint: { fontSize: 9, lineHeight: 10 },
  stepper: {
    minWidth: 58,
    height: 28,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  stepBtn: { width: 18, height: 26, alignItems: 'center', justifyContent: 'center' },
  stepQty: { color: '#FFFFFF', fontWeight: '800', fontSize: 12, minWidth: 16, textAlign: 'center' },
});
