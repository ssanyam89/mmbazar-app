import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Exact location of the customer, used to work out the delivery charge from the nearest store.
 * Foreground ("while using the app") only. The app never tracks location in the background.
 */

export type Coords = { lat: number; lng: number };

const PROMPT_SEEN_KEY = 'mmb_location_prompt_seen_v1';

let lastFix: { coords: Coords; at: number } | null = null;

export async function hasLocationPermission(): Promise<boolean> {
  try {
    const status = await Location.getForegroundPermissionsAsync();
    return status.granted;
  } catch {
    return false;
  }
}

/** Shows the system "Allow location" dialog (if Android/iOS still lets us ask). */
export async function requestLocationPermission(): Promise<{ granted: boolean; canAskAgain: boolean }> {
  try {
    const res = await Location.requestForegroundPermissionsAsync();
    return { granted: res.granted, canAskAgain: res.canAskAgain };
  } catch {
    return { granted: false, canAskAgain: false };
  }
}

/** First-launch prompt: shown once, then never again (the address form still asks when needed). */
export async function shouldShowLocationPrompt(): Promise<boolean> {
  try {
    if (await hasLocationPermission()) return false;
    return (await AsyncStorage.getItem(PROMPT_SEEN_KEY)) !== '1';
  } catch {
    return false;
  }
}

export async function markLocationPromptSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(PROMPT_SEEN_KEY, '1');
  } catch {
    // ignore
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([promise, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}

/**
 * Current GPS position, only if permission is already given (never shows a dialog).
 * Uses a fix from the last 2 minutes when there is one, so forms fill in instantly.
 */
export async function getCurrentCoords(options: { timeoutMs?: number; maxAgeMs?: number } = {}): Promise<Coords | null> {
  const { timeoutMs = 12000, maxAgeMs = 2 * 60 * 1000 } = options;
  if (lastFix && Date.now() - lastFix.at < maxAgeMs) return lastFix.coords;
  if (!(await hasLocationPermission())) return null;
  try {
    const position = await withTimeout(
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      timeoutMs
    );
    const fallback = position ? null : await Location.getLastKnownPositionAsync({ maxAge: 10 * 60 * 1000 });
    const pos = position || fallback;
    if (!pos) return null;
    const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    lastFix = { coords, at: Date.now() };
    return coords;
  } catch {
    return null;
  }
}

/** Start a GPS fix in the background (after permission is given) so the address form is instant. */
export function warmUpLocation(): void {
  getCurrentCoords({ timeoutMs: 15000 }).catch(() => undefined);
}

export type AddressGuess = { address?: string; city?: string; locality?: string; zip?: string };

/** Best-effort address text for the GPS point (fills only empty fields in the form). */
export async function guessAddress(coords: Coords): Promise<AddressGuess | null> {
  try {
    const results = await withTimeout(
      Location.reverseGeocodeAsync({ latitude: coords.lat, longitude: coords.lng }),
      6000
    );
    const place = results?.[0];
    if (!place) return null;
    const street = [place.name, place.street].filter((v, i, arr) => v && arr.indexOf(v) === i).join(', ');
    return {
      address: street || undefined,
      city: place.city || place.subregion || place.district || undefined,
      locality: place.district && place.district !== place.city ? place.district : undefined,
      zip: place.postalCode || undefined,
    };
  } catch {
    return null;
  }
}
