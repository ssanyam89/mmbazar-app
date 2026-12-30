import { AppState, AppStateStatus } from 'react-native';
import * as Updates from 'expo-updates';

/**
 * Over-the-air (OTA) updates with EAS Update.
 * - On every cold start (while the intro animation plays) we look for a newer version of the app code.
 *   If one is found and downloads quickly, the app restarts into it straight away.
 * - When the app comes back to the foreground, we look again quietly; a downloaded update is used
 *   the next time the app opens.
 * Updates only reach builds with the same runtime version (app.json "version"), see eas.json channels.
 */

const CHECK_TIMEOUT_MS = 4000;
const DOWNLOAD_TIMEOUT_MS = 15000;
const RESUME_CHECK_EVERY_MS = 30 * 60 * 1000;

function canUpdate(): boolean {
  return !__DEV__ && Updates.isEnabled;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([promise, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}

/**
 * Checks for an update during the intro. Calls onStatus('Updating app…') while downloading.
 * Resolves when the app can go on (no update, a slow network, or an error). If an update was
 * downloaded it reloads the app instead, so the promise never resolves in that case.
 */
export async function applyUpdateOnLaunch(onStatus?: (status: string | null) => void): Promise<void> {
  if (!canUpdate()) return;
  try {
    const check = await withTimeout(Updates.checkForUpdateAsync(), CHECK_TIMEOUT_MS);
    if (!check?.isAvailable) return;
    onStatus?.('Updating app…');
    const fetched = await withTimeout(Updates.fetchUpdateAsync(), DOWNLOAD_TIMEOUT_MS);
    if (fetched?.isNew) {
      await Updates.reloadAsync();
      return;
    }
  } catch {
    // never block the app because of an update problem
  } finally {
    onStatus?.(null);
  }
}

let lastResumeCheck = Date.now();

async function quietCheck(): Promise<void> {
  if (!canUpdate()) return;
  try {
    const check = await Updates.checkForUpdateAsync();
    if (check.isAvailable) await Updates.fetchUpdateAsync();
  } catch {
    // ignore
  }
}

/** Looks for updates when the app returns to the foreground (at most every 30 minutes). */
export function watchForUpdatesOnResume(): () => void {
  const onChange = (state: AppStateStatus) => {
    if (state !== 'active') return;
    if (Date.now() - lastResumeCheck < RESUME_CHECK_EVERY_MS) return;
    lastResumeCheck = Date.now();
    quietCheck();
  };
  const sub = AppState.addEventListener('change', onChange);
  return () => sub.remove();
}
