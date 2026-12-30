import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  getCurrentCoords,
  guessAddress,
  hasLocationPermission,
  requestLocationPermission,
} from '../utils/location';
import { useAddress } from '../context/AddressContext';
import { useAppConfig } from '../context/AppConfigContext';
import { useToast } from '../context/ToastContext';
import { RootStackParamList } from '../navigation/types';
import {
  addAddress,
  AddressItem,
  deleteAddress,
  DeliveryQuote,
  fetchDeliveryQuote,
  hasLocation,
  updateAddress,
} from '../services/customerService';

type Props = NativeStackScreenProps<RootStackParamList, 'AddressManager'>;

const ADDRESS_TYPES = ['home', 'office', 'other'] as const;

export const AddressManagerScreen: React.FC<Props> = ({
  route,
  navigation,
}) => {
  const selectMode = route.params?.selectMode ?? false;
  const { theme } = useAppConfig();
  const { showToast } = useToast();
  const { addresses, selectedAddress, loading, refreshAddresses, selectAddress } =
    useAddress();

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const [addressType, setAddressType] = useState<string>('home');
  const [contactName, setContactName] = useState('');
  const [phone, setPhone] = useState('');
  const [addressLine, setAddressLine] = useState('');
  // Village / City (required, saved as city) + Locality (optional, saved as village)
  const [city, setCity] = useState('');
  const [locality, setLocality] = useState('');
  const [zip, setZip] = useState('');
  const [country, setCountry] = useState('India');
  // Exact delivery location (phone GPS): decides the delivery charge from the nearest store
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [quote, setQuote] = useState<DeliveryQuote | null>(null);

  const showQuote = async (lat: number, lng: number) => {
    try {
      setQuote(await fetchDeliveryQuote(lat, lng));
    } catch {
      setQuote(null);
    }
  };

  // true when the location was picked up by itself (so the hint can say "your current location")
  const [autoLocated, setAutoLocated] = useState(false);
  const formOpenedAt = useRef(0);

  /** Fills only the empty fields from the GPS point (city, PIN, locality, street). */
  const fillFromLocation = async (next: { lat: number; lng: number }) => {
    const guess = await guessAddress(next);
    if (!guess) return;
    setCity((v) => v || guess.city || '');
    setZip((v) => v || (guess.zip || '').replace(/\D/g, '').slice(0, 6));
    setLocality((v) => v || guess.locality || '');
    setAddressLine((v) => v || guess.address || '');
  };

  const useCurrentLocation = async () => {
    try {
      setLocating(true);
      const permission = await requestLocationPermission();
      if (!permission.granted) {
        showToast({ type: 'error', message: 'Location permission is off. Allow it in Settings to get the exact delivery charge.' });
        return;
      }
      const next = await getCurrentCoords({ maxAgeMs: 0 });
      if (!next) {
        showToast({ type: 'error', message: 'Could not get your location. Please turn on GPS and try again.' });
        return;
      }
      setCoords(next);
      setAutoLocated(false);
      showQuote(next.lat, next.lng);
      fillFromLocation(next);
    } finally {
      setLocating(false);
    }
  };

  // New address: pick up the current location by itself when the permission is already given
  useEffect(() => {
    if (!showForm || editingId || coords) return;
    const openedAt = Date.now();
    formOpenedAt.current = openedAt;
    let alive = true;
    (async () => {
      if (!(await hasLocationPermission())) return;
      setLocating(true);
      const next = await getCurrentCoords();
      if (!alive || formOpenedAt.current !== openedAt) return;
      setLocating(false);
      if (!next) return;
      setCoords((current) => current ?? next);
      setAutoLocated(true);
      showQuote(next.lat, next.lng);
      fillFromLocation(next);
    })().finally(() => alive && setLocating(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showForm, editingId]);

  const resetForm = () => {
    setEditingId(null);
    setAddressType('home');
    setContactName('');
    setPhone('');
    setAddressLine('');
    setCity('');
    setLocality('');
    setZip('');
    setCountry('India');
    setCoords(null);
    setQuote(null);
    setAutoLocated(false);
  };

  const openEdit = (item: AddressItem) => {
    setEditingId(item.id);
    setAddressType(item.address_type || 'home');
    setContactName(item.contact_person_name || '');
    setPhone(String(item.phone || '').replace(/\D/g, '').slice(-10));
    setAddressLine(item.address || '');
    setCity(item.city || '');
    setLocality(item.village || '');
    setZip(item.zip || '');
    setCountry(item.country || 'India');
    if (hasLocation(item.latitude, item.longitude)) {
      const saved = { lat: Number(item.latitude), lng: Number(item.longitude) };
      setCoords(saved);
      showQuote(saved.lat, saved.lng);
    } else {
      setCoords(null);
      setQuote(null);
    }
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!contactName.trim() || !phone.trim() || !addressLine.trim()) {
      showToast({ type: 'error', message: 'Please fill in Full Name, Phone Number and House / Flat / Street.' });
      return;
    }
    if (!/^\d{10}$/.test(phone.trim())) {
      showToast({ type: 'error', message: 'Please enter a valid 10 digit mobile number.' });
      return;
    }

    try {
      setSaving(true);
      // no location on the address yet: take the current one (only if permission was given)
      let point = coords;
      if (!point) {
        point = await getCurrentCoords({ timeoutMs: 6000 });
      }
      // without the map location we need Village / City and PIN to find the address
      if (!point && (!city.trim() || !zip.trim())) {
        showToast({
          type: 'error',
          message: 'Please fill in Village / City and PIN Code, or tap "Use my current location".',
        });
        return;
      }
      const payload = {
        contact_person_name: contactName.trim(),
        address_type: addressType,
        address: addressLine.trim(),
        village: locality.trim(),
        city: city.trim(),
        zip: zip.trim(),
        country: country.trim() || 'India',
        phone: phone.trim(),
        latitude: point ? point.lat.toFixed(7) : '0',
        longitude: point ? point.lng.toFixed(7) : '0',
      };

      if (editingId) {
        await updateAddress({ id: editingId, ...payload });
      } else {
        await addAddress(payload);
      }

      setShowForm(false);
      resetForm();
      await refreshAddresses();
    } catch (err) {
      showToast({ type: 'error', message: err instanceof Error ? err.message : 'Could not save address' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item: AddressItem) => {
    Alert.alert(
      'Delete Address',
      `Delete "${item.contact_person_name}" (${item.address_type})?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteAddress(item.id);
              await refreshAddresses();
            } catch (err) {
              showToast({
                type: 'error',
                message: err instanceof Error ? err.message : 'Could not delete address',
              });
            }
          },
        },
      ]
    );
  };

  const getTypeIcon = (type?: string): keyof typeof Ionicons.glyphMap => {
    if (type === 'office') return 'briefcase-outline';
    if (type === 'other') return 'location-outline';
    return 'home-outline';
  };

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
        <Text style={[styles.topTitle, { color: theme.text }]}>
          {selectMode ? 'Select Delivery Address' : 'Address Manager'}
        </Text>
        <TouchableOpacity
          onPress={() => {
            if (showForm) {
              setShowForm(false);
              resetForm();
            } else {
              resetForm();
              setShowForm(true);
            }
          }}
          style={styles.addHeaderBtn}
        >
          <Ionicons
            name={showForm ? 'close' : 'add'}
            size={22}
            color={theme.primary}
          />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll}>
          {showForm ? (
            <View
              style={[
                styles.card,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                  borderRadius: theme.cardRadius,
                },
              ]}
            >
              <Text style={[styles.formHeading, { color: theme.text }]}>
                {editingId ? 'Edit Address' : 'Add New Address'}
              </Text>

              <View style={styles.typeRow}>
                {ADDRESS_TYPES.map((t) => {
                  const active = addressType === t;
                  return (
                    <TouchableOpacity
                      key={t}
                      onPress={() => setAddressType(t)}
                      style={[
                        styles.typeChip,
                        {
                          backgroundColor: active
                            ? theme.primary
                            : theme.background,
                          borderColor: active ? theme.primary : theme.border,
                        },
                      ]}
                    >
                      <Ionicons
                        name={getTypeIcon(t)}
                        size={14}
                        color={active ? '#FFFFFF' : theme.text}
                      />
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '700',
                          color: active ? '#FFFFFF' : theme.text,
                          textTransform: 'capitalize',
                        }}
                      >
                        {t}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TextInput
                value={contactName}
                onChangeText={setContactName}
                placeholder="Full Name *"
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.input,
                  { color: theme.text, borderColor: theme.border },
                ]}
              />
              <TextInput
                value={phone}
                onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))}
                placeholder="Phone Number (10 digits) *"
                placeholderTextColor={theme.textMuted}
                keyboardType="number-pad"
                maxLength={10}
                style={[
                  styles.input,
                  { color: theme.text, borderColor: theme.border },
                ]}
              />
              <TextInput
                value={addressLine}
                onChangeText={setAddressLine}
                placeholder="House / Flat / Street / Landmark *"
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.input,
                  { color: theme.text, borderColor: theme.border },
                ]}
              />
              <View style={[styles.locBox, { borderColor: coords ? theme.primary : theme.border }]}>
                <TouchableOpacity
                  style={[styles.locBtn, { backgroundColor: theme.primaryLight }]}
                  onPress={useCurrentLocation}
                  disabled={locating}
                  activeOpacity={0.8}
                >
                  {locating ? (
                    <ActivityIndicator size="small" color={theme.primary} />
                  ) : (
                    <Ionicons name={coords ? 'checkmark-circle' : 'locate'} size={18} color={theme.primary} />
                  )}
                  <Text style={[styles.locBtnText, { color: theme.primary }]}>
                    {coords ? 'Location added · Update' : 'Use my current location'}
                  </Text>
                </TouchableOpacity>
                <Text
                  style={[
                    styles.locHint,
                    { color: quote && !quote.deliverable ? '#DC2626' : coords ? '#15803D' : theme.textMuted },
                  ]}
                >
                  {!coords
                    ? locating
                      ? 'Finding your location…'
                      : 'Stand at your delivery address and tap the button for the exact delivery charge.'
                    : quote && quote.enabled && !quote.deliverable
                      ? quote.message
                      : quote && quote.enabled && quote.status === 'ok'
                        ? `Nearest store: ${quote.store_name} · ${quote.distance_km} km · Delivery ₹${quote.charge}`
                        : 'Location added.'}
                  {coords && autoLocated
                    ? '\nYour current location was added. Not at this address right now? Tap Update when you are there.'
                    : ''}
                </Text>
              </View>
              {coords ? (
                <Text style={[styles.optionalNote, { color: theme.textMuted }]}>
                  Not needed — your map location is used for delivery.
                </Text>
              ) : (
                <Text style={[styles.optionalNote, { color: theme.textMuted }]}>
                  No location? Fill in Village / City and PIN Code.
                </Text>
              )}
              <TextInput
                value={city}
                onChangeText={setCity}
                editable={!coords}
                placeholder={coords ? 'Village / City' : 'Village / City *'}
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.input,
                  { color: theme.text, borderColor: theme.border },
                  coords ? [styles.inputOff, { backgroundColor: theme.border }] : null,
                ]}
              />
              <TextInput
                value={locality}
                onChangeText={setLocality}
                editable={!coords}
                placeholder="Locality (optional)"
                placeholderTextColor={theme.textMuted}
                style={[
                  styles.input,
                  { color: theme.text, borderColor: theme.border },
                  coords ? [styles.inputOff, { backgroundColor: theme.border }] : null,
                ]}
              />
              <View style={styles.row}>
                <TextInput
                  value={zip}
                  onChangeText={setZip}
                  editable={!coords}
                  placeholder={coords ? 'PIN Code' : 'PIN Code *'}
                  placeholderTextColor={theme.textMuted}
                  keyboardType="number-pad"
                  maxLength={6}
                  style={[
                    styles.input,
                    { flex: 1 },
                    { color: theme.text, borderColor: theme.border },
                    coords ? [styles.inputOff, { backgroundColor: theme.border }] : null,
                  ]}
                />
                <TextInput
                  value={country}
                  onChangeText={setCountry}
                  editable={false}
                  placeholder="Country"
                  placeholderTextColor={theme.textMuted}
                  style={[
                    styles.input,
                    { flex: 1 },
                    { color: theme.text, borderColor: theme.border },
                    [styles.inputOff, { backgroundColor: theme.border }],
                  ]}
                />
              </View>

              <TouchableOpacity
                disabled={saving}
                onPress={handleSave}
                style={[
                  styles.saveBtn,
                  {
                    backgroundColor: theme.primary,
                    borderRadius: theme.cardRadius,
                  },
                ]}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveText}>
                    {editingId ? 'Update Address' : 'Save Address'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          ) : null}

          {addresses.length === 0 && !showForm ? (
            <View style={styles.emptyBox}>
              <Ionicons
                name="location-outline"
                size={48}
                color={theme.textMuted}
              />
              <Text style={[styles.emptyTitle, { color: theme.text }]}>
                No saved addresses yet
              </Text>
              <TouchableOpacity
                onPress={() => setShowForm(true)}
                style={[
                  styles.addFirstBtn,
                  {
                    backgroundColor: theme.primary,
                    borderRadius: theme.cardRadius,
                  },
                ]}
              >
                <Text style={styles.saveText}>+ Add Delivery Address</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {addresses.map((item) => {
            const isSelected = selectedAddress?.id === item.id;
            return (
              <TouchableOpacity
                key={item.id}
                activeOpacity={0.85}
                onPress={async () => {
                  await selectAddress(item.id);
                  if (selectMode) {
                    navigation.goBack();
                  }
                }}
                style={[
                  styles.card,
                  {
                    backgroundColor: theme.surface,
                    borderColor: isSelected ? theme.primary : theme.border,
                    borderWidth: isSelected ? 2 : 1,
                    borderRadius: theme.cardRadius,
                  },
                ]}
              >
                <View style={styles.addrHeader}>
                  <View style={styles.typeBadgeRow}>
                    <Ionicons
                      name={getTypeIcon(item.address_type)}
                      size={16}
                      color={theme.primary}
                    />
                    <Text
                      style={[
                        styles.typeLabel,
                        { color: theme.primary },
                      ]}
                    >
                      {String(item.address_type || 'home').toUpperCase()}
                    </Text>
                    {isSelected ? (
                      <View
                        style={[
                          styles.activePill,
                          { backgroundColor: theme.primaryLight },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: '700',
                            color: theme.primary,
                          }}
                        >
                          SELECTED
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.iconActions}>
                    <TouchableOpacity
                      onPress={() => openEdit(item)}
                      style={styles.smallIconBtn}
                    >
                      <Ionicons
                        name="create-outline"
                        size={18}
                        color={theme.text}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleDelete(item)}
                      style={styles.smallIconBtn}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={18}
                        color="#DC2626"
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                <Text style={[styles.personName, { color: theme.text }]}>
                  {item.contact_person_name}
                </Text>
                <Text style={{ fontSize: 13, color: theme.textMuted }}>
                  {[item.address, item.village, item.city].filter((v) => v && String(v).trim()).join(', ')} - {item.zip}, {item.country}
                </Text>
                <Text style={{ fontSize: 12, color: theme.textMuted }}>
                  Phone: {item.phone}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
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
    fontSize: 16,
    fontWeight: '700',
  },
  addHeaderBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    padding: 14,
    gap: 12,
  },
  card: {
    padding: 14,
    borderWidth: 1,
    gap: 8,
  },
  formHeading: {
    fontSize: 15,
    fontWeight: '700',
  },
  typeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  typeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  inputOff: { opacity: 0.55 },
  optionalNote: { fontSize: 12, fontWeight: '600', marginTop: 2 },
  locBox: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    gap: 8,
  },
  locBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 40,
    borderRadius: 8,
  },
  locBtnText: { fontSize: 14, fontWeight: '700' },
  locHint: { fontSize: 12, lineHeight: 17 },
  half: { flex: 1 },
  saveBtn: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  emptyBox: {
    paddingVertical: 48,
    alignItems: 'center',
    gap: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  addFirstBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  addrHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  typeBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  typeLabel: {
    fontSize: 12,
    fontWeight: '800',
  },
  activePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  iconActions: {
    flexDirection: 'row',
    gap: 6,
  },
  smallIconBtn: {
    padding: 4,
  },
  personName: {
    fontSize: 14,
    fontWeight: '700',
  },
});
