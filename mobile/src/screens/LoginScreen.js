import React, { useState, useContext } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { TextInput, Button, Text, Card } from 'react-native-paper';
import { AuthContext } from '../context/AuthContext';
import { ThemeContext } from '../context/ThemeContext';

export default function LoginScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loadingState, setLoadingState] = useState(false);
  const [error, setError] = useState('');

  const { login } = useContext(AuthContext);
  const { colors, isDarkMode, fs } = useContext(ThemeContext);

  const handleLogin = async () => {
    if (!email || !password) {
      setError('Please fill in all fields');
      return;
    }
    setError('');
    setLoadingState(true);

    const res = await login(email, password);
    setLoadingState(false);
    if (!res.success) {
      setError(res.error);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={[styles.brandText, { color: colors.primary, fontSize: fs(32) }]}>Offline POS</Text>
          <Text style={[styles.subtitleText, { color: colors.secondaryText, fontSize: fs(14) }]}>
            Manage your shop billing anywhere, anytime
          </Text>
        </View>

        <Card
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderWidth: isDarkMode ? 1 : 0,
            },
          ]}
        >
          <Card.Content>
            <Text style={[styles.cardTitle, { color: colors.text, fontSize: fs(22) }]}>Sign In</Text>

            {error ? <Text style={[styles.errorText, { color: colors.error, fontSize: fs(14) }]}>{error}</Text> : null}

            <TextInput
              label="Email Address"
              value={email}
              onChangeText={(text) => { setEmail(text); setError(''); }}
              mode="outlined"
              keyboardType="email-address"
              autoCapitalize="none"
              textColor={colors.text}
              placeholderTextColor={colors.placeholder}
              style={[styles.input, { backgroundColor: colors.inputBackground }]}
              activeOutlineColor={colors.primary}
              outlineColor={colors.border}
            />

            <TextInput
              label="Password"
              value={password}
              onChangeText={(text) => { setPassword(text); setError(''); }}
              mode="outlined"
              secureTextEntry
              textColor={colors.text}
              placeholderTextColor={colors.placeholder}
              style={[styles.input, { backgroundColor: colors.inputBackground }]}
              activeOutlineColor={colors.primary}
              outlineColor={colors.border}
            />

            <Button
              mode="contained"
              onPress={handleLogin}
              loading={loadingState}
              disabled={loadingState}
              style={styles.button}
              buttonColor={colors.primary}
              textColor={colors.onPrimary}
              labelStyle={[styles.buttonLabel, { fontSize: fs(16) }]}
            >
              Login
            </Button>

            <View style={styles.footer}>
              <Text style={[styles.footerText, { color: colors.secondaryText, fontSize: fs(14) }]}>Don't have a shop account? </Text>
              <Text
                style={[styles.linkText, { color: colors.primary, fontSize: fs(14) }]}
                onPress={() => navigation.navigate('Register')}
              >
                Register
              </Text>
            </View>
          </Card.Content>
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContainer: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  header: {
    alignItems: 'center',
    marginBottom: 30,
  },
  brandText: {
    fontSize: 32,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
  subtitleText: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 20,
  },
  card: {
    elevation: 4,
    borderRadius: 16,
    paddingVertical: 10,
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: '600',
    marginBottom: 20,
  },
  input: {
    marginBottom: 16,
  },
  button: {
    marginTop: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  buttonLabel: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  errorText: {
    marginBottom: 16,
    textAlign: 'center',
    fontWeight: '500',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 24,
  },
  footerText: {},
  linkText: {
    fontWeight: 'bold',
  },
});
