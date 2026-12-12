import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AddressItem, fetchAddresses } from '../services/customerService';
import { useAuth } from './AuthContext';

const SELECTED_ADDRESS_KEY = 'selected_address_id';

interface AddressContextValue {
  addresses: AddressItem[];
  selectedAddress: AddressItem | null;
  loading: boolean;
  refreshAddresses: () => Promise<void>;
  selectAddress: (id: number) => Promise<void>;
}

const AddressContext = createContext<AddressContextValue | undefined>(
  undefined
);

export const AddressProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const { token } = useAuth();
  const [addresses, setAddresses] = useState<AddressItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshAddresses = useCallback(async () => {
    try {
      setLoading(true);
      const list = await fetchAddresses();
      setAddresses(list);

      const savedRaw = await AsyncStorage.getItem(SELECTED_ADDRESS_KEY);
      const savedId = savedRaw ? Number(savedRaw) : null;

      if (savedId && list.some((a) => a.id === savedId)) {
        setSelectedId(savedId);
      } else if (list.length > 0) {
        setSelectedId(list[0].id);
      } else {
        setSelectedId(null);
      }
    } catch {
      setAddresses([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAddresses();
  }, [refreshAddresses, token]);

  const selectAddress = useCallback(async (id: number) => {
    setSelectedId(id);
    await AsyncStorage.setItem(SELECTED_ADDRESS_KEY, String(id));
  }, []);

  const selectedAddress = useMemo(
    () =>
      addresses.find((a) => a.id === selectedId) || addresses[0] || null,
    [addresses, selectedId]
  );

  const value = useMemo(
    () => ({
      addresses,
      selectedAddress,
      loading,
      refreshAddresses,
      selectAddress,
    }),
    [addresses, selectedAddress, loading, refreshAddresses, selectAddress]
  );

  return (
    <AddressContext.Provider value={value}>{children}</AddressContext.Provider>
  );
};

export function useAddress(): AddressContextValue {
  const ctx = useContext(AddressContext);
  if (!ctx) {
    throw new Error('useAddress must be used inside AddressProvider');
  }
  return ctx;
}
