import React, { useContext, useEffect } from 'react';
import { AppState, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider as PaperProvider } from 'react-native-paper';
import { NavigationContainer } from '@react-navigation/native';
import { AuthProvider, AuthContext } from './src/context/AuthContext';
import { ThemeProvider, ThemeContext } from './src/context/ThemeContext';
import AppNavigator from './src/navigation/AppNavigator';
import { syncService } from './src/services/syncService';

function MainApp() {
  const { paperTheme, navigationTheme, isDarkMode, isThemeLoaded, colors } = useContext(ThemeContext);
  const { user } = useContext(AuthContext);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && user?.id) {
        syncService.syncIfEnabled(user.id).catch((err) => console.log('Foreground auto sync error:', err));
      }
    });

    return () => subscription.remove();
  }, [user]);

  // Wait until saved theme preference is loaded to avoid flashing the wrong theme
  if (!isThemeLoaded) {
    return null;
  }

  return (
    <PaperProvider theme={paperTheme}>
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <NavigationContainer theme={navigationTheme}>
          <AppNavigator />
          <StatusBar style={isDarkMode ? 'light' : 'dark'} backgroundColor={colors.header} />
        </NavigationContainer>
      </View>
    </PaperProvider>
  );
}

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
