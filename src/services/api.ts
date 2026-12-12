import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_V1_URL } from '../config/env';

const TOKEN_KEY = 'auth_token';
const GUEST_ID_KEY = 'guest_id';
const LANG_KEY = 'app_lang';

export async function getAuthToken(): Promise<string | null> {
  return AsyncStorage.getItem(TOKEN_KEY);
}

export async function setAuthToken(token: string | null): Promise<void> {
  if (token) {
    await AsyncStorage.setItem(TOKEN_KEY, token);
  } else {
    await AsyncStorage.removeItem(TOKEN_KEY);
  }
}

export async function getOrCreateGuestId(): Promise<string> {
  let guestId = await AsyncStorage.getItem(GUEST_ID_KEY);
  if (!guestId) {
    guestId = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
    await AsyncStorage.setItem(GUEST_ID_KEY, guestId);
  }
  return guestId;
}

interface RequestOptions extends RequestInit {
  query?: Record<string, string | number | undefined>;
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const token = await getAuthToken();
  const lang = (await AsyncStorage.getItem(LANG_KEY)) || 'en';
  const guestId = await getOrCreateGuestId();

  let url = `${API_V1_URL}${endpoint}`;
  const params = new URLSearchParams();
  if (options.query) {
    Object.entries(options.query).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        params.append(key, String(value));
      }
    });
  }
  if (!token && !params.has('guest_id')) {
    params.append('guest_id', guestId);
  }
  const qs = params.toString();
  if (qs) {
    url += (url.includes('?') ? '&' : '?') + qs;
  }

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    lang,
    'guest-id': guestId,
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      data?.message ||
      data?.errors?.[0]?.message ||
      `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data as T;
}
