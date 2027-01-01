import React from 'react';
import {
  ActivityIndicator,
  Animated,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useAppConfig } from '../context/AppConfigContext';
import { useCart } from '../context/CartContext';
import { HomeScreen } from '../screens/HomeScreen';
import { CategoriesScreen } from '../screens/CategoriesScreen';
import { CartScreen } from '../screens/CartScreen';
import { WishlistScreen } from '../screens/WishlistScreen';
import { AccountScreen } from '../screens/AccountScreen';
import { AuthScreen } from '../screens/AuthScreen';
import { CheckoutScreen } from '../screens/CheckoutScreen';
import { AddressManagerScreen } from '../screens/AddressManagerScreen';
import { OrdersScreen } from '../screens/OrdersScreen';
import { OrderDetailsScreen } from '../screens/OrderDetailsScreen';
import { ProfileEditScreen } from '../screens/ProfileEditScreen';
import { ProductDetailsScreen } from '../screens/ProductDetailsScreen';
import { ProductListScreen } from '../screens/ProductListScreen';
import { RootStackParamList, TabParamList } from './types';
import { INTRO_BG } from '../components/IntroSplash';
import { usePop } from '../components/anim';

/** Tab icon: filled + a small bounce when the tab is chosen; the cart icon also bounces when items are added. */
const TabIcon: React.FC<{
  outline: keyof typeof Ionicons.glyphMap;
  filled: keyof typeof Ionicons.glyphMap;
  focused: boolean;
  color: string;
  size: number;
  bumpKey?: number;
}> = ({ outline, filled, focused, color, size, bumpKey }) => {
  // count only the moments the tab becomes active, so the tab being left does not bounce
  const focusCount = React.useRef(0);
  const wasFocused = React.useRef(focused);
  if (focused && !wasFocused.current) focusCount.current += 1;
  wasFocused.current = focused;
  const focusPop = usePop(focusCount.current, 1.15);
  const bump = usePop(bumpKey ?? 0, 1.3);
  return (
    <Animated.View style={{ transform: [{ scale: focusPop }, { scale: bump }] }}>
      <Ionicons name={focused ? filled : outline} size={size} color={color} />
    </Animated.View>
  );
};

const Tab = createBottomTabNavigator<TabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

const MainTabs: React.FC = () => {
  const { theme } = useAppConfig();
  const { cartCount } = useCart();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: theme.primary,
        tabBarInactiveTintColor: theme.textMuted,
        tabBarStyle: {
          backgroundColor: theme.surface,
          borderTopColor: theme.border,
        },
        tabBarIcon: ({ color, size, focused }) => {
          const icons: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
            Home: ['home-outline', 'home'],
            Categories: ['grid-outline', 'grid'],
            Cart: ['cart-outline', 'cart'],
            Wishlist: ['heart-outline', 'heart'],
            Account: ['person-outline', 'person'],
          };
          const [outline, filled] = icons[route.name] || ['ellipse-outline', 'ellipse'];
          return (
            <TabIcon
              outline={outline}
              filled={filled}
              focused={focused}
              color={color}
              size={size}
              bumpKey={route.name === 'Cart' ? cartCount : undefined}
            />
          );
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Categories" component={CategoriesScreen} />
      <Tab.Screen
        name="Cart"
        component={CartScreen}
        options={{
          tabBarBadge: cartCount > 0 ? cartCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: theme.primary,
            color: '#FFFFFF',
            fontSize: 10,
          },
        }}
      />
      <Tab.Screen name="Wishlist" component={WishlistScreen} />
      <Tab.Screen name="Account" component={AccountScreen} />
    </Tab.Navigator>
  );
};

export const RootNavigator: React.FC = () => {
  const { config, loading, error, theme, refreshConfig } = useAppConfig();

  if (loading && !config) {
    return (
      // normally hidden behind the intro animation; same brand colour in case it shows for a moment
      <View style={[styles.center, { backgroundColor: INTRO_BG }]}>
        <ActivityIndicator size="large" color="#FFFFFF" />
      </View>
    );
  }

  if (error && !config) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Ionicons name="cloud-offline-outline" size={52} color={theme.primary} />
        <Text style={[styles.title, { color: theme.text }]}>
          Connection Error
        </Text>
        <Text style={[styles.statusText, { color: theme.textMuted }]}>
          {error}
        </Text>
        <TouchableOpacity
          onPress={refreshConfig}
          style={[styles.retryBtn, { backgroundColor: theme.primary }]}
        >
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (config?.maintenance_mode?.maintenance_status === 1) {
    return (
      <View style={[styles.center, { backgroundColor: theme.background }]}>
        <Ionicons name="construct-outline" size={56} color={theme.primary} />
        <Text style={[styles.title, { color: theme.text }]}>
          {config.maintenance_mode.maintenance_messages?.maintenance_message ||
            'Under Maintenance'}
        </Text>
        <Text style={[styles.statusText, { color: theme.textMuted }]}>
          {config.maintenance_mode.maintenance_messages?.message_body ||
            'We are updating our store. Please check back shortly.'}
        </Text>
        <TouchableOpacity
          onPress={refreshConfig}
          style={[styles.retryBtn, { backgroundColor: theme.primary }]}
        >
          <Text style={styles.retryText}>Check Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="MainTabs" component={MainTabs} />
        <Stack.Screen name="ProductDetails" component={ProductDetailsScreen} />
        <Stack.Screen name="ProductList" component={ProductListScreen} />
        <Stack.Screen name="Checkout" component={CheckoutScreen} />
        <Stack.Screen name="AddressManager" component={AddressManagerScreen} />
        <Stack.Screen name="Orders" component={OrdersScreen} />
        <Stack.Screen name="OrderDetails" component={OrderDetailsScreen} />
        <Stack.Screen name="ProfileEdit" component={ProfileEditScreen} />
        <Stack.Screen
          name="Auth"
          component={AuthScreen}
          options={{ presentation: 'modal' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  statusText: {
    fontSize: 13,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: 8,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});
