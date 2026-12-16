import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Tiny stale-while-revalidate cache.
 * Screens show the last saved data instantly (no spinner on repeat opens),
 * then replace it with fresh data from the server. Admin changes still show up
 * on the next open / pull-to-refresh because the server is always asked too.
 */
const PREFIX = 'mmb_cache_v1:';

export async function readCache<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function writeCache<T>(key: string, value: T): Promise<void> {
  try {
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // storage full or unavailable: the app still works, just without the cache
  }
}
