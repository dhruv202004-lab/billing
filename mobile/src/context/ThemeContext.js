import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MD3LightTheme, MD3DarkTheme } from 'react-native-paper';
import {
  DefaultTheme as NavigationDefaultTheme,
  DarkTheme as NavigationDarkTheme,
} from '@react-navigation/native';

export const DARK_MODE_STORAGE_KEY = 'settings_dark_mode';
export const THEME_COLOR_STORAGE_KEY = 'settings_theme_color';
export const FONT_SIZE_STORAGE_KEY = 'settings_font_size';

export const FONT_SCALES = {
  Small: 0.88,
  Medium: 1,
  Large: 1.16,
};

export const DARK_TOKENS = {
  background: '#0B0F14',
  surface: '#151D27',
  header: '#111820',
  headerText: '#F1F5F9',
  inputBackground: '#111820',
  border: '#263241',
  text: '#F1F5F9',
  secondaryText: '#A0AEC0',
  placeholder: '#718096',
  primary: '#39FF14',
  onPrimary: '#0B0F14',
  selectedBackground: '#202B38',
  disabled: '#28323F',
  error: '#F87171',
  success: '#4ADE80',
  warning: '#FBBF24',
  warningBackground: '#2B2110',
  warningBorder: '#6B4E16',
  infoBackground: '#162436',
  infoBorder: '#26415E',
  infoText: '#93C5FD',
  dangerBackground: '#2B1418',
  switchTrackFalse: '#3A4656',
  switchTrackTrue: '#1E4D2B',
  switchThumbFalse: '#94A3B8',
  backdrop: 'rgba(0, 0, 0, 0.72)',
};

export const LIGHT_TOKENS = {
  background: '#F1F5F9',
  surface: '#FFFFFF',
  header: '#5A4BDA',
  headerText: '#FFFFFF',
  inputBackground: '#FFFFFF',
  border: '#CBD5E1',
  text: '#0F172A',
  secondaryText: '#64748B',
  placeholder: '#94A3B8',
  primary: '#5A4BDA',
  onPrimary: '#FFFFFF',
  selectedBackground: '#EAEAF5',
  disabled: '#E2E8F0',
  error: '#D32F2F',
  success: '#16A34A',
  warning: '#D6A000',
  warningBackground: '#FFF9E6',
  warningBorder: '#FFEAA7',
  infoBackground: '#EFF6FF',
  infoBorder: '#BFDBFE',
  infoText: '#1E3A8A',
  dangerBackground: '#FEE2E2',
  switchTrackFalse: '#CBD5E1',
  switchTrackTrue: '#CBBFF8',
  switchThumbFalse: '#F4F3F4',
  backdrop: 'rgba(15, 23, 42, 0.5)',
};

const getLightPrimary = (themeColor) => {
  if (themeColor === 'Indigo') return '#3f51b5';
  if (themeColor === 'Teal') return '#009688';
  return '#5a4bda';
};

const getDarkAccent = (themeColor) => {
  if (themeColor === 'Indigo') {
    return { primary: '#818CF8', switchTrackTrue: '#312E81' };
  }
  if (themeColor === 'Teal') {
    return { primary: '#2DD4BF', switchTrackTrue: '#134E4A' };
  }
  return { primary: DARK_TOKENS.primary, switchTrackTrue: DARK_TOKENS.switchTrackTrue };
};

export const ThemeContext = createContext();

export const useAppTheme = () => useContext(ThemeContext);

export const ThemeProvider = ({ children }) => {
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [themeColor, setThemeColor] = useState('Default'); // 'Default' | 'Indigo' | 'Teal'
  const [fontSize, setFontSize] = useState('Medium'); // 'Small' | 'Medium' | 'Large'
  const [isThemeLoaded, setIsThemeLoaded] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const loadThemeSettings = async () => {
      try {
        const [savedDarkMode, savedTheme, savedFontSize] = await Promise.all([
          AsyncStorage.getItem(DARK_MODE_STORAGE_KEY),
          AsyncStorage.getItem(THEME_COLOR_STORAGE_KEY),
          AsyncStorage.getItem(FONT_SIZE_STORAGE_KEY),
        ]);

        if (!isMounted) return;

        // Default to Light Mode when no preference is stored
        if (savedDarkMode !== null) {
          setIsDarkMode(savedDarkMode === 'true');
        } else {
          setIsDarkMode(false);
        }

        if (savedTheme) {
          setThemeColor(savedTheme);
        }

        if (savedFontSize && FONT_SCALES[savedFontSize]) {
          setFontSize(savedFontSize);
        }
      } catch (err) {
        console.error('Failed to load theme settings:', err);
      } finally {
        if (isMounted) {
          setIsThemeLoaded(true);
        }
      }
    };
    loadThemeSettings();

    return () => {
      isMounted = false;
    };
  }, []);

  const setDarkMode = useCallback(async (nextValue) => {
    const resolved = Boolean(nextValue);
    setIsDarkMode(resolved);
    try {
      await AsyncStorage.setItem(DARK_MODE_STORAGE_KEY, String(resolved));
    } catch (err) {
      console.error('Failed to save dark mode setting:', err);
    }
  }, []);

  const toggleDarkMode = useCallback(async (explicitValue) => {
    setIsDarkMode((prev) => {
      const nextMode = typeof explicitValue === 'boolean' ? explicitValue : !prev;
      AsyncStorage.setItem(DARK_MODE_STORAGE_KEY, String(nextMode)).catch((err) => {
        console.error('Failed to save dark mode setting:', err);
      });
      return nextMode;
    });
  }, []);

  const changeThemeColor = useCallback(async (color) => {
    setThemeColor(color);
    try {
      await AsyncStorage.setItem(THEME_COLOR_STORAGE_KEY, color);
    } catch (err) {
      console.error('Failed to save theme color:', err);
    }
  }, []);

  const changeFontSize = useCallback(async (size) => {
    const normalized = FONT_SCALES[size] ? size : 'Medium';
    setFontSize(normalized);
    try {
      await AsyncStorage.setItem(FONT_SIZE_STORAGE_KEY, normalized);
    } catch (err) {
      console.error('Failed to save font size setting:', err);
    }
  }, []);

  const fontScale = FONT_SCALES[fontSize] || 1;

  const fs = useCallback(
    (baseSize) => Math.max(8, Math.round(baseSize * fontScale)),
    [fontScale]
  );

  const colors = useMemo(() => {
    if (isDarkMode) {
      const accent = getDarkAccent(themeColor);
      return {
        ...DARK_TOKENS,
        primary: accent.primary,
        switchTrackTrue: accent.switchTrackTrue,
      };
    }

    const lightPrimary = getLightPrimary(themeColor);
    return {
      ...LIGHT_TOKENS,
      primary: lightPrimary,
      header: lightPrimary,
    };
  }, [isDarkMode, themeColor]);

  const paperTheme = useMemo(() => {
    const basePaperTheme = isDarkMode ? MD3DarkTheme : MD3LightTheme;
    const scaledFonts = Object.fromEntries(
      Object.entries(basePaperTheme.fonts || {}).map(([key, val]) => {
        if (!val || typeof val !== 'object') return [key, val];
        return [
          key,
          {
            ...val,
            ...(typeof val.fontSize === 'number' ? { fontSize: Math.round(val.fontSize * fontScale) } : {}),
            ...(typeof val.lineHeight === 'number' ? { lineHeight: Math.round(val.lineHeight * fontScale) } : {}),
          },
        ];
      })
    );

    return {
      ...basePaperTheme,
      dark: isDarkMode,
      fonts: scaledFonts,
      colors: {
        ...basePaperTheme.colors,
        primary: colors.primary,
        onPrimary: colors.onPrimary,
        primaryContainer: colors.selectedBackground,
        onPrimaryContainer: isDarkMode ? colors.primary : colors.text,
        secondary: colors.primary,
        onSecondary: colors.onPrimary,
        secondaryContainer: colors.selectedBackground,
        onSecondaryContainer: isDarkMode ? colors.text : colors.primary,
        background: colors.background,
        onBackground: colors.text,
        surface: colors.surface,
        onSurface: colors.text,
        surfaceVariant: isDarkMode ? colors.header : '#F8FAFC',
        onSurfaceVariant: colors.secondaryText,
        outline: colors.border,
        outlineVariant: colors.border,
        surfaceDisabled: colors.disabled,
        onSurfaceDisabled: colors.placeholder,
        error: colors.error,
        onError: isDarkMode ? '#0B0F14' : '#FFFFFF',
        backdrop: colors.backdrop,
        text: colors.text,
        placeholder: colors.placeholder,
        elevation: {
          level0: 'transparent',
          level1: colors.surface,
          level2: colors.surface,
          level3: colors.surface,
          level4: colors.surface,
          level5: colors.surface,
        },
      },
    };
  }, [isDarkMode, colors, fontScale]);

  const navigationTheme = useMemo(() => {
    const baseNavTheme = isDarkMode ? NavigationDarkTheme : NavigationDefaultTheme;
    return {
      ...baseNavTheme,
      dark: isDarkMode,
      colors: {
        ...baseNavTheme.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.header,
        text: colors.text,
        border: colors.border,
        notification: colors.primary,
      },
    };
  }, [isDarkMode, colors]);

  const contextValue = useMemo(
    () => ({
      isDarkMode,
      isThemeLoaded,
      themeColor,
      fontSize,
      fontScale,
      fs,
      setDarkMode,
      toggleDarkMode,
      changeThemeColor,
      changeFontSize,
      colors,
      paperTheme,
      navigationTheme,
    }),
    [
      isDarkMode,
      isThemeLoaded,
      themeColor,
      fontSize,
      fontScale,
      fs,
      setDarkMode,
      toggleDarkMode,
      changeThemeColor,
      changeFontSize,
      colors,
      paperTheme,
      navigationTheme,
    ]
  );

  return (
    <ThemeContext.Provider value={contextValue}>
      {children}
    </ThemeContext.Provider>
  );
};
