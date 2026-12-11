import React, { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Image, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider as PaperProvider } from 'react-native-paper';
import { NavigationContainer } from '@react-navigation/native';
import { AuthProvider, AuthContext } from './src/context/AuthContext';
import { ThemeProvider, ThemeContext } from './src/context/ThemeContext';
import AppNavigator from './src/navigation/AppNavigator';
import { syncService } from './src/services/syncService';

SplashScreen.preventAutoHideAsync().catch(() => {});

const SPLASH_IMAGE = require('./assets/splash-screen.png');
const MIN_SPLASH_MS = 1400;

function MainApp() {
  const { paperTheme, navigationTheme, isDarkMode, isThemeLoaded, colors } = useContext(ThemeContext);
  const { user, loading: authLoading } = useContext(AuthContext);
  const [minDelayDone, setMinDelayDone] = useState(false);
  const [splashHidden, setSplashHidden] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  const hideTimeoutRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => setMinDelayDone(true), MIN_SPLASH_MS);
    // Fallback in case Image onLoad fires late or fails
    hideTimeoutRef.current = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => {});
    }, 250);
    return () => {
      clearTimeout(timer);
      if (hideTimeoutRef.current) clearTimeout(hideTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && user?.id) {
        syncService.syncIfEnabled(user.id).catch((err) => console.log('Foreground auto sync error:', err));
      }
    });

    return () => subscription.remove();
  }, [user]);

  const appReady = isThemeLoaded && !authLoading;

  useEffect(() => {
    if (appReady && minDelayDone && !splashHidden) {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 280,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          setSplashHidden(true);
        }
      });
    }
  }, [appReady, minDelayDone, splashHidden, fadeAnim]);

  const hideNativeSplash = useCallback(() => {
    if (hideTimeoutRef.current) {
      clearTimeout(hideTimeoutRef.current);
      hideTimeoutRef.current = null;
    }
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  return (
    <View style={styles.root}>
      {appReady ? (
        <PaperProvider theme={paperTheme}>
          <View style={[styles.appContainer, { backgroundColor: colors.background }]}>
            <NavigationContainer theme={navigationTheme}>
              <AppNavigator />
              <StatusBar style={isDarkMode ? 'light' : 'dark'} backgroundColor={colors.header} />
            </NavigationContainer>
          </View>
        </PaperProvider>
      ) : null}

      {!splashHidden ? (
        <Animated.View
          pointerEvents="auto"
          style={[styles.splashOverlay, { opacity: fadeAnim }]}
        >
          <Image
            source={SPLASH_IMAGE}
            style={styles.splashImage}
            resizeMode="contain"
            onLoad={hideNativeSplash}
          />
          <StatusBar style="dark" backgroundColor="#FFFFFF" />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  appContainer: {
    flex: 1,
  },
  splashOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  splashImage: {
    width: '100%',
    height: '100%',
  },
});

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <MainApp />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
