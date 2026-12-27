import React, { useState } from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { API_BASE_URL } from '../config/env';
import { useToast } from '../context/ToastContext';
import { deleteAccount } from '../services/customerService';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAppConfig } from '../context/AppConfigContext';
import { useAuth } from '../context/AuthContext';
import { RootStackParamList } from '../navigation/types';
import { formatPrice } from '../utils/format';

export const AccountScreen: React.FC = () => {
  const { config, theme } = useAppConfig();
  const { user, isLoggedIn, logout } = useAuth();
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const { showToast } = useToast();
  const [deleting, setDeleting] = useState(false);

  // Policies and help pages are managed from the admin panel (Pages) and shown in an in-app browser
  const infoLinks: { label: string; icon: keyof typeof Ionicons.glyphMap; path: string }[] = [
    { label: 'Contact Us', icon: 'call-outline', path: '/contacts' },
    { label: 'About Us', icon: 'information-circle-outline', path: '/about-us' },
    { label: 'Privacy Policy', icon: 'shield-checkmark-outline', path: '/privacy-policy' },
    { label: 'Terms & Conditions', icon: 'document-text-outline', path: '/terms-and-condition' },
    { label: 'Return & Refund Policy', icon: 'return-down-back-outline', path: '/return-policy' },
    { label: 'Shipping Policy', icon: 'bicycle-outline', path: '/shipping-policy' },
  ];
  const openPage = (path: string) => {
    WebBrowser.openBrowserAsync(`${API_BASE_URL}${path}`).catch(() =>
      showToast({ type: 'error', message: 'Could not open the page.' })
    );
  };

  const confirmDeleteAccount = () => {
    if (!user) return;
    Alert.alert(
      'Delete account?',
      'Your account, saved addresses, cart and wishlist will be permanently deleted. Past order records are kept for tax purposes. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              setDeleting(true);
              await deleteAccount(user.id);
              await logout();
              showToast({ type: 'success', message: 'Your account has been deleted.' });
            } catch (e) {
              const message = e instanceof Error && e.message ? e.message : 'Could not delete the account. Please try again.';
              showToast({ type: 'error', message: /ongoing/i.test(message) ? 'You have an order on the way. Please try again after it is delivered or cancelled.' : message });
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign Out', style: 'destructive', onPress: () => logout() },
    ]);
  };

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: theme.background }]}
      edges={['top']}
    >
      <View
        style={[
          styles.header,
          { backgroundColor: theme.primary },
        ]}
      >
        {isLoggedIn && user ? (
          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={28} color={theme.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>
                {user.f_name} {user.l_name}
              </Text>
              <Text style={styles.contact}>
                {user.email || user.phone}
              </Text>
            </View>
          </View>
        ) : (
          <View style={styles.guestBox}>
            <Text style={styles.name}>Welcome to {config?.company_name || 'MM Bazar'}</Text>
            <Text style={styles.contact}>
              Sign in to manage your orders, addresses & wallet
            </Text>
            <TouchableOpacity
              onPress={() => navigation.navigate('Auth')}
              style={[styles.signInBtn, { backgroundColor: theme.secondary }]}
            >
              <Text style={styles.signInText}>Sign In / Register</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.body}>
        {isLoggedIn && user ? (
          <View style={styles.statsRow}>
            {Number(config?.wallet_status || 0) === 1 ? (
              <View
                style={[
                  styles.statCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderRadius: theme.cardRadius,
                  },
                ]}
              >
                <Text style={{ fontSize: 12, color: theme.textMuted }}>
                  Wallet Balance
                </Text>
                <Text style={[styles.statVal, { color: theme.primary }]}>
                  {formatPrice(Number(user.wallet_balance || 0), config)}
                </Text>
              </View>
            ) : null}

            {Number(config?.loyalty_point_status || 0) === 1 ? (
              <View
                style={[
                  styles.statCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderRadius: theme.cardRadius,
                  },
                ]}
              >
                <Text style={{ fontSize: 12, color: theme.textMuted }}>
                  Loyalty Points
                </Text>
                <Text style={[styles.statVal, { color: theme.primary }]}>
                  {user.loyalty_point || 0}
                </Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {isLoggedIn ? (
        <View
          style={[
            styles.menuCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderRadius: theme.cardRadius,
            },
          ]}
        >
          {isLoggedIn ? (
            <>
              <TouchableOpacity
                onPress={() => navigation.navigate('Orders')}
                style={styles.menuItem}
              >
                <Ionicons
                  name="receipt-outline"
                  size={20}
                  color={theme.primary}
                />
                <Text style={[styles.menuText, { color: theme.text, flex: 1 }]}>
                  My Orders
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={theme.textMuted}
                />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => navigation.navigate('AddressManager')}
                style={styles.menuItem}
              >
                <Ionicons
                  name="location-outline"
                  size={20}
                  color={theme.primary}
                />
                <Text style={[styles.menuText, { color: theme.text, flex: 1 }]}>
                  Saved Addresses
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={theme.textMuted}
                />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => navigation.navigate('ProfileEdit')}
                style={styles.menuItem}
              >
                <Ionicons
                  name="create-outline"
                  size={20}
                  color={theme.primary}
                />
                <Text style={[styles.menuText, { color: theme.text, flex: 1 }]}>
                  Edit Profile
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={16}
                  color={theme.textMuted}
                />
              </TouchableOpacity>
            </>
          ) : null}
        </View>
        ) : null}

        {isLoggedIn ? (
          <TouchableOpacity
            onPress={handleLogout}
            style={[
              styles.logoutBtn,
              {
                borderColor: '#DC2626',
                borderRadius: theme.cardRadius,
              },
            ]}
          >
            <Ionicons name="log-out-outline" size={18} color="#DC2626" />
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        ) : null}

        <View
          style={[
            styles.menuCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
              borderRadius: theme.cardRadius,
            },
          ]}
        >
          {infoLinks.map((link) => (
            <TouchableOpacity key={link.path} onPress={() => openPage(link.path)} style={styles.menuItem}>
              <Ionicons name={link.icon} size={20} color={theme.primary} />
              <Text style={[styles.menuText, { color: theme.text, flex: 1 }]}>{link.label}</Text>
              <Ionicons name="open-outline" size={16} color={theme.textMuted} />
            </TouchableOpacity>
          ))}
        </View>

        {isLoggedIn ? (
          <TouchableOpacity onPress={confirmDeleteAccount} disabled={deleting} style={styles.deleteBtn}>
            <Ionicons name="trash-outline" size={16} color="#DC2626" />
            <Text style={styles.deleteText}>{deleting ? 'Deleting account…' : 'Delete account'}</Text>
          </TouchableOpacity>
        ) : null}

        <Text style={[styles.version, { color: theme.textMuted }]}>
          Version {Constants.expoConfig?.version ?? '1.0.0'}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    marginTop: 4,
  },
  deleteText: { color: '#DC2626', fontSize: 14, fontWeight: '600' },
  version: { textAlign: 'center', fontSize: 12, marginTop: 4, marginBottom: 24 },
  header: {
    padding: 20,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  guestBox: {
    gap: 8,
  },
  name: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  contact: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
  },
  signInBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 4,
  },
  signInText: {
    color: '#111827',
    fontSize: 13,
    fontWeight: '700',
  },
  body: {
    padding: 16,
    gap: 14,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    padding: 14,
    borderWidth: 1,
    gap: 4,
  },
  statVal: {
    fontSize: 18,
    fontWeight: '800',
  },
  menuCard: {
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  menuText: {
    fontSize: 14,
    fontWeight: '500',
  },
  logoutBtn: {
    height: 46,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: {
    color: '#DC2626',
    fontSize: 14,
    fontWeight: '700',
  },
});
