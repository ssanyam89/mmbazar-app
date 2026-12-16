import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { ENDPOINTS } from '../config/env';
import { apiRequest } from '../services/api';
import { readCache, writeCache } from '../utils/cache';
import { buildThemeTokens, ThemeTokens } from '../theme/themeTokens';
import { ActiveTheme, AppConfig } from '../types/config';

interface AppConfigContextValue {
  config: AppConfig | null;
  loading: boolean;
  error: string | null;
  activeTheme: ActiveTheme;
  theme: ThemeTokens;
  refreshConfig: () => Promise<void>;
  setThemeOverride: (theme: ActiveTheme | null) => void;
}

const AppConfigContext = createContext<AppConfigContextValue | undefined>(
  undefined
);

export const AppConfigProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [themeOverride, setThemeOverride] = useState<ActiveTheme | null>(null);

  const refreshConfig = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiRequest<AppConfig>(ENDPOINTS.CONFIG);
      setConfig(data);
      writeCache('config', data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load app configuration'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // open instantly with the last known config (colours, theme, logo), then refresh it
    let alive = true;
    readCache<AppConfig>('config').then((cached) => {
      if (alive && cached) {
        setConfig((current) => current ?? cached);
        setLoading(false);
      }
    });
    refreshConfig();
    return () => {
      alive = false;
    };
  }, [refreshConfig]);

  const effectiveConfig = useMemo(() => {
    if (!config) return null;
    if (!themeOverride) return config;
    return { ...config, active_theme: themeOverride };
  }, [config, themeOverride]);

  const theme = useMemo(
    () => buildThemeTokens(effectiveConfig),
    [effectiveConfig]
  );

  const value = useMemo<AppConfigContextValue>(
    () => ({
      config: effectiveConfig,
      loading,
      error,
      activeTheme: theme.themeName,
      theme,
      refreshConfig,
      setThemeOverride,
    }),
    [effectiveConfig, loading, error, theme, refreshConfig]
  );

  return (
    <AppConfigContext.Provider value={value}>
      {children}
    </AppConfigContext.Provider>
  );
};

export function useAppConfig(): AppConfigContextValue {
  const ctx = useContext(AppConfigContext);
  if (!ctx) {
    throw new Error('useAppConfig must be used inside AppConfigProvider');
  }
  return ctx;
}
