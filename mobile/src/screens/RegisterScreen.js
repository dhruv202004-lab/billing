import React, { useState, useContext } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { TextInput, Button, Text, Card, Chip } from 'react-native-paper';
import { AuthContext } from '../context/AuthContext';
import { ThemeContext } from '../context/ThemeContext';

const CATEGORIES = ['Retail', 'Clothing', 'Grocery', 'Restaurant', 'Electronics', 'Other'];

export default function RegisterScreen({ navigation }) {
  const [ownerName, setOwnerName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [shopName, setShopName] = useState('');
  const [shopCategory, setShopCategory] = useState('Retail');
  const [phone, setPhone] = useState('');

  const [loadingState, setLoadingState] = useState(false);
  const [error, setError] = useState('');

  const { register } = useContext(AuthContext);
  const { colors, isDarkMode, fs } = useContext(ThemeContext);

  const handleRegister = async () => {
    if (!ownerName || !email || !password || !shopName || !phone) {
      setError('Please fill in all fields');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long');
      return;
    }
    setError('');
    setLoadingState(true);

    const res = await register({
      ownerName,
      email,
      password,
      shopName,
      shopCategory,
      phone,
    });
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
          <Text style={[styles.brandText, { color: colors.primary, fontSize: fs(28) }]}>Create Shop Account</Text>
          <Text style={[styles.subtitleText, { color: colors.secondaryText, fontSize: fs(14) }]}>
            Set up your profile and start billing off-grid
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
            {error ? <Text style={[styles.errorText, { color: colors.error, fontSize: fs(14) }]}>{error}</Text> : null}

            <TextInput
              label="Owner Name"
              value={ownerName}
              onChangeText={(text) => { setOwnerName(text); setError(''); }}
              mode="outlined"
              textColor={colors.text}
              placeholderTextColor={colors.placeholder}
              style={[styles.input, { backgroundColor: colors.inputBackground }]}
              activeOutlineColor={colors.primary}
              outlineColor={colors.border}
            />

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

            <TextInput
              label="Shop Name"
              value={shopName}
              onChangeText={(text) => { setShopName(text); setError(''); }}
              mode="outlined"
              textColor={colors.text}
              placeholderTextColor={colors.placeholder}
              style={[styles.input, { backgroundColor: colors.inputBackground }]}
              activeOutlineColor={colors.primary}
              outlineColor={colors.border}
            />

            <TextInput
              label="Phone Number"
              value={phone}
              onChangeText={(text) => { setPhone(text); setError(''); }}
              mode="outlined"
              keyboardType="phone-pad"
              textColor={colors.text}
              placeholderTextColor={colors.placeholder}
              style={[styles.input, { backgroundColor: colors.inputBackground }]}
              activeOutlineColor={colors.primary}
              outlineColor={colors.border}
            />

            <Text style={[styles.sectionLabel, { color: colors.text, fontSize: fs(14) }]}>Shop Category</Text>
            <View style={styles.chipContainer}>
              {CATEGORIES.map((cat) => {
                const isSelected = shopCategory === cat;
                return (
                  <Chip
                    key={cat}
                    selected={isSelected}
                    onPress={() => setShopCategory(cat)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: isSelected ? colors.primary : colors.inputBackground,
                        borderColor: isSelected ? colors.primary : colors.border,
                        borderWidth: 1,
                      },
                    ]}
                    textStyle={{
                      color: isSelected ? colors.onPrimary : colors.text,
                      fontWeight: '600',
                    }}
                    selectedColor={isSelected ? colors.onPrimary : colors.text}
                    showSelectedOverlay={false}
                  >
                    {cat}
                  </Chip>
                );
              })}
            </View>

            <Button
              mode="contained"
              onPress={handleRegister}
              loading={loadingState}
              disabled={loadingState}
              style={styles.button}
              buttonColor={colors.primary}
              textColor={colors.onPrimary}
              labelStyle={[styles.buttonLabel, { fontSize: fs(16) }]}
            >
              Register Shop
            </Button>

            <View style={styles.footer}>
              <Text style={[styles.footerText, { color: colors.secondaryText, fontSize: fs(14) }]}>Already have an account? </Text>
              <Text
                style={[styles.linkText, { color: colors.primary, fontSize: fs(14) }]}
                onPress={() => navigation.navigate('Login')}
              >
                Login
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
    paddingTop: 40,
    paddingBottom: 40,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  brandText: {
    fontSize: 28,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  subtitleText: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
  },
  card: {
    elevation: 4,
    borderRadius: 16,
  },
  input: {
    marginBottom: 14,
  },
  sectionLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 4,
    marginBottom: 8,
  },
  chipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 20,
  },
  chip: {
    margin: 4,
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
    marginTop: 20,
  },
  footerText: {},
  linkText: {
    fontWeight: 'bold',
  },
});
