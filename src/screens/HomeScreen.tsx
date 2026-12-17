import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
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
import { useAddress } from '../context/AddressContext';
import { useAppConfig } from '../context/AppConfigContext';
import { RootStackParamList } from '../navigation/types';
import { ProductCard } from '../components/ProductCard';
import { SectionHeader } from '../components/SectionHeader';
import { QuickHomeScreen } from './QuickHomeScreen';
import {
  fetchBestSellingProducts,
  fetchCategories,
  fetchDealOfTheDay,
  fetchFeaturedDeals,
  fetchFeaturedProducts,
  fetchFlashDeal,
  fetchFlashDealProducts,
  fetchHomeCategories,
  fetchLatestProducts,
  fetchTopRatedProducts,
  fetchTopSellers,
  fetchBanners,
  FlashDealInfo,
  HomeCategoryBlock,
} from '../services/homeService';
import {
  BannerItem,
  CategoryItem,
  ProductItem,
  SellerItem,
} from '../types/config';
import {
  formatPrice,
  getDiscountedPrice,
  resolveImageUrl,
} from '../utils/format';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

/** The website theme chosen in admin decides which home page the app shows. */
export const HomeScreen: React.FC = () => {
  const { activeTheme } = useAppConfig();
  return activeTheme === 'quick_commerce' ? <QuickHomeScreen /> : <ClassicHomeScreen />;
};

const ClassicHomeScreen: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { config, theme, activeTheme, refreshConfig } = useAppConfig();
  const { selectedAddress } = useAddress();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [featuredProducts, setFeaturedProducts] = useState<ProductItem[]>([]);
  const [featuredDeals, setFeaturedDeals] = useState<ProductItem[]>([]);
  const [latestProducts, setLatestProducts] = useState<ProductItem[]>([]);
  const [bestSellingProducts, setBestSellingProducts] = useState<ProductItem[]>([]);
  const [topRatedProducts, setTopRatedProducts] = useState<ProductItem[]>([]);
  const [dealOfTheDay, setDealOfTheDay] = useState<ProductItem | null>(null);
  const [topSellers, setTopSellers] = useState<SellerItem[]>([]);
  const [homeCategories, setHomeCategories] = useState<HomeCategoryBlock[]>([]);
  const [flashDeal, setFlashDeal] = useState<FlashDealInfo | null>(null);
  const [flashProducts, setFlashProducts] = useState<ProductItem[]>([]);
  const [countdown, setCountdown] = useState('');
  const [activeBannerIdx, setActiveBannerIdx] = useState(0);

  const loadHomeData = useCallback(async () => {
    try {
      const results = await Promise.allSettled([
        fetchBanners('main_banner'),
        fetchCategories(),
        fetchFeaturedProducts(10, 1),
        fetchFeaturedDeals(),
        fetchLatestProducts(10, 1),
        fetchBestSellingProducts(10, 1),
        fetchTopRatedProducts(10, 1),
        fetchTopSellers(),
        fetchHomeCategories(),
        fetchFlashDeal(),
        fetchDealOfTheDay(),
      ]);

      if (results[0].status === 'fulfilled') setBanners(results[0].value || []);
      if (results[1].status === 'fulfilled')
        setCategories(results[1].value || []);
      if (results[2].status === 'fulfilled')
        setFeaturedProducts(results[2].value?.products || []);
      if (results[3].status === 'fulfilled')
        setFeaturedDeals(results[3].value || []);
      if (results[4].status === 'fulfilled')
        setLatestProducts(results[4].value?.products || []);
      if (results[5].status === 'fulfilled')
        setBestSellingProducts(results[5].value?.products || []);
      if (results[6].status === 'fulfilled')
        setTopRatedProducts(results[6].value?.products || []);
      if (results[7].status === 'fulfilled')
        setTopSellers(results[7].value || []);
      if (results[8].status === 'fulfilled')
        setHomeCategories(results[8].value || []);
      if (results[9].status === 'fulfilled' && results[9].value?.id) {
        setFlashDeal(results[9].value);
        try {
          const fp = await fetchFlashDealProducts(results[9].value.id);
          setFlashProducts(fp);
        } catch {
          setFlashProducts([]);
        }
      }
      if (results[10].status === 'fulfilled') {
        setDealOfTheDay(results[10].value);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadHomeData();
  }, [loadHomeData]);

  useEffect(() => {
    if (!flashDeal?.end_date) return;
    const target = new Date(`${flashDeal.end_date}T23:59:59`).getTime();
    const tick = () => {
      const diff = Math.max(0, target - Date.now());
      const d = Math.floor(diff / (1000 * 60 * 60 * 24));
      const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const m = Math.floor((diff / (1000 * 60)) % 60);
      const s = Math.floor((diff / 1000) % 60);
      setCountdown(`${d}d ${h}h ${m}m ${s}s`);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [flashDeal?.end_date]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refreshConfig(), loadHomeData()]);
  }, [refreshConfig, loadHomeData]);

  const logoUri = resolveImageUrl(config?.company_logo);

  const renderBannerSection = () => {
    if (!banners.length) return null;
    return (
      <View>
        <FlatList
          data={banners}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.bannerList}
          onMomentumScrollEnd={(e) => {
            const idx = Math.round(
              e.nativeEvent.contentOffset.x / SCREEN_WIDTH
            );
            setActiveBannerIdx(idx);
          }}
          renderItem={({ item }) => {
            const uri = resolveImageUrl(
              item.photo_full_url,
              config?.base_urls?.banner_image_url,
              item.photo
            );
            return (
              <View style={styles.bannerPage}>
                <View
                  style={[
                    styles.bannerCard,
                    { borderRadius: theme.bannerRadius },
                  ]}
                >
                  {uri ? (
                    <Image
                      source={{ uri }}
                      style={styles.bannerImage}
                      contentFit="cover"
                    />
                  ) : null}
                </View>
              </View>
            );
          }}
        />
        {banners.length > 1 ? (
          <View style={styles.bannerDots}>
            {banners.map((b, i) => (
              <View
                key={b.id}
                style={[
                  styles.bannerDot,
                  {
                    backgroundColor:
                      i === activeBannerIdx ? theme.primary : theme.border,
                    width: i === activeBannerIdx ? 16 : 6,
                  },
                ]}
              />
            ))}
          </View>
        ) : null}
      </View>
    );
  };

  const renderCategoriesSection = () => {
    if (!categories.length) return null;
    return (
      <View
        style={[
          styles.sectionCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: theme.cardRadius,
          },
        ]}
      >
        <SectionHeader
          title={
            activeTheme === 'theme_aster' ? 'Find What You Need' : 'Categories'
          }
        />
        <FlatList
          data={categories.slice(0, 12)}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.horizontalPad}
          ItemSeparatorComponent={() => <View style={{ width: 12 }} />}
          renderItem={({ item }) => {
            const uri = resolveImageUrl(
              item.icon_full_url,
              config?.base_urls?.category_image_url,
              item.icon
            );
            return (
              <TouchableOpacity
                style={styles.catItem}
                activeOpacity={0.8}
                onPress={() =>
                  navigation.navigate('ProductList', {
                    title: item.name,
                    mode: 'category',
                    categoryId: item.id,
                  })
                }
              >
                <View
                  style={[
                    styles.catIconWrap,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                      borderRadius: activeTheme === 'theme_aster' ? 32 : 12,
                    },
                  ]}
                >
                  {uri ? (
                    <Image
                      source={{ uri }}
                      style={styles.catIcon}
                      contentFit="cover"
                    />
                  ) : (
                    <Ionicons
                      name="grid-outline"
                      size={22}
                      color={theme.primary}
                    />
                  )}
                </View>
                <Text
                  style={[styles.catName, { color: theme.text }]}
                  numberOfLines={2}
                >
                  {item.name}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>
    );
  };

  const renderProductRow = (
    title: string,
    items: ProductItem[],
    subtitle?: string,
    onViewAll?: () => void
  ) => {
    if (!items.length) return null;
    return (
      <View style={styles.section}>
        <SectionHeader title={title} subtitle={subtitle} onViewAll={onViewAll} />
        <FlatList
          data={items}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.horizontalPad}
          ItemSeparatorComponent={() => <View style={{ width: 12 }} />}
          renderItem={({ item }) => (
            <ProductCard
              product={item}
              onPress={() =>
                navigation.navigate('ProductDetails', {
                  slug: item.slug,
                  initialProduct: item,
                })
              }
            />
          )}
        />
      </View>
    );
  };

  const renderTopSellers = () => {
    if (config?.business_mode !== 'multi' || !topSellers.length) return null;
    return (
      <View style={styles.section}>
        <SectionHeader
          title={activeTheme === 'theme_aster' ? 'Top Stores' : 'Top Sellers'}
        />
        <FlatList
          data={topSellers.slice(0, 10)}
          horizontal
          showsHorizontalScrollIndicator={false}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.horizontalPad}
          ItemSeparatorComponent={() => <View style={{ width: 12 }} />}
          renderItem={({ item }) => {
            const shopImg = resolveImageUrl(
              item.shop?.image_full_url,
              config?.base_urls?.shop_image_url,
              item.shop?.image
            );
            return (
              <TouchableOpacity
                activeOpacity={0.85}
                style={[
                  styles.sellerCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderRadius: theme.cardRadius,
                  },
                ]}
              >
                {shopImg ? (
                  <Image
                    source={{ uri: shopImg }}
                    style={styles.sellerAvatar}
                    contentFit="cover"
                  />
                ) : (
                  <View style={[styles.sellerAvatar, styles.sellerPlaceholder]}>
                    <Ionicons
                      name="storefront-outline"
                      size={22}
                      color={theme.primary}
                    />
                  </View>
                )}
                <Text
                  style={[styles.sellerName, { color: theme.text }]}
                  numberOfLines={1}
                >
                  {item.shop?.name || `${item.f_name || ''} ${item.l_name || ''}`}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>
    );
  };

  const renderHomeCategories = () => {
    if (!homeCategories.length) return null;
    return (
      <>
        {homeCategories.map((cat) =>
          cat.products?.length ? (
            <React.Fragment key={cat.id}>
              {renderProductRow(cat.name, cat.products, undefined, () =>
                navigation.navigate('ProductList', {
                  title: cat.name,
                  mode: 'category',
                  categoryId: cat.id,
                })
              )}
            </React.Fragment>
          ) : null
        )}
      </>
    );
  };

  const renderFlashDealSection = () => {
    if (!flashDeal || !flashProducts.length) return null;
    return renderProductRow(
      flashDeal.title || 'Flash Deal',
      flashProducts,
      countdown ? `Ends in ${countdown}` : undefined
    );
  };

  const renderDealOfTheDay = () => {
    if (!dealOfTheDay) return null;
    const imgUri = resolveImageUrl(
      dealOfTheDay.thumbnail_full_url,
      config?.base_urls?.product_thumbnail_url,
      dealOfTheDay.thumbnail
    );
    const finalPrice = getDiscountedPrice(dealOfTheDay);
    const hasDiscount = Number(dealOfTheDay.discount || 0) > 0;

    return (
      <View
        style={[
          styles.sectionCard,
          {
            backgroundColor: theme.surface,
            borderColor: theme.primaryLight,
            borderRadius: theme.cardRadius,
            paddingHorizontal: 14,
          },
        ]}
      >
        <Text style={[styles.dealHeading, { color: theme.primary }]}>
          Deal of the Day
        </Text>
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() =>
            navigation.navigate('ProductDetails', {
              slug: dealOfTheDay.slug,
              initialProduct: dealOfTheDay,
            })
          }
          style={styles.dealRow}
        >
          <View style={styles.dealImgWrap}>
            {imgUri ? (
              <Image
                source={{ uri: imgUri }}
                style={styles.dealImg}
                contentFit="cover"
              />
            ) : null}
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Text
              style={[styles.dealName, { color: theme.text }]}
              numberOfLines={2}
            >
              {dealOfTheDay.name}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={[styles.dealPrice, { color: theme.primary }]}>
                {formatPrice(finalPrice, config)}
              </Text>
              {hasDiscount ? (
                <Text style={[styles.dealOldPrice, { color: theme.textMuted }]}>
                  {formatPrice(dealOfTheDay.unit_price, config)}
                </Text>
              ) : null}
            </View>
            <View
              style={[styles.buyNowPill, { backgroundColor: theme.primary }]}
            >
              <Text style={styles.buyNowText}>Buy Now</Text>
            </View>
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  const renderReliabilityStrip = () => {
    const badges = [
      { icon: 'car-outline' as const, label: 'Fast Delivery' },
      { icon: 'shield-checkmark-outline' as const, label: 'Safe Payment' },
      { icon: 'refresh-outline' as const, label: '7 Days Return' },
      { icon: 'ribbon-outline' as const, label: '100% Authentic' },
    ];
    return (
      <View
        style={[
          styles.reliabilityWrap,
          {
            backgroundColor: theme.surface,
            borderColor: theme.border,
            borderRadius: theme.cardRadius,
          },
        ]}
      >
        {badges.map((b) => (
          <View key={b.label} style={styles.reliabilityItem}>
            <Ionicons name={b.icon} size={22} color={theme.primary} />
            <Text style={[styles.reliabilityText, { color: theme.text }]}>
              {b.label}
            </Text>
          </View>
        ))}
      </View>
    );
  };

  // Order sections dynamically to mirror each web theme's home.blade.php
  const renderThemeSections = () => {
    if (activeTheme === 'theme_aster') {
      return (
        <>
          {renderBannerSection()}
          {renderFlashDealSection()}
          {renderCategoriesSection()}
          {renderTopSellers()}
          {renderProductRow('Featured Deals', featuredDeals, undefined, () =>
            navigation.navigate('ProductList', {
              title: 'Featured Deals',
              mode: 'featured_deals',
            })
          )}
          {renderProductRow(
            'Recommended For You',
            featuredProducts,
            undefined,
            () =>
              navigation.navigate('ProductList', {
                title: 'Recommended For You',
                mode: 'featured',
              })
          )}
          {renderProductRow(
            'Top Rated Products',
            topRatedProducts,
            undefined,
            () =>
              navigation.navigate('ProductList', {
                title: 'Top Rated Products',
                mode: 'top_rated',
              })
          )}
          {renderProductRow(
            'Best Deal Just For You',
            latestProducts,
            undefined,
            () =>
              navigation.navigate('ProductList', {
                title: 'New Arrivals',
                mode: 'latest',
              })
          )}
          {renderHomeCategories()}
          {renderReliabilityStrip()}
        </>
      );
    }

    // Default theme section order (resources/themes/default/web-views/home.blade.php)
    return (
      <>
        {renderBannerSection()}
        {renderFlashDealSection()}
        {renderProductRow('Featured Products', featuredProducts, undefined, () =>
          navigation.navigate('ProductList', {
            title: 'Featured Products',
            mode: 'featured',
          })
        )}
        {renderCategoriesSection()}
        {renderProductRow(
          'Featured Deal',
          featuredDeals,
          'See the latest deals and exciting new offers!',
          () =>
            navigation.navigate('ProductList', {
              title: 'Featured Deals',
              mode: 'featured_deals',
            })
        )}
        {renderTopSellers()}
        {renderDealOfTheDay()}
        {renderProductRow('New Arrivals', latestProducts, undefined, () =>
          navigation.navigate('ProductList', {
            title: 'New Arrivals',
            mode: 'latest',
          })
        )}
        {renderProductRow('Best Sellings', bestSellingProducts, undefined, () =>
          navigation.navigate('ProductList', {
            title: 'Best Sellings',
            mode: 'best_sellings',
          })
        )}
        {renderProductRow('Top Rated', topRatedProducts, undefined, () =>
          navigation.navigate('ProductList', {
            title: 'Top Rated',
            mode: 'top_rated',
          })
        )}
        {renderHomeCategories()}
        {renderReliabilityStrip()}
      </>
    );
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: theme.background }]}
      edges={['top']}
    >
      {Number(config?.announcement?.status || 0) === 1 &&
      config?.announcement?.announcement ? (
        <View
          style={[
            styles.announcementBar,
            { backgroundColor: config.announcement.color || theme.primary },
          ]}
        >
          <Text
            style={[
              styles.announcementText,
              { color: config.announcement.text_color || '#FFFFFF' },
            ]}
            numberOfLines={1}
          >
            {config.announcement.announcement}
          </Text>
        </View>
      ) : null}

      {/* Top Header matching web */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: theme.surface,
            borderBottomWidth: 1,
            borderBottomColor: theme.border,
          },
        ]}
      >
        <View style={styles.headerRow}>
          <View style={styles.brandRow}>
            {logoUri ? (
              <Image
                source={{ uri: logoUri }}
                style={styles.logo}
                contentFit="contain"
                contentPosition="left center"
              />
            ) : (
              <Text style={[styles.brandText, { color: theme.primary }]}>
                {config?.company_name || 'MM Bazar'}
              </Text>
            )}
          </View>

          <TouchableOpacity
            activeOpacity={0.9}
            style={[styles.searchBar, { borderColor: theme.border }]}
            onPress={() =>
              navigation.navigate('ProductList', {
                title: 'Search Products',
                mode: 'search',
              })
            }
          >
            <Text style={styles.searchPlaceholder} numberOfLines={1}>
              Search items...
            </Text>
            <View
              style={[styles.searchBtn, { backgroundColor: theme.primary }]}
            >
              <Ionicons name="search" size={16} color="#FFFFFF" />
            </View>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() =>
            navigation.navigate('AddressManager', { selectMode: true })
          }
          style={styles.deliveryBar}
        >
          <Ionicons name="location" size={14} color={theme.primary} />
          <Text
            style={[styles.deliveryText, { color: theme.text }]}
            numberOfLines={1}
          >
            {selectedAddress
              ? `Delivering to ${selectedAddress.city || selectedAddress.village || 'your address'} (${selectedAddress.zip})`
              : 'Select Delivery Location'}
          </Text>
          <View
            style={[
              styles.etaTag,
              { backgroundColor: theme.primaryLight },
            ]}
          >
            <Ionicons name="flash" size={11} color={theme.primary} />
            <Text style={[styles.etaTagText, { color: theme.primary }]}>
              Fast Delivery
            </Text>
          </View>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loaderWrap}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.primary}
            />
          }
          contentContainerStyle={styles.scrollContent}
        >
          {renderThemeSections()}
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: {
    width: 48,
    height: 38,
  },
  brandText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  themePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  themePillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#111827',
  },
  searchBar: {
    flex: 1,
    backgroundColor: '#F8F9FA',
    borderWidth: 1,
    borderRadius: 8,
    paddingLeft: 10,
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  searchBtn: {
    width: 38,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchPlaceholder: {
    color: '#6C757D',
    fontSize: 13,
    flex: 1,
  },
  loaderWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: 24,
  },
  bannerList: {
    paddingTop: 14,
  },
  bannerPage: {
    width: SCREEN_WIDTH,
    paddingHorizontal: 14,
  },
  bannerCard: {
    width: '100%',
    height: 170,
    overflow: 'hidden',
    backgroundColor: '#E9ECEF',
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  section: {
    marginTop: 20,
  },
  sectionCard: {
    marginTop: 18,
    marginHorizontal: 12,
    paddingVertical: 14,
    borderWidth: 1,
  },
  horizontalPad: {
    paddingHorizontal: 16,
  },
  catItem: {
    width: 72,
    alignItems: 'center',
    gap: 6,
  },
  catIconWrap: {
    width: 60,
    height: 60,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  catIcon: {
    width: '100%',
    height: '100%',
  },
  catName: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
  sellerCard: {
    width: 110,
    padding: 10,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  sellerAvatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
  },
  sellerPlaceholder: {
    backgroundColor: '#F1F3F5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sellerName: {
    fontSize: 12,
    fontWeight: '600',
  },
  announcementBar: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  announcementText: {
    fontSize: 12,
    fontWeight: '600',
  },
  bannerDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
  },
  bannerDot: {
    height: 6,
    borderRadius: 3,
  },
  dealHeading: {
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 10,
  },
  dealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dealImgWrap: {
    width: 96,
    height: 96,
    borderRadius: 8,
    backgroundColor: '#F1F3F5',
    overflow: 'hidden',
  },
  dealImg: {
    width: '100%',
    height: '100%',
  },
  dealName: {
    fontSize: 14,
    fontWeight: '600',
  },
  dealPrice: {
    fontSize: 16,
    fontWeight: '800',
  },
  dealOldPrice: {
    fontSize: 12,
    textDecorationLine: 'line-through',
  },
  buyNowPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 6,
  },
  buyNowText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  reliabilityWrap: {
    marginTop: 20,
    marginHorizontal: 12,
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  reliabilityItem: {
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  reliabilityText: {
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  deliveryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    paddingTop: 6,
  },
  deliveryText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  etaTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  etaTagText: {
    fontSize: 10,
    fontWeight: '700',
  },
});
