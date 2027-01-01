import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  FlatList,
  ScrollView,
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
import { DELIVERY } from '../config/delivery';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { ProductCard } from '../components/ProductCard';
import { PressableScale, usePop } from '../components/anim';
import { addToWishlist, removeFromWishlist } from '../services/customerService';
import {
  addToCart,
  fetchProductDetails,
  fetchProductReviews,
  fetchRelatedProducts,
  ProductReviewItem,
} from '../services/productService';
import { ProductDetail, ProductItem } from '../types/config';
import { formatPrice, resolveImageUrl } from '../utils/format';
import { RootStackParamList } from '../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'ProductDetails'>;

const { width: SCREEN_WIDTH } = Dimensions.get('window');

function stripHtml(html?: string): string {
  if (!html) return '';
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .trim();
}

export const ProductDetailsScreen: React.FC<Props> = ({ route, navigation }) => {
  const { slug, initialProduct } = route.params;
  const { config, theme, activeTheme } = useAppConfig();
  const { showToast } = useToast();
  const { isLoggedIn } = useAuth();
  const { refreshCartCount } = useCart();

  // list data is only a preview; options come from the full details request
  const [product, setProduct] = useState<ProductDetail | null>(
    initialProduct ? ({ ...initialProduct, choice_options: undefined } as ProductDetail) : null
  );
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [wishlisted, setWishlisted] = useState(false);
  const heartPop = usePop(wishlisted, 1.4);

  const [selectedColor, setSelectedColor] = useState<string | undefined>();
  const [selectedChoices, setSelectedChoices] = useState<
    Record<string, string>
  >({});
  const [quantity, setQuantity] = useState(1);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [reviews, setReviews] = useState<ProductReviewItem[]>([]);
  const [relatedProducts, setRelatedProducts] = useState<ProductItem[]>([]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await fetchProductDetails(slug);
        if (!mounted) return;
        setProduct(data);
        setWishlisted(Number(data.wish_list_count || 0) > 0);
        setQuantity(Math.max(1, Number(data.minimum_order_qty || 1)));

        if (data?.id) {
          Promise.allSettled([
            fetchProductReviews(data.id),
            fetchRelatedProducts(data.id),
          ]).then(([revRes, relRes]) => {
            if (!mounted) return;
            if (revRes.status === 'fulfilled') setReviews(revRes.value || []);
            if (relRes.status === 'fulfilled')
              setRelatedProducts(relRes.value || []);
          });
        }

        if (data.colors_formatted?.length) {
          setSelectedColor(data.colors_formatted[0].code);
        }
        if (data.choice_options?.length) {
          const defaults: Record<string, string> = {};
          data.choice_options.forEach((opt) => {
            if (opt.options?.length) {
              defaults[opt.name] = opt.options[0].trim();
            }
          });
          setSelectedChoices(defaults);
        }
      } catch (err) {
        if (mounted) {
          Alert.alert(
            'Error',
            err instanceof Error ? err.message : 'Failed to load product'
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [slug]);

  const galleryImages = useMemo(() => {
    const imgs: string[] = [];
    if (product?.images_full_url?.length) {
      product.images_full_url.forEach((img) => {
        const uri = resolveImageUrl(img);
        if (uri) imgs.push(uri);
      });
    }
    if (!imgs.length && product) {
      const thumb = resolveImageUrl(
        product.thumbnail_full_url,
        config?.base_urls?.product_thumbnail_url,
        product.thumbnail
      );
      if (thumb) imgs.push(thumb);
    }
    return imgs;
  }, [product, config]);

  // Match selected color + choices against product.variation (same logic as backend CartController)
  const matchedVariation = useMemo(() => {
    if (!product?.variation?.length) return null;
    const parts: string[] = [];

    if (selectedColor && product.colors_formatted?.length) {
      const colorObj = product.colors_formatted.find(
        (c) => c.code === selectedColor
      );
      if (colorObj?.name) {
        parts.push(colorObj.name.replace(/\s+/g, ''));
      }
    }

    if (product.choice_options?.length) {
      product.choice_options.forEach((choice) => {
        const val = selectedChoices[choice.name];
        if (val) {
          parts.push(val.replace(/\s+/g, ''));
        }
      });
    }

    const variantType = parts.join('-');
    return (
      product.variation.find((v) => v.type === variantType) ||
      product.variation[0]
    );
  }, [product, selectedColor, selectedChoices]);

  const unitPrice = Number(
    matchedVariation?.price ?? product?.unit_price ?? 0
  );
  const discount = Number(product?.discount || 0);
  const finalPrice = useMemo(() => {
    if (discount <= 0) return unitPrice;
    if (product?.discount_type === 'percent') {
      return Math.max(0, unitPrice - (unitPrice * discount) / 100);
    }
    return Math.max(0, unitPrice - discount);
  }, [unitPrice, discount, product?.discount_type]);

  const availableStock =
    matchedVariation?.qty ?? product?.current_stock ?? 0;
  const minQty = Math.max(1, Number(product?.minimum_order_qty || 1));

  const handleAddToCart = async (goToCheckout = false) => {
    if (!product) return;
    if (product.product_type !== 'digital' && availableStock < quantity) {
      showToast({ type: 'error', message: 'Only a few left: this quantity is not available', bottomOffset: 100 });
      return;
    }

    try {
      setAdding(true);
      const res = await addToCart({
        id: product.id,
        quantity,
        color: selectedColor,
        choices: selectedChoices,
      });
      await refreshCartCount();
      if (goToCheckout) {
        if (!isLoggedIn && Number(config?.guest_checkout || 0) === 0) {
          navigation.navigate('Auth');
          return;
        }
        navigation.navigate('Checkout');
        return;
      }
      if (res.status === 1) {
        showToast({
          type: 'success',
          message: quantity > 1 ? `${quantity} items added to cart` : 'Added to cart',
          actionLabel: 'View cart',
          onAction: () => navigation.navigate('MainTabs', { screen: 'Cart' }),
          bottomOffset: 100,
        });
      } else {
        showToast({ type: 'error', message: res.message || 'Could not add to cart', bottomOffset: 100 });
      }
    } catch (err) {
      showToast({
        type: 'error',
        message: err instanceof Error ? err.message : 'Could not add to cart',
        bottomOffset: 100,
      });
    } finally {
      setAdding(false);
    }
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: theme.background }]}
      edges={['top', 'bottom']}
    >
      {/* Top Bar */}
      <View
        style={[
          styles.topBar,
          { backgroundColor: theme.surface, borderBottomColor: theme.border },
        ]}
      >
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.iconBtn}
        >
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </TouchableOpacity>
        <Text
          style={[styles.topTitle, { color: theme.text }]}
          numberOfLines={1}
        >
          {product?.name || 'Product Details'}
        </Text>
        <TouchableOpacity
          style={styles.iconBtn}
          onPress={async () => {
            if (!product) return;
            if (!isLoggedIn) {
              navigation.navigate('Auth');
              return;
            }
            try {
              if (wishlisted) {
                await removeFromWishlist(product.id);
                setWishlisted(false);
                showToast({ type: 'info', message: 'Removed from wishlist', bottomOffset: 100 });
              } else {
                await addToWishlist(product.id);
                setWishlisted(true);
                showToast({ type: 'success', message: 'Added to wishlist', bottomOffset: 100 });
              }
            } catch (err) {
              showToast({
                type: 'error',
                message: err instanceof Error ? err.message : 'Could not update wishlist',
                bottomOffset: 100,
              });
            }
          }}
        >
          <Animated.View style={{ transform: [{ scale: heartPop }] }}>
            <Ionicons
              name={wishlisted ? 'heart' : 'heart-outline'}
              size={22}
              color={wishlisted ? '#DC2626' : theme.text}
            />
          </Animated.View>
        </TouchableOpacity>
      </View>

      {loading && !product ? (
        <View style={styles.centerLoader}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : (
        <>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            {/* Image Carousel */}
            <View style={styles.carouselWrap}>
              <FlatList
                data={galleryImages}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                keyExtractor={(item, idx) => `${item}-${idx}`}
                onMomentumScrollEnd={(e) => {
                  const idx = Math.round(
                    e.nativeEvent.contentOffset.x / SCREEN_WIDTH
                  );
                  setActiveImageIndex(idx);
                }}
                renderItem={({ item }) => (
                  <Image
                    source={{ uri: item }}
                    style={styles.heroImage}
                    contentFit="contain"
                  />
                )}
              />
              {galleryImages.length > 1 ? (
                <View style={styles.dotsRow}>
                  {galleryImages.map((_, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.dot,
                        {
                          backgroundColor:
                            idx === activeImageIndex
                              ? theme.primary
                              : theme.border,
                        },
                      ]}
                    />
                  ))}
                </View>
              ) : null}
            </View>

            {/* Main Info Card */}
            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.surface,
                  borderRadius: activeTheme === 'theme_aster' ? 16 : 8,
                },
              ]}
            >
              <Text style={[styles.title, { color: theme.text }]}>
                {product?.name}
              </Text>

              <View style={styles.metaRow}>
                {Number(product?.average_review || 0) > 0 ? (
                  <View style={styles.ratingBadge}>
                    <Ionicons name="star" size={14} color="#F59E0B" />
                    <Text style={[styles.metaText, { color: theme.text }]}>
                      {Number(product?.average_review).toFixed(1)} (
                      {product?.reviews_count || 0} reviews)
                    </Text>
                  </View>
                ) : null}
                <Text
                  style={[
                    styles.stockBadge,
                    {
                      color:
                        availableStock > 0 ||
                        product?.product_type === 'digital'
                          ? '#16A34A'
                          : '#DC2626',
                    },
                  ]}
                >
                  {availableStock > 0 || product?.product_type === 'digital'
                    ? `In Stock (${availableStock})`
                    : 'Out of Stock'}
                </Text>
              </View>

              <View style={styles.priceRow}>
                <Text style={[styles.finalPrice, { color: theme.primary }]}>
                  {formatPrice(finalPrice, config)}
                </Text>
                {discount > 0 ? (
                  <Text style={[styles.oldPrice, { color: theme.textMuted }]}>
                    {formatPrice(unitPrice, config)}
                  </Text>
                ) : null}
              </View>

              {/* Color Swatches */}
              {product?.colors_formatted?.length ? (
                <View style={styles.variantBlock}>
                  <Text style={[styles.variantLabel, { color: theme.text }]}>
                    Color
                  </Text>
                  <View style={styles.optionsRow}>
                    {product.colors_formatted.map((c) => {
                      const active = selectedColor === c.code;
                      return (
                        <TouchableOpacity
                          key={c.code}
                          onPress={() => setSelectedColor(c.code)}
                          style={[
                            styles.colorCircleWrap,
                            {
                              borderColor: active
                                ? theme.primary
                                : theme.border,
                            },
                          ]}
                        >
                          <View
                            style={[
                              styles.colorCircle,
                              { backgroundColor: c.code },
                            ]}
                          />
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {/* Choice Options */}
              {product?.choice_options?.map((choice) => (
                <View key={choice.name} style={styles.variantBlock}>
                  <Text style={[styles.variantLabel, { color: theme.text }]}>
                    {choice.title}
                  </Text>
                  <View style={styles.optionsRow}>
                    {choice.options.map((opt) => {
                      const val = opt.trim();
                      const active = selectedChoices[choice.name] === val;
                      return (
                        <TouchableOpacity
                          key={val}
                          onPress={() =>
                            setSelectedChoices((prev) => ({
                              ...prev,
                              [choice.name]: val,
                            }))
                          }
                          style={[
                            styles.choiceChip,
                            {
                              backgroundColor: active
                                ? theme.primary
                                : theme.background,
                              borderColor: active
                                ? theme.primary
                                : theme.border,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.choiceText,
                              { color: active ? '#FFFFFF' : theme.text },
                            ]}
                          >
                            {val}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ))}

              {/* Quantity Selector */}
              <View style={styles.qtyRow}>
                <Text style={[styles.variantLabel, { color: theme.text }]}>
                  Quantity
                </Text>
                <View
                  style={[styles.qtyStepper, { borderColor: theme.border }]}
                >
                  <TouchableOpacity
                    onPress={() =>
                      setQuantity((q) => Math.max(minQty, q - 1))
                    }
                    style={styles.qtyBtn}
                  >
                    <Ionicons name="remove" size={18} color={theme.text} />
                  </TouchableOpacity>
                  <Text style={[styles.qtyValue, { color: theme.text }]}>
                    {quantity}
                  </Text>
                  <TouchableOpacity
                    onPress={() =>
                      setQuantity((q) =>
                        availableStock > 0 ? Math.min(availableStock, q + 1) : q + 1
                      )
                    }
                    style={styles.qtyBtn}
                  >
                    <Ionicons name="add" size={18} color={theme.text} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Seller Info */}
            {product?.seller?.shop ? (
              <View
                style={[
                  styles.card,
                  styles.sellerRow,
                  {
                    backgroundColor: theme.surface,
                    borderRadius: activeTheme === 'theme_aster' ? 16 : 8,
                  },
                ]}
              >
                <Ionicons
                  name="storefront-outline"
                  size={22}
                  color={theme.primary}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.sellerTitle, { color: theme.text }]}>
                    {product.seller.shop.name}
                  </Text>
                  <Text style={{ fontSize: 12, color: theme.textMuted }}>
                    Verified Store
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Delivery Expectation Card */}
            <View
              style={[
                styles.card,
                styles.sellerRow,
                {
                  backgroundColor: theme.surface,
                  borderRadius: activeTheme === 'theme_aster' ? 16 : 8,
                },
              ]}
            >
              <Ionicons
                name="time-outline"
                size={22}
                color={theme.primary}
              />
              <View style={{ flex: 1 }}>
                <Text style={[styles.sellerTitle, { color: theme.text }]}>
                  {product?.product_type === 'digital'
                    ? 'Instant Digital Delivery'
                    : `${DELIVERY.title} · ${DELIVERY.short}`}
                </Text>
                <Text style={{ fontSize: 12, color: theme.textMuted }}>
                  {Number(config?.free_delivery_status || 0) === 1 &&
                  Number(config?.free_delivery_over_amount || 0) > 0
                    ? `Free delivery on orders over ${formatPrice(
                        Number(config?.free_delivery_over_amount || 0),
                        config
                      )}`
                    : DELIVERY.detail}
                </Text>
              </View>
            </View>

            {/* Description */}
            {product?.details ? (
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.surface,
                    borderRadius: activeTheme === 'theme_aster' ? 16 : 8,
                  },
                ]}
              >
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  Description
                </Text>
                <Text style={[styles.descText, { color: theme.textMuted }]}>
                  {stripHtml(product.details)}
                </Text>
              </View>
            ) : null}

            {/* Customer Reviews */}
            {reviews.length > 0 ? (
              <View
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.surface,
                    borderRadius: activeTheme === 'theme_aster' ? 16 : 8,
                  },
                ]}
              >
                <Text style={[styles.sectionTitle, { color: theme.text }]}>
                  Customer Reviews ({reviews.length})
                </Text>
                {reviews.slice(0, 5).map((rev) => (
                  <View
                    key={rev.id}
                    style={{
                      borderTopWidth: 1,
                      borderTopColor: theme.border,
                      paddingTop: 8,
                      gap: 4,
                    }}
                  >
                    <View
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: '600',
                          color: theme.text,
                        }}
                      >
                        {rev.customer
                          ? `${rev.customer.f_name || ''} ${rev.customer.l_name || ''}`.trim()
                          : 'Customer'}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                        <Ionicons name="star" size={12} color="#F59E0B" />
                        <Text style={{ fontSize: 12, color: theme.text }}>
                          {rev.rating}
                        </Text>
                      </View>
                    </View>
                    {rev.comment ? (
                      <Text style={{ fontSize: 12, color: theme.textMuted }}>
                        {rev.comment}
                      </Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}

            {/* Related Products */}
            {relatedProducts.length > 0 ? (
              <View style={{ marginTop: 4, gap: 10 }}>
                <Text
                  style={[
                    styles.sectionTitle,
                    { color: theme.text, paddingHorizontal: 16 },
                  ]}
                >
                  Related Products
                </Text>
                <FlatList
                  data={relatedProducts}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyExtractor={(item) => String(item.id)}
                  contentContainerStyle={{ paddingHorizontal: 16 }}
                  ItemSeparatorComponent={() => <View style={{ width: 12 }} />}
                  renderItem={({ item }) => (
                    <ProductCard
                      product={item}
                      onPress={() =>
                        navigation.push('ProductDetails', {
                          slug: item.slug,
                          initialProduct: item,
                        })
                      }
                    />
                  )}
                />
              </View>
            ) : null}
          </ScrollView>

          {/* Bottom Sticky Action Bar */}
          <View
            style={[
              styles.bottomBar,
              {
                backgroundColor: theme.surface,
                borderTopColor: theme.border,
              },
            ]}
          >
            <View style={styles.totalCol}>
              <Text style={{ fontSize: 11, color: theme.textMuted }}>
                Total Price
              </Text>
              <Text style={[styles.totalPrice, { color: theme.primary }]}>
                {formatPrice(finalPrice * quantity, config)}
              </Text>
            </View>

            <View style={{ flex: 1, flexDirection: 'row', gap: 8 }}>
              <PressableScale
                disabled={adding}
                onPress={() => handleAddToCart(false)}
                style={[
                  styles.addBtn,
                  {
                    backgroundColor: theme.secondary,
                    borderRadius: theme.cardRadius,
                  },
                ]}
              >
                <Ionicons name="cart-outline" size={17} color="#111827" />
                <Text style={[styles.addBtnText, { color: '#111827' }]}>
                  Add to Cart
                </Text>
              </PressableScale>

              <PressableScale
                disabled={adding}
                onPress={() => handleAddToCart(true)}
                style={[
                  styles.addBtn,
                  {
                    backgroundColor: theme.primary,
                    borderRadius: theme.cardRadius,
                  },
                ]}
              >
                {adding ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text style={styles.addBtnText}>Buy Now</Text>
                )}
              </PressableScale>
            </View>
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
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    gap: 8,
  },
  iconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
  },
  centerLoader: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollBody: {
    paddingBottom: 24,
    gap: 12,
  },
  carouselWrap: {
    backgroundColor: '#FFFFFF',
    paddingBottom: 12,
  },
  heroImage: {
    width: SCREEN_WIDTH,
    height: 300,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  card: {
    marginHorizontal: 12,
    padding: 16,
    gap: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '500',
  },
  stockBadge: {
    fontSize: 12,
    fontWeight: '600',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  finalPrice: {
    fontSize: 22,
    fontWeight: '800',
  },
  oldPrice: {
    fontSize: 14,
    textDecorationLine: 'line-through',
  },
  variantBlock: {
    marginTop: 6,
    gap: 8,
  },
  variantLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  optionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  colorCircleWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  choiceChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  choiceText: {
    fontSize: 13,
    fontWeight: '600',
  },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  qtyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
  },
  qtyBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  qtyValue: {
    paddingHorizontal: 12,
    fontSize: 15,
    fontWeight: '700',
  },
  sellerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sellerTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  descText: {
    fontSize: 13,
    lineHeight: 20,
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
  totalCol: {
    justifyContent: 'center',
  },
  totalPrice: {
    fontSize: 18,
    fontWeight: '800',
  },
  addBtn: {
    flex: 1,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
