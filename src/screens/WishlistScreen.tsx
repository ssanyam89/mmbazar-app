import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppConfig } from '../context/AppConfigContext';
import { useToast } from '../context/ToastContext';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../navigation/types';
import {
  fetchWishlist,
  removeFromWishlist,
  WishlistEntry,
} from '../services/customerService';
import {
  formatPrice,
  getDiscountedPrice,
  resolveImageUrl,
} from '../utils/format';

export const WishlistScreen: React.FC = () => {
  const { config, theme } = useAppConfig();
  const { showToast } = useToast();
  const { isLoggedIn } = useAuth();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const [items, setItems] = useState<WishlistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadWishlist = useCallback(async () => {
    if (!isLoggedIn) {
      setItems([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }
    try {
      const list = await fetchWishlist();
      setItems(list);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isLoggedIn]);

  useFocusEffect(
    useCallback(() => {
      loadWishlist();
    }, [loadWishlist])
  );

  const handleRemove = async (productId: number) => {
    try {
      await removeFromWishlist(productId);
      await loadWishlist();
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Could not remove item' });
    }
  };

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
        <Text style={[styles.headerTitle, { color: theme.text }]}>
          Wishlist ({items.length})
        </Text>
      </View>

      {!isLoggedIn ? (
        <View style={styles.center}>
          <Ionicons name="heart-outline" size={56} color={theme.textMuted} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            Sign in to view your wishlist
          </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate('Auth')}
            style={[
              styles.signInBtn,
              {
                backgroundColor: theme.primary,
                borderRadius: theme.cardRadius,
              },
            ]}
          >
            <Text style={styles.signInText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      ) : loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : items.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="heart-outline" size={56} color={theme.textMuted} />
          <Text style={[styles.emptyTitle, { color: theme.text }]}>
            Your wishlist is empty
          </Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => String(item.id)}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadWishlist();
              }}
              tintColor={theme.primary}
            />
          }
          contentContainerStyle={styles.list}
          renderItem={({ item }) => {
            const product = item.productFullInfo || item.product;
            if (!product) return null;
            const imgUri = resolveImageUrl(
              product.thumbnail_full_url,
              config?.base_urls?.product_thumbnail_url,
              product.thumbnail
            );
            const price = getDiscountedPrice(product);

            return (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() =>
                  navigation.navigate('ProductDetails', {
                    slug: product.slug,
                    initialProduct: product,
                  })
                }
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderRadius: theme.cardRadius,
                  },
                ]}
              >
                <View style={styles.thumbWrap}>
                  {imgUri ? (
                    <Image
                      source={{ uri: imgUri }}
                      style={styles.thumb}
                      contentFit="cover"
                    />
                  ) : (
                    <Ionicons
                      name="image-outline"
                      size={24}
                      color={theme.textMuted}
                    />
                  )}
                </View>

                <View style={styles.infoCol}>
                  <Text
                    style={[styles.name, { color: theme.text }]}
                    numberOfLines={2}
                  >
                    {product.name}
                  </Text>
                  <Text style={[styles.price, { color: theme.primary }]}>
                    {formatPrice(price, config)}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => handleRemove(product.id)}
                  style={styles.removeBtn}
                >
                  <Ionicons name="heart" size={22} color="#DC2626" />
                </TouchableOpacity>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    height: 52,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  signInBtn: {
    paddingHorizontal: 24,
    paddingVertical: 10,
  },
  signInText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  list: {
    padding: 12,
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderWidth: 1,
    gap: 12,
  },
  thumbWrap: {
    width: 72,
    height: 72,
    borderRadius: 8,
    backgroundColor: '#F1F3F5',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumb: { width: '100%', height: '100%' },
  infoCol: {
    flex: 1,
    gap: 4,
  },
  name: {
    fontSize: 14,
    fontWeight: '600',
  },
  price: {
    fontSize: 15,
    fontWeight: '700',
  },
  removeBtn: {
    padding: 8,
  },
});
