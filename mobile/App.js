import React, { useContext, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Dimensions, Platform, StatusBar as RNStatusBar, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { Provider as PaperProvider } from 'react-native-paper';
import { NavigationContainer } from '@react-navigation/native';
import { AuthProvider, AuthContext } from './src/context/AuthContext';
import { ThemeProvider, ThemeContext } from './src/context/ThemeContext';
import AppNavigator from './src/navigation/AppNavigator';
import SmartBillSplash from './src/components/SmartBillSplash';
import { syncService } from './src/services/syncService';

SplashScreen.preventAutoHideAsync().catch(() => {});

try {
  SplashScreen.setOptions({ duration: 150, fade: true });
} catch {
  // Ignore in environments without native splash module (e.g., Expo Go / web)
}

const MIN_SPLASH_MS = 1400;

const getFallbackMetrics = () => {
  const { width, height } = Dimensions.get('window');
  return {
    frame: { x: 0, y: 0, width, height },
    insets: {
      top: Platform.OS === 'android' ? RNStatusBar.currentHeight || 24 : 20,
      right: 0,
      bottom: 0,
      left: 0,
    },
  };
};

function MainApp() {
  const { paperTheme, navigationTheme, isDarkMode, isThemeLoaded, colors } = useContext(ThemeContext);
  const { user, loading: authLoading } = useContext(AuthContext);
  const [minDelayDone, setMinDelayDone] = useState(false);
  const [splashHidden, setSplashHidden] = useState(false);
  const [splashViewReady, setSplashViewReady] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const timer = setTimeout(() => setMinDelayDone(true), MIN_SPLASH_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (splashViewReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [splashViewReady]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && user?.id) {
        syncService.syncIfEnabled(user.id).catch((err) => console.log('Foreground auto sync error:', err));
      }
    });

    return () => subscription.remove();
  }, [user]);

  const appReady = isThemeLoaded && !authLoading;
  const isSplashLoading = !(appReady && minDelayDone);

  useEffect(() => {
    if (!isSplashLoading && !splashHidden) {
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
  }, [isSplashLoading, splashHidden, fadeAnim]);

  return (
    <View style={styles.root}>
      {appReady ? (
        <PaperProvider theme={paperTheme}>
          <View style={[styles.appContainer, { backgroundColor: colors.background }]}>
            <NavigationContainer theme={navigationTheme}>
              <AppNavigator />
              {splashHidden ? (
                <StatusBar style={isDarkMode ? 'light' : 'dark'} backgroundColor={colors.header} />
              ) : null}
            </NavigationContainer>
          </View>
        </PaperProvider>
      ) : null}

      {!splashHidden ? (
        <Animated.View
          pointerEvents="auto"
          style={[styles.splashOverlay, { opacity: fadeAnim }]}
        >
          <SmartBillSplash
            isLoading={isSplashLoading}
            onReadyToDisplay={() => setSplashViewReady(true)}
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
  },
});

export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics ?? getFallbackMetrics()}>
      <ThemeProvider>
        <AuthProvider>
          <MainApp />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
