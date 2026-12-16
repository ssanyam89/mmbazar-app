import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ProductCard } from '../components/ProductCard';
import { QuickCartBar } from '../components/QuickCartBar';
import { useAppConfig } from '../context/AppConfigContext';
import { RootStackParamList } from '../navigation/types';
import {
  fetchBestSellingProducts,
  fetchFeaturedDeals,
  fetchFeaturedProducts,
  fetchLatestProducts,
  fetchTopRatedProducts,
} from '../services/homeService';
import {
  fetchCategoryProducts,
  searchProducts,
} from '../services/productService';
import { ProductItem } from '../types/config';

type Props = NativeStackScreenProps<RootStackParamList, 'ProductList'>;

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_WIDTH = (SCREEN_WIDTH - 44) / 2;

export const ProductListScreen: React.FC<Props> = ({ route, navigation }) => {
  const { title, mode, categoryId, initialQuery } = route.params;
  const { theme } = useAppConfig();

  const [query, setQuery] = useState(initialQuery || '');
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(mode !== 'search' || Boolean(initialQuery));

  const loadProducts = useCallback(
    async (searchText?: string) => {
      try {
        setLoading(true);
        if (mode === 'category' && categoryId) {
          const list = await fetchCategoryProducts(categoryId);
          setProducts(list);
        } else if (mode === 'featured') {
          const res = await fetchFeaturedProducts(30, 1);
          setProducts(res.products || []);
        } else if (mode === 'latest') {
          const res = await fetchLatestProducts(30, 1);
          setProducts(res.products || []);
        } else if (mode === 'best_sellings') {
          const res = await fetchBestSellingProducts(30, 1);
          setProducts(res.products || []);
        } else if (mode === 'top_rated') {
          const res = await fetchTopRatedProducts(30, 1);
          setProducts(res.products || []);
        } else if (mode === 'featured_deals') {
          const list = await fetchFeaturedDeals();
          setProducts(list || []);
        } else if (mode === 'search') {
          const term = (searchText ?? query).trim();
          if (!term) {
            setProducts([]);
            return;
          }
          const list = await searchProducts(term, 30, 1);
          setProducts(list);
        }
      } finally {
        setLoading(false);
      }
    },
    [mode, categoryId, query]
  );

  useEffect(() => {
    if (mode !== 'search' || initialQuery) {
      loadProducts(initialQuery);
    }
  }, [mode, initialQuery, loadProducts]);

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
        <Text style={[styles.topTitle, { color: theme.text }]} numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.backBtn} />
      </View>

      {mode === 'search' ? (
        <View
          style={[
            styles.searchWrap,
            { backgroundColor: theme.surface, borderBottomColor: theme.border },
          ]}
        >
          <View style={[styles.searchBox, { borderColor: theme.border }]}>
            <Ionicons name="search-outline" size={18} color={theme.textMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => loadProducts(query)}
              placeholder="Search products..."
              placeholderTextColor={theme.textMuted}
              returnKeyType="search"
              autoFocus
              style={[styles.searchInput, { color: theme.text }]}
            />
            {query.length > 0 ? (
              <TouchableOpacity
                onPress={() => {
                  setQuery('');
                  setProducts([]);
                }}
              >
                <Ionicons
                  name="close-circle"
                  size={18}
                  color={theme.textMuted}
                />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : products.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="search-outline" size={48} color={theme.textMuted} />
          <Text style={[styles.emptyText, { color: theme.textMuted }]}>
            {mode === 'search'
              ? 'Type a product name and press search.'
              : 'No products found.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={products}
          numColumns={2}
          keyExtractor={(item) => String(item.id)}
          columnWrapperStyle={styles.row}
          contentContainerStyle={[styles.grid, { paddingBottom: 96 }]}
          showsVerticalScrollIndicator={false}
          initialNumToRender={8}
          windowSize={7}
          renderItem={({ item }) => (
            <ProductCard
              product={item}
              width={CARD_WIDTH}
              onPress={() =>
                navigation.navigate('ProductDetails', {
                  slug: item.slug,
                  initialProduct: item,
                })
              }
            />
          )}
        />
      )}
      <QuickCartBar bottom={16} />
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
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
  },
  searchWrap: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  searchBox: {
    height: 42,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 8,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
  },
  grid: {
    padding: 16,
    gap: 12,
  },
  row: {
    justifyContent: 'space-between',
  },
});
