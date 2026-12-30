import React, { useCallback, useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppConfigProvider, useAppConfig } from './src/context/AppConfigContext';
import { AuthProvider } from './src/context/AuthContext';
import { AddressProvider } from './src/context/AddressContext';
import { CartProvider } from './src/context/CartContext';
import { ToastProvider } from './src/context/ToastContext';
import { RootNavigator } from './src/navigation/RootNavigator';
import { IntroSplash } from './src/components/IntroSplash';
import { LocationPrompt } from './src/components/LocationPrompt';
import { applyUpdateOnLaunch, watchForUpdatesOnResume } from './src/utils/ota';
import { hasLocationPermission, warmUpLocation } from './src/utils/location';

// Keep the native splash up until the intro animation has drawn its first frame (same look, no flash).
SplashScreen.preventAutoHideAsync().catch(() => undefined);
SplashScreen.setOptions({ duration: 250, fade: true });

const AppShell: React.FC = () => {
  const { config, loading } = useAppConfig();
  const [updateChecked, setUpdateChecked] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<string | null>(null);
  const [introDone, setIntroDone] = useState(false);

  useEffect(() => {
    applyUpdateOnLaunch(setUpdateStatus).finally(() => setUpdateChecked(true));
    // permission already given earlier: start a GPS fix now so the address form fills in instantly
    hasLocationPermission().then((granted) => granted && warmUpLocation());
    return watchForUpdatesOnResume();
  }, []);

  const hideNativeSplash = useCallback(() => {
    SplashScreen.hideAsync().catch(() => undefined);
  }, []);

  const appReady = updateChecked && (!loading || Boolean(config));

  return (
    <>
      <StatusBar style={introDone ? 'dark' : 'light'} />
      <RootNavigator />
      <LocationPrompt ready={introDone} />
      {!introDone ? (
        <IntroSplash
          ready={appReady}
          status={updateStatus}
          onFirstFrame={hideNativeSplash}
          onFinish={() => setIntroDone(true)}
        />
      ) : null}
    </>
  );
};

export default function App() {
  return (
    <SafeAreaProvider>
      <AppConfigProvider>
        <ToastProvider>
          <AuthProvider>
            <AddressProvider>
              <CartProvider>
                <AppShell />
              </CartProvider>
            </AddressProvider>
          </AuthProvider>
        </ToastProvider>
      </AppConfigProvider>
    </SafeAreaProvider>
  );
}
