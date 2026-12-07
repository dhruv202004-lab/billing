import React, { useState, useEffect, useContext } from 'react';
import { View, StyleSheet, FlatList } from 'react-native';
import { Text, TextInput, Divider, List, IconButton } from 'react-native-paper';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { AuthContext } from '../context/AuthContext';
import { ThemeContext } from '../context/ThemeContext';
import { dbService } from '../services/dbService';

export default function InvoiceHistoryScreen({ route }) {
  const { user } = useContext(AuthContext);
  const { colors, isDarkMode, fs } = useContext(ThemeContext);
  const navigation = useNavigation();
  const isFocused = useIsFocused();

  const [invoices, setInvoices] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');

  const customerId = route.params?.customerId;
  const customerName = route.params?.customerName;

  const loadInvoices = async () => {
    if (!user) return;
    try {
      const invs = await dbService.getInvoices(user.id);
      if (customerId) {
        setInvoices(invs.filter(inv => inv.customer_id === customerId));
      } else {
        setInvoices(invs);
      }
    } catch (err) {
      console.error('Error loading invoices:', err);
    }
  };

  useEffect(() => {
    if (isFocused) {
      loadInvoices();
    }
  }, [isFocused, customerId]);

  const filteredInvoices = invoices.filter(inv =>
    inv.invoice_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
    inv.customer_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const clearFilter = () => {
    navigation.setParams({ customerId: undefined, customerName: undefined });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {customerName && (
        <View
          style={[
            styles.filterBanner,
            {
              backgroundColor: colors.infoBackground,
              borderColor: colors.infoBorder,
            },
          ]}
        >
          <View style={styles.filterBannerTextContainer}>
            <List.Icon icon="account-filter-outline" color={colors.primary} style={styles.filterBannerIcon} />
            <Text style={[styles.filterBannerText, { color: colors.infoText, fontSize: fs(14) }]}>
              Invoices for <Text style={styles.boldText}>{customerName}</Text>
            </Text>
          </View>
          <IconButton
            icon="close-circle"
            size={22}
            iconColor={colors.error}
            onPress={clearFilter}
            style={styles.clearBtn}
          />
        </View>
      )}

      <TextInput
        placeholder="Search by Invoice # or Customer..."
        placeholderTextColor={colors.placeholder}
        textColor={colors.text}
        value={searchQuery}
        onChangeText={setSearchQuery}
        mode="outlined"
        style={[styles.searchBar, { backgroundColor: colors.inputBackground }]}
        activeOutlineColor={colors.primary}
        outlineColor={colors.border}
        dense
        left={<TextInput.Icon icon="magnify" color={colors.secondaryText} />}
      />

      {filteredInvoices.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={[styles.emptyText, { color: colors.placeholder, fontSize: fs(15) }]}>No invoices found.</Text>
        </View>
      ) : (
        <FlatList
          data={filteredInvoices}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 24, gap: 8 }}
          renderItem={({ item }) => (
            <List.Item
              title={`# ${item.invoice_number}`}
              titleStyle={{ color: colors.text, fontWeight: 'bold', fontSize: fs(15) }}
              description={`Customer: ${item.customer_name} | ${new Date(item.created_at).toLocaleDateString()}`}
              descriptionStyle={{ color: colors.secondaryText, fontSize: fs(13) }}
              right={() => (
                <Text style={[styles.invoiceAmount, { color: colors.text, fontSize: fs(15) }]}>
                  ₹{Number(item.total).toLocaleString('en-IN')}
                </Text>
              )}
              left={() => <List.Icon icon="receipt" color={colors.primary} />}
              onPress={() => navigation.navigate('InvoiceDetails', { invoice: item })}
              style={[
                styles.listItem,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderWidth: isDarkMode ? 1 : 0,
                },
              ]}
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  filterBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 16,
  },
  filterBannerTextContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  filterBannerIcon: {
    margin: 0,
    marginRight: 6,
    padding: 0,
    width: 24,
    height: 24,
  },
  filterBannerText: {
    fontSize: 14,
  },
  boldText: {
    fontWeight: 'bold',
  },
  clearBtn: {
    margin: 0,
  },
  searchBar: {
    marginBottom: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 15,
  },
  listItem: {
    borderRadius: 12,
    marginVertical: 4,
    elevation: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
  },
  invoiceAmount: {
    fontSize: 15,
    fontWeight: 'bold',
    alignSelf: 'center',
    marginRight: 10,
  },
});
