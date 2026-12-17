import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Dimensions,
  FlatList,
  Linking,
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
import { useAuth } from '../context/AuthContext';
import { useAppConfig } from '../context/AppConfigContext';
import { ProductListMode, RootStackParamList } from '../navigation/types';
import { ProductCard } from '../components/ProductCard';
import { QuickCartBar } from '../components/QuickCartBar';
import {
  fetchBanners,
  fetchBestSellingProducts,
  fetchCategories,
  fetchFeaturedDeals,
  fetchFeaturedProducts,
  fetchFlashDeal,
  fetchFlashDealProducts,
  fetchHomeCategories,
  fetchLatestProducts,
  fetchTopRatedProducts,
  HomeCategoryBlock,
} from '../services/homeService';
import { BannerItem, CategoryItem, ProductItem } from '../types/config';
import { readCache, writeCache } from '../utils/cache';
import { resolveImageUrl } from '../utils/format';
import { DELIVERY } from '../config/delivery';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const PAD = 12;
const RAIL_CARD = 138;
const CACHE_KEY = 'quick_home';
/** The small banner under the main banner (Footer banner) is not shown in the app. */
const SHOW_PROMO_BANNERS = false;

/** Everything the home page shows: the same sections and admin data as the website home. */
interface HomeData {
  mainBanners: BannerItem[];
  promoBanners: BannerItem[];
  categories: CategoryItem[];
  flashTitle: string;
  flashProducts: ProductItem[];
  featured: ProductItem[];
  bestSelling: ProductItem[];
  homeCategories: HomeCategoryBlock[];
  latest: ProductItem[];
  topRated: ProductItem[];
  featuredDeals: ProductItem[];
}

const EMPTY: HomeData = {
  mainBanners: [],
  promoBanners: [],
  categories: [],
  flashTitle: '',
  flashProducts: [],
  featured: [],
  bestSelling: [],
  homeCategories: [],
  latest: [],
  topRated: [],
  featuredDeals: [],
};

function value<T>(r: PromiseSettledResult<T>, fallback: T): T {
  return r.status === 'fulfilled' && r.value ? r.value : fallback;
}

async function loadHomeFromServer(): Promise<HomeData> {
  const [banners, categories, flash, featured, bestSelling, homeCats, latest, topRated, deals] =
    await Promise.allSettled([
      fetchBanners('all'),
      fetchCategories(),
      fetchFlashDeal(),
      fetchFeaturedProducts(12, 1),
      fetchBestSellingProducts(12, 1),
      fetchHomeCategories(),
      fetchLatestProducts(12, 1),
      fetchTopRatedProducts(12, 1),
      fetchFeaturedDeals(),
    ]);

  const allBanners = Array.isArray(value(banners, [])) ? value(banners, []) : [];
  const flashDeal = value(flash, null);
  let flashProducts: ProductItem[] = [];
  if (flashDeal?.id) {
    try {
      flashProducts = await fetchFlashDealProducts(flashDeal.id);
    } catch {
      flashProducts = [];
    }
  }

  return {
    mainBanners: allBanners.filter((b) => b.banner_type === 'Main Banner' || b.banner_type === 'main_banner'),
    promoBanners: allBanners.filter((b) => b.banner_type === 'Footer Banner' || b.banner_type === 'footer_banner'),
    categories: value(categories, []),
    flashTitle: flashDeal?.title || '',
    flashProducts,
    featured: value(featured, { products: [] }).products || [],
    bestSelling: value(bestSelling, { products: [] }).products || [],
    homeCategories: (value(homeCats, []) || []).filter((c) => c.products?.length),
    latest: value(latest, { products: [] }).products || [],
    topRated: value(topRated, { products: [] }).products || [],
    featuredDeals: Array.isArray(value(deals, [])) ? value(deals, []) : [],
  };
}

export const QuickHomeScreen: React.FC = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { config, theme, refreshConfig } = useAppConfig();
  const { selectedAddress } = useAddress();
  const { isLoggedIn, user } = useAuth();
  // "Sanyam Sharma" -> "SS"; guests see the person icon
  const initials = isLoggedIn
    ? [user?.f_name, user?.l_name]
        .map((n) => (n || '').trim().charAt(0))
        .filter(Boolean)
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : '';

  const [data, setData] = useState<HomeData>(EMPTY);
  const [ready, setReady] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [heroIndex, setHeroIndex] = useState(0);
  const heroRef = useRef<FlatList<BannerItem>>(null);

  const load = useCallback(async () => {
    try {
      const fresh = await loadHomeFromServer();
      setData(fresh);
      writeCache(CACHE_KEY, fresh);
      // warm the image cache so banners appear instantly next time
      const urls = fresh.mainBanners
        .map((b) => resolveImageUrl(b.photo_full_url, config?.base_urls?.banner_image_url, b.photo))
        .filter((u): u is string => !!u);
      if (urls.length) Image.prefetch(urls).catch(() => undefined);
    } finally {
      setReady(true);
      setRefreshing(false);
    }
  }, [config?.base_urls?.banner_image_url]);

  useEffect(() => {
    let alive = true;
    // cache first: the last home page appears immediately, then fresh data replaces it
    readCache<HomeData>(CACHE_KEY).then((cached) => {
      if (alive && cached) {
        setData((cur) => (cur === EMPTY ? { ...EMPTY, ...cached } : cur));
        setReady(true);
      }
    });
    load();
    return () => {
      alive = false;
    };
  }, [load]);

  // hero autoplay, like the website
  useEffect(() => {
    if (data.mainBanners.length < 2) return;
    const t = setInterval(() => {
      setHeroIndex((i) => {
        const next = (i + 1) % data.mainBanners.length;
        heroRef.current?.scrollToIndex({ index: next, animated: true });
        return next;
      });
    }, 5000);
    return () => clearInterval(t);
  }, [data.mainBanners.length]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshConfig(), load()]);
  };

  const openList = (title: string, mode: ProductListMode, categoryId?: number) =>
    navigation.navigate('ProductList', { title, mode, categoryId });

  const openProduct = (p: ProductItem) =>
    navigation.navigate('ProductDetails', { slug: p.slug, initialProduct: p });

  const onBannerPress = (b: BannerItem) => {
    if (b.resource_type === 'product' && b.product?.slug) {
      openProduct(b.product);
    } else if (b.resource_type === 'category' && b.resource_id) {
      openList('Products', 'category', b.resource_id);
    } else if (b.url && /^https?:\/\//.test(b.url)) {
      Linking.openURL(b.url).catch(() => undefined);
    }
  };

  const bannerUri = (b: BannerItem) =>
    resolveImageUrl(b.photo_full_url, config?.base_urls?.banner_image_url, b.photo);

  const heroWidth = SCREEN_WIDTH - PAD * 2;

  const rails = useMemo(() => {
    const list: { key: string; title: string; products: ProductItem[]; onSeeAll?: () => void }[] = [];
    if (data.flashProducts.length)
      list.push({ key: 'flash', title: data.flashTitle || 'Flash deals', products: data.flashProducts });
    list.push({ key: 'featured', title: 'Featured products', products: data.featured, onSeeAll: () => openList('Featured products', 'featured') });
    list.push({ key: 'best', title: 'Best selling', products: data.bestSelling, onSeeAll: () => openList('Best selling', 'best_sellings') });
    data.homeCategories.forEach((c) =>
      list.push({ key: `cat-${c.id}`, title: c.name, products: c.products, onSeeAll: () => openList(c.name, 'category', c.id) })
    );
    list.push({ key: 'latest', title: 'New arrivals', products: data.latest, onSeeAll: () => openList('New arrivals', 'latest') });
    list.push({ key: 'top', title: 'Top rated', products: data.topRated, onSeeAll: () => openList('Top rated', 'top_rated') });
    if (data.featuredDeals.length)
      list.push({ key: 'deals', title: 'Featured deals', products: data.featuredDeals, onSeeAll: () => openList('Featured deals', 'featured_deals') });
    return list.filter((r) => r.products.length > 0);
    // openList only uses navigation, which is stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data]);

  const announcementOn =
    Number(config?.announcement?.status || 0) === 1 && !!config?.announcement?.announcement;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top']}>
      {announcementOn ? (
        <View style={[styles.announcement, { backgroundColor: config?.announcement?.color || theme.primary }]}>
          <Text
            style={[styles.announcementText, { color: config?.announcement?.text_color || '#FFFFFF' }]}
            numberOfLines={1}
          >
            {config?.announcement?.announcement}
          </Text>
        </View>
      ) : null}

      {/* Header: delivery location + search (same as the website top bar) */}
      <View style={[styles.header, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.deliveryRow}
          onPress={() => navigation.navigate('AddressManager', { selectMode: true })}
        >
          <View style={{ flex: 1 }}>
            <View style={styles.deliveryTitleRow}>
              <Text style={[styles.deliveryTitle, { color: theme.text }]}>{DELIVERY.title}</Text>
              <View style={[styles.etaBadge, { backgroundColor: theme.primaryLight }]}>
                <Ionicons name="time-outline" size={11} color={theme.primary} />
                <Text style={[styles.etaBadgeText, { color: theme.primary }]}>{DELIVERY.short}</Text>
              </View>
            </View>
            <View style={styles.deliveryAddrRow}>
              <Text style={[styles.deliveryAddr, { color: theme.textMuted }]} numberOfLines={1}>
                {selectedAddress
                  ? [selectedAddress.village, selectedAddress.city, selectedAddress.zip].filter(Boolean).join(', ')
                  : 'Select your location'}
              </Text>
              <Ionicons name="chevron-down" size={14} color={theme.textMuted} />
            </View>
          </View>
          <TouchableOpacity
            onPress={() => navigation.navigate('MainTabs', { screen: 'Account' })}
            style={[styles.accountBtn, { backgroundColor: initials ? theme.primary : theme.background }]}
            accessibilityLabel="Account"
          >
            {initials ? (
              <Text style={styles.initials}>{initials}</Text>
            ) : (
              <Ionicons name="person" size={18} color={theme.text} />
            )}
          </TouchableOpacity>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => navigation.navigate('ProductList', { title: 'Search products', mode: 'search' })}
          style={[styles.search, { backgroundColor: theme.background, borderColor: theme.border }]}
        >
          <Ionicons name="search" size={16} color={theme.textMuted} />
          <Text style={[styles.searchText, { color: theme.textMuted }]}>Search for products...</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 96 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.primary} />}
      >
        {!ready ? <HomeSkeleton color={theme.border} /> : null}

        {/* Hero banners (Admin -> Banner setup -> Main banner) */}
        {data.mainBanners.length ? (
          <View style={{ marginTop: PAD }}>
            <FlatList
              ref={heroRef}
              data={data.mainBanners}
              horizontal
              pagingEnabled
              snapToInterval={heroWidth + 10}
              decelerationRate="fast"
              showsHorizontalScrollIndicator={false}
              keyExtractor={(b) => String(b.id)}
              contentContainerStyle={{ paddingHorizontal: PAD, gap: 10 }}
              getItemLayout={(_, index) => ({ length: heroWidth + 10, offset: (heroWidth + 10) * index, index })}
              onMomentumScrollEnd={(e) =>
                setHeroIndex(Math.round(e.nativeEvent.contentOffset.x / (heroWidth + 10)))
              }
              renderItem={({ item }) => {
                const uri = bannerUri(item);
                return (
                  <TouchableOpacity activeOpacity={0.95} onPress={() => onBannerPress(item)}>
                    <View style={[styles.hero, { width: heroWidth, borderRadius: theme.bannerRadius }]}>
                      {uri ? (
                        <Image source={{ uri }} style={styles.fill} contentFit="cover" cachePolicy="memory-disk" />
                      ) : null}
                    </View>
                  </TouchableOpacity>
                );
              }}
            />
            {data.mainBanners.length > 1 ? (
              <View style={styles.dots}>
                {data.mainBanners.map((b, i) => (
                  <View
                    key={b.id}
                    style={[
                      styles.dot,
                      { backgroundColor: i === heroIndex ? theme.primary : theme.border, width: i === heroIndex ? 16 : 6 },
                    ]}
                  />
                ))}
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Promo banners (Admin -> Banner setup -> Footer banner): switched off in the app, set SHOW_PROMO_BANNERS to true to bring them back */}
        {SHOW_PROMO_BANNERS && data.promoBanners.length ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: PAD, gap: 10, marginTop: 10 }}
          >
            {data.promoBanners.slice(0, 3).map((b) => {
              const uri = bannerUri(b);
              const w = data.promoBanners.length === 1 ? heroWidth : heroWidth * 0.85;
              return (
                <TouchableOpacity key={b.id} activeOpacity={0.95} onPress={() => onBannerPress(b)}>
                  <View style={[styles.promo, { width: w, borderRadius: theme.cardRadius }]}>
                    {uri ? <Image source={{ uri }} style={styles.fill} contentFit="contain" cachePolicy="memory-disk" /> : null}
                  </View>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : null}

        {/* Shop by category */}
        {data.categories.length ? (
          <View style={styles.section}>
            <SectionHead
              title="Shop by category"
              color={theme.text}
              linkColor={theme.primary}
              onSeeAll={() => navigation.navigate('MainTabs', { screen: 'Categories' })}
            />
            <View style={styles.catGrid}>
              {data.categories.slice(0, 12).map((c) => {
                const uri = resolveImageUrl(c.icon_full_url, config?.base_urls?.category_image_url, c.icon);
                return (
                  <TouchableOpacity
                    key={c.id}
                    style={styles.catItem}
                    activeOpacity={0.85}
                    onPress={() => openList(c.name, 'category', c.id)}
                  >
                    <View style={[styles.catImg, { backgroundColor: theme.primaryLight }]}>
                      {uri ? (
                        <Image source={{ uri }} style={styles.catIcon} contentFit="contain" cachePolicy="memory-disk" />
                      ) : (
                        <Ionicons name="grid-outline" size={22} color={theme.primary} />
                      )}
                    </View>
                    <Text style={[styles.catName, { color: theme.text }]} numberOfLines={2}>
                      {c.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Product rows, same order as the website home */}
        {rails.map((rail) => (
          <View key={rail.key} style={styles.section}>
            <SectionHead title={rail.title} color={theme.text} linkColor={theme.primary} onSeeAll={rail.onSeeAll} />
            <FlatList
              data={rail.products}
              horizontal
              showsHorizontalScrollIndicator={false}
              keyExtractor={(p) => `${rail.key}-${p.id}`}
              contentContainerStyle={{ paddingHorizontal: PAD, gap: 10 }}
              initialNumToRender={4}
              windowSize={5}
              renderItem={({ item }) => (
                <ProductCard product={item} width={RAIL_CARD} onPress={() => openProduct(item)} />
              )}
            />
          </View>
        ))}
      </ScrollView>

      <QuickCartBar />
    </SafeAreaView>
  );
};

const SectionHead: React.FC<{ title: string; color: string; linkColor: string; onSeeAll?: () => void }> = ({
  title,
  color,
  linkColor,
  onSeeAll,
}) => (
  <View style={styles.sectionHead}>
    <Text style={[styles.sectionTitle, { color }]} numberOfLines={1}>
      {title}
    </Text>
    {onSeeAll ? (
      <TouchableOpacity onPress={onSeeAll} hitSlop={8}>
        <Text style={[styles.seeAll, { color: linkColor }]}>See all</Text>
      </TouchableOpacity>
    ) : null}
  </View>
);

/** Grey placeholders shown only on the very first open (afterwards the cache is shown). */
const HomeSkeleton: React.FC<{ color: string }> = ({ color }) => (
  <View style={{ padding: PAD, gap: 14 }}>
    <View style={[styles.skelHero, { backgroundColor: color }]} />
    <View style={styles.catGrid}>
      {Array.from({ length: 8 }).map((_, i) => (
        <View key={i} style={styles.catItem}>
          <View style={[styles.catImg, { backgroundColor: color }]} />
        </View>
      ))}
    </View>
  </View>
);

const CAT_COLS = 4;
const CAT_W = (SCREEN_WIDTH - PAD * 2 - 10 * (CAT_COLS - 1)) / CAT_COLS;

const styles = StyleSheet.create({
  safe: { flex: 1 },
  announcement: { paddingVertical: 6, paddingHorizontal: 12 },
  announcementText: { fontSize: 12, fontWeight: '600', textAlign: 'center' },
  header: { paddingHorizontal: PAD, paddingTop: 6, paddingBottom: 8, borderBottomWidth: 1, gap: 6 },
  deliveryRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  deliveryTitle: { fontSize: 17, fontWeight: '800' },
  deliveryTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  etaBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  etaBadgeText: { fontSize: 11, fontWeight: '800' },
  deliveryAddrRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  deliveryAddr: { fontSize: 12.5, flexShrink: 1 },
  accountBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  search: {
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
  },
  searchText: { fontSize: 13 },
  initials: { color: '#FFFFFF', fontSize: 14, fontWeight: '800', letterSpacing: 0.5 },
  hero: { aspectRatio: 2, overflow: 'hidden', backgroundColor: '#E5E7EB' },
  fill: { width: '100%', height: '100%' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 5, marginTop: 8 },
  dot: { height: 6, borderRadius: 3 },
  promo: { aspectRatio: 4.15, overflow: 'hidden', backgroundColor: '#E5E7EB' },
  section: { marginTop: 18 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: PAD,
    marginBottom: 10,
  },
  sectionTitle: { fontSize: 17, fontWeight: '800', flexShrink: 1 },
  seeAll: { fontSize: 13, fontWeight: '700' },
  catGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: PAD, gap: 10 },
  catItem: { width: CAT_W, alignItems: 'center', gap: 6 },
  catImg: { width: CAT_W, height: CAT_W, borderRadius: 16, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  catIcon: { width: '76%', height: '76%' },
  catName: { fontSize: 11.5, fontWeight: '600', textAlign: 'center', minHeight: 28 },
  skelHero: { width: '100%', aspectRatio: 2, borderRadius: 16 },
});
