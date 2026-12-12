import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppConfig } from '../context/AppConfigContext';
import { RootStackParamList } from '../navigation/types';
import { fetchCategories } from '../services/homeService';
import { fetchCategoryProducts } from '../services/productService';
import { CategoryItem, ProductItem } from '../types/config';
import {
  formatPrice,
  getDiscountedPrice,
  resolveImageUrl,
} from '../utils/format';

export const CategoriesScreen: React.FC = () => {
  const { config, theme, activeTheme } = useAppConfig();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [catProducts, setCatProducts] = useState<ProductItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const list = await fetchCategories();
      setCategories(list || []);
      if (list?.length) {
        setSelectedId((prev) => prev ?? list[0].id);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const selectedCategory =
    categories.find((c) => c.id === selectedId) || categories[0];

  useEffect(() => {
    if (!selectedCategory?.id) return;
    let mounted = true;
    (async () => {
      try {
        setLoadingProducts(true);
        const items = await fetchCategoryProducts(selectedCategory.id);
        if (mounted) {
          setCatProducts(items || []);
        }
      } catch {
        if (mounted) setCatProducts([]);
      } finally {
        if (mounted) setLoadingProducts(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [selectedCategory?.id]);

  const openCategoryProducts = (cat: CategoryItem) => {
    navigation.navigate('ProductList', {
      title: cat.name,
      mode: 'category',
      categoryId: cat.id,
    });
  };

  const selectedIconUri = selectedCategory
    ? resolveImageUrl(
        selectedCategory.icon_full_url,
        config?.base_urls?.category_image_url,
        selectedCategory.icon
      )
    : undefined;

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: theme.background }]}
      edges={['top']}
    >
      <View
        style={[
          styles.header,
          { backgroundColor: theme.surface, borderBottomColor: theme.border },
        ]}
      >
        <View>
          <Text style={[styles.headerTitle, { color: theme.text }]}>
            All Categories
          </Text>
          <Text style={{ fontSize: 11, color: theme.textMuted }}>
            {categories.length} categories available
          </Text>
        </View>
        <TouchableOpacity
          onPress={() =>
            navigation.navigate('ProductList', {
              title: 'Search Products',
              mode: 'search',
            })
          }
          style={[styles.searchIconBtn, { backgroundColor: theme.background }]}
        >
          <Ionicons name="search-outline" size={20} color={theme.primary} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : (
        <View style={styles.splitRow}>
          {/* Left Rail: Parent Categories */}
          <FlatList
            data={categories}
            keyExtractor={(item) => String(item.id)}
            style={[
              styles.leftRail,
              { backgroundColor: theme.surface, borderRightColor: theme.border },
            ]}
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => {
              const active = item.id === selectedCategory?.id;
              const uri = resolveImageUrl(
                item.icon_full_url,
                config?.base_urls?.category_image_url,
                item.icon
              );
              return (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setSelectedId(item.id)}
                  style={[
                    styles.railItem,
                    active && {
                      backgroundColor: theme.primaryLight,
                      borderLeftColor: theme.primary,
                      borderLeftWidth: 3.5,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.railIconWrap,
                      {
                        borderRadius: activeTheme === 'theme_aster' ? 22 : 12,
                        borderColor: active ? theme.primary : theme.border,
                        borderWidth: active ? 1.5 : 1,
                      },
                    ]}
                  >
                    {uri ? (
                      <Image
                        source={{ uri }}
                        style={styles.railIcon}
                        contentFit="cover"
                      />
                    ) : (
                      <Ionicons
                        name="grid-outline"
                        size={18}
                        color={theme.primary}
                      />
                    )}
                  </View>
                  <Text
                    style={[
                      styles.railText,
                      {
                        color: active ? theme.primary : theme.text,
                        fontWeight: active ? '700' : '500',
                      },
                    ]}
                    numberOfLines={2}
                  >
                    {item.name}
                  </Text>
                </TouchableOpacity>
              );
            }}
          />

          {/* Right Panel: Category Hero + Visual Subcategory Grid */}
          <ScrollView
            style={styles.rightPane}
            contentContainerStyle={styles.rightContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => {
                  setRefreshing(true);
                  loadCategories();
                }}
                tintColor={theme.primary}
              />
            }
          >
            {selectedCategory ? (
              <>
                <TouchableOpacity
                  activeOpacity={0.9}
                  onPress={() => openCategoryProducts(selectedCategory)}
                  style={[
                    styles.heroCard,
                    {
                      backgroundColor: theme.primary,
                      borderRadius: theme.cardRadius + 2,
                    },
                  ]}
                >
                  <View style={styles.heroIconBox}>
                    {selectedIconUri ? (
                      <Image
                        source={{ uri: selectedIconUri }}
                        style={styles.heroIcon}
                        contentFit="cover"
                      />
                    ) : (
                      <Ionicons
                        name="albums-outline"
                        size={24}
                        color={theme.primary}
                      />
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.heroTitle} numberOfLines={1}>
                      {selectedCategory.name}
                    </Text>
                    <Text style={styles.heroSub}>
                      Explore all products
                    </Text>
                  </View>
                  <View style={styles.heroArrow}>
                    <Ionicons
                      name="arrow-forward"
                      size={16}
                      color={theme.primary}
                    />
                  </View>
                </TouchableOpacity>

                {selectedCategory.childes?.length ? (
                  <>
                    <Text style={[styles.subHeading, { color: theme.text }]}>
                      Subcategories ({selectedCategory.childes.length})
                    </Text>
                    <View style={styles.subGrid}>
                      {selectedCategory.childes.map((sub) => {
                        const subUri = resolveImageUrl(
                          sub.icon_full_url,
                          config?.base_urls?.category_image_url,
                          sub.icon
                        );
                        return (
                          <TouchableOpacity
                            key={sub.id}
                            activeOpacity={0.85}
                            onPress={() => openCategoryProducts(sub)}
                            style={[
                              styles.subTile,
                              {
                                backgroundColor: theme.surface,
                                borderColor: theme.border,
                                borderRadius: theme.cardRadius,
                              },
                            ]}
                          >
                            <View
                              style={[
                                styles.subImgWrap,
                                {
                                  borderRadius:
                                    activeTheme === 'theme_aster' ? 26 : 10,
                                },
                              ]}
                            >
                              {subUri ? (
                                <Image
                                  source={{ uri: subUri }}
                                  style={styles.subImg}
                                  contentFit="cover"
                                />
                              ) : (
                                <Ionicons
                                  name="pricetag-outline"
                                  size={20}
                                  color={theme.primary}
                                />
                              )}
                            </View>
                            <Text
                              style={[styles.subName, { color: theme.text }]}
                              numberOfLines={2}
                            >
                              {sub.name}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </>
                ) : null}

                {/* Mi Store style Products Grid right below Banner/Subcategories */}
                <Text style={[styles.subHeading, { color: theme.text }]}>
                  Products in {selectedCategory.name}
                </Text>
                {loadingProducts ? (
                  <View style={{ paddingVertical: 24, alignItems: 'center' }}>
                    <ActivityIndicator size="small" color={theme.primary} />
                  </View>
                ) : catProducts.length === 0 ? (
                  <View
                    style={[
                      styles.emptySubBox,
                      {
                        backgroundColor: theme.surface,
                        borderColor: theme.border,
                        borderRadius: theme.cardRadius,
                      },
                    ]}
                  >
                    <Ionicons
                      name="cube-outline"
                      size={26}
                      color={theme.textMuted}
                    />
                    <Text style={[styles.noSub, { color: theme.textMuted }]}>
                      No products in this category yet.
                    </Text>
                  </View>
                ) : (
                  <View style={styles.subGrid}>
                    {catProducts.slice(0, 12).map((prod) => {
                      const pUri = resolveImageUrl(
                        prod.thumbnail_full_url,
                        config?.base_urls?.product_thumbnail_url,
                        prod.thumbnail
                      );
                      const finalPrice = getDiscountedPrice(prod);
                      return (
                        <TouchableOpacity
                          key={prod.id}
                          activeOpacity={0.85}
                          onPress={() =>
                            navigation.navigate('ProductDetails', {
                              slug: prod.slug,
                              initialProduct: prod,
                            })
                          }
                          style={[
                            styles.prodTile,
                            {
                              backgroundColor: theme.surface,
                              borderColor: theme.border,
                              borderRadius: theme.cardRadius,
                            },
                          ]}
                        >
                          <View style={styles.prodImgWrap}>
                            {pUri ? (
                              <Image
                                source={{ uri: pUri }}
                                style={styles.subImg}
                                contentFit="cover"
                              />
                            ) : (
                              <Ionicons
                                name="image-outline"
                                size={22}
                                color={theme.textMuted}
                              />
                            )}
                          </View>
                          <Text
                            style={[styles.prodName, { color: theme.text }]}
                            numberOfLines={2}
                          >
                            {prod.name}
                          </Text>
                          <Text
                            style={[styles.prodPrice, { color: theme.primary }]}
                          >
                            {formatPrice(finalPrice, config)}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </>
            ) : null}
          </ScrollView>
        </View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '800',
  },
  searchIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitRow: {
    flex: 1,
    flexDirection: 'row',
  },
  leftRail: {
    width: 96,
    maxWidth: 96,
    borderRightWidth: 1,
  },
  railItem: {
    paddingVertical: 12,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 6,
  },
  railIconWrap: {
    width: 44,
    height: 44,
    backgroundColor: '#F8F9FA',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  railIcon: {
    width: '100%',
    height: '100%',
  },
  railText: {
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 14,
  },
  rightPane: {
    flex: 1,
  },
  rightContent: {
    padding: 12,
    gap: 14,
  },
  heroCard: {
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroIconBox: {
    width: 46,
    height: 46,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroIcon: {
    width: '100%',
    height: '100%',
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
  heroSub: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11,
    marginTop: 2,
  },
  heroArrow: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subHeading: {
    fontSize: 13,
    fontWeight: '700',
  },
  subGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  subTile: {
    width: '48%',
    padding: 12,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  subImgWrap: {
    width: 52,
    height: 52,
    backgroundColor: '#F1F3F5',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  subImg: {
    width: '100%',
    height: '100%',
  },
  subName: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
  prodTile: {
    width: '48%',
    padding: 8,
    borderWidth: 1,
    gap: 6,
  },
  prodImgWrap: {
    width: '100%',
    height: 92,
    borderRadius: 8,
    backgroundColor: '#F1F3F5',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  prodName: {
    fontSize: 12,
    fontWeight: '600',
    minHeight: 32,
  },
  prodPrice: {
    fontSize: 13,
    fontWeight: '800',
  },
  emptySubBox: {
    padding: 20,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  noSub: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 18,
  },
});
