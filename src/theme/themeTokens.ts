import { ActiveTheme, AppConfig } from '../types/config';

export interface ThemeTokens {
  themeName: ActiveTheme;
  primary: string;
  secondary: string;
  primaryLight: string;
  background: string;
  surface: string;
  cardBg: string;
  border: string;
  text: string;
  textMuted: string;
  badgeBg: string;
  badgeText: string;
  cardRadius: number;
  bannerRadius: number;
  headerStyle: 'classic' | 'modern';
}

export function buildThemeTokens(config?: AppConfig | null): ThemeTokens {
  const themeName: ActiveTheme =
    config?.active_theme === 'theme_aster' ? 'theme_aster' : 'default';

  const primary = config?.primary_color || '#17269b';
  const secondary = config?.secondary_color || '#ffd600';
  const primaryLight = config?.primary_color_light || '#CFDFFB';

  if (themeName === 'theme_aster') {
    return {
      themeName: 'theme_aster',
      primary,
      secondary,
      primaryLight,
      background: '#F5F7FA',
      surface: '#FFFFFF',
      cardBg: '#FFFFFF',
      border: '#E6EAF0',
      text: '#1B2430',
      textMuted: '#687385',
      badgeBg: secondary,
      badgeText: '#111827',
      cardRadius: 14,
      bannerRadius: 16,
      headerStyle: 'modern',
    };
  }

  // Default web theme tokens (matching resources/themes/default)
  return {
    themeName: 'default',
    primary,
    secondary,
    primaryLight,
    background: '#F8F9FA',
    surface: '#FFFFFF',
    cardBg: '#FFFFFF',
    border: '#E9ECEF',
    text: '#212529',
    textMuted: '#6C757D',
    badgeBg: primary,
    badgeText: '#FFFFFF',
    cardRadius: 8,
    bannerRadius: 10,
    headerStyle: 'classic',
  };
}
