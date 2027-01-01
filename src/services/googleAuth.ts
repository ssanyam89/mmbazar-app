import { Platform } from 'react-native';
import { GOOGLE_AUTH } from '../config/env';
import type { AppConfig } from '../types/config';

/**
 * "Continue with Google" (Android).
 * The Google library is loaded lazily, so the app still opens in Expo Go and in older builds
 * that do not include it; the button is simply hidden there.
 *
 * Needs, once, in Google Cloud Console (same project):
 *  - a Web OAuth client  -> its client ID goes in GOOGLE_AUTH.webClientId (src/config/env.ts)
 *  - an Android OAuth client for package com.mmbazar.app with the Play "App signing key" SHA-1
 *    (and the upload key SHA-1 for builds installed outside Google Play)
 */

type GoogleModule = typeof import('@react-native-google-signin/google-signin');

let mod: GoogleModule | null | undefined;
let configured = false;

function loadModule(): GoogleModule | null {
  if (mod !== undefined) return mod;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('@react-native-google-signin/google-signin') as GoogleModule;
  } catch {
    mod = null;
  }
  return mod;
}

const isOn = (value: unknown): boolean =>
  value === true || value === 1 || value === '1' || value === 'on' || value === 'true';

/**
 * Shown on Android when the admin has Google login switched on
 * (Admin → System Settings → Login Settings → Social login + Google), a Web client ID is set,
 * and the Google library is in this build. The same switch controls the website's Google button.
 */
export function isGoogleSignInAvailable(config: AppConfig | null): boolean {
  if (Platform.OS !== 'android' || !GOOGLE_AUTH.webClientId) return false;
  const login = (config as unknown as {
    customer_login?: {
      login_option?: { social_login?: unknown } | null;
      social_media_login_options?: { google?: unknown } | null;
    };
  } | null)?.customer_login;
  if (!login || !isOn(login.login_option?.social_login) || !isOn(login.social_media_login_options?.google)) {
    return false;
  }
  return loadModule() !== null;
}

export type GoogleAccount = {
  accessToken: string;
  id: string;
  email: string;
  name: string;
};

/** Opens the Google account picker. Returns null if the customer closed it. */
export async function signInWithGoogle(): Promise<GoogleAccount | null> {
  const g = loadModule();
  if (!g) throw new Error('Google sign-in is not available in this version of the app.');
  const { GoogleSignin, isSuccessResponse, isErrorWithCode, statusCodes } = g;
  if (!configured) {
    GoogleSignin.configure({ webClientId: GOOGLE_AUTH.webClientId, scopes: ['email', 'profile'] });
    configured = true;
  }
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // always show the account picker, so a customer can choose a different Gmail
    await GoogleSignin.signOut().catch(() => null);
    const res = await GoogleSignin.signIn();
    if (!isSuccessResponse(res)) return null;
    const { accessToken } = await GoogleSignin.getTokens();
    const u = res.data.user;
    const name = u.name || [u.givenName, u.familyName].filter(Boolean).join(' ') || u.email.split('@')[0];
    return { accessToken, id: u.id, email: u.email, name };
  } catch (err) {
    if (isErrorWithCode(err)) {
      if (err.code === statusCodes.SIGN_IN_CANCELLED) return null;
      if (err.code === statusCodes.IN_PROGRESS) return null;
      if (err.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        throw new Error('Google Play services are not available on this phone.');
      }
    }
    const code = isErrorWithCode(err) ? String(err.code) : '';
    if (code === '10' || code === 'DEVELOPER_ERROR') {
      // SHA-1 of the installed app is not registered as an Android OAuth client in the same Google Cloud project
      throw new Error('Google sign-in is not set up for this app version yet (code 10). Please use email and password for now.');
    }
    if (code === '7' || code === 'NETWORK_ERROR') {
      throw new Error('No internet connection. Please check your network and try again.');
    }
    const detail = code || (err instanceof Error ? err.message : '');
    throw new Error(`Google sign-in failed${detail ? ` (${detail})` : ''}. Please try again or use email and password.`);
  }
}

/** Forget the Google account on this phone (called on logout). */
export async function signOutGoogle(): Promise<void> {
  const g = mod;
  if (!g || !configured) return;
  try {
    await g.GoogleSignin.signOut();
  } catch {
    // ignore
  }
}
