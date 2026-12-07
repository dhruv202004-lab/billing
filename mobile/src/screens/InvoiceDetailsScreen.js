import React, { useContext, useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Alert, Image, useWindowDimensions } from 'react-native';
import { Text, Card, Button, Divider } from 'react-native-paper';
import { AuthContext } from '../context/AuthContext';
import { ThemeContext } from '../context/ThemeContext';
import { pdfService } from '../services/pdfService';
import { safeJsonParse } from '../utils/safeJson';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function InvoiceDetailsScreen({ route }) {
  const { invoice } = route.params;
  const { user } = useContext(AuthContext);
  const { colors, isDarkMode, fs } = useContext(ThemeContext);
  const { height: windowHeight } = useWindowDimensions();

  const [printLayout, setPrintLayout] = useState({
    headerSub: 'Invoice / Bill Summary',
    footerMsg: 'Thank you for your business!',
    showSign: true,
    address: '123 Silicon Valley Road, Bangalore - 560001',
    gstin: '22AAAAA0000A1Z5',
    instagram: '',
    gmail: '',
    contactNumber: '',
    logoImage: null
  });

  useEffect(() => {
    const loadPrintLayout = async () => {
      try {
        const headerSub = await AsyncStorage.getItem('settings_layout_header_sub') || 'Invoice / Bill Summary';
        const footerMsg = await AsyncStorage.getItem('settings_layout_footer_msg') || 'Thank you for your business!';
        const showSignString = await AsyncStorage.getItem('settings_layout_show_sign');
        const showSign = showSignString !== null ? showSignString === 'true' : true;
        const address = await AsyncStorage.getItem('settings_business_address') || '123 Silicon Valley Road, Bangalore - 560001';
        const gstin = await AsyncStorage.getItem('settings_gstin') || '22AAAAA0000A1Z5';
        const instagram = await AsyncStorage.getItem('settings_layout_instagram') || '';
        const gmail = await AsyncStorage.getItem('settings_layout_gmail') || '';
        const contactNumber = await AsyncStorage.getItem('settings_layout_contact_number') || '';
        const logoImage = await AsyncStorage.getItem('settings_layout_logo_image') || null;
        setPrintLayout({ headerSub, footerMsg, showSign, address, gstin, instagram, gmail, contactNumber, logoImage });
      } catch (err) {
        console.log('Error loading print layout in details screen:', err);
      }
    };
    loadPrintLayout();
  }, []);

  const items = safeJsonParse(invoice.items_json, invoice.items || []);
  const subtotal = Number(invoice.subtotal) || 0;
  const discountAmount = Number(invoice.discount) || 0;
  const discountPercent = Number(
    invoice.discount_percentage ??
      invoice.discountPercentage ??
      (subtotal > 0 ? (discountAmount / subtotal) * 100 : 0)
  ) || 0;

  const handleSharePdf = async () => {
    try {
      await pdfService.shareInvoicePdf(user.shopName, invoice, items, user);
    } catch (err) {
      console.error(err);
      Alert.alert('PDF Error', 'Failed to compile or share the invoice PDF.');
    }
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: colors.background }]}>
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
          {/* Shop Header & Print Layout Details */}
          <View style={{ alignItems: 'center', marginBottom: 15 }}>
            {printLayout.logoImage ? (
              <Image source={{ uri: printLayout.logoImage }} style={{ width: 180, height: 60, resizeMode: 'contain', marginBottom: 4 }} />
            ) : (
              <Text style={{ fontSize: fs(20), fontWeight: '800', color: isDarkMode ? colors.primary : '#7a431d', letterSpacing: 1 }}>
                {user?.shopName || 'SHOP RECEIPT'}
              </Text>
            )}
            <Text style={{ fontSize: fs(12), fontWeight: '600', color: colors.secondaryText, textTransform: 'uppercase', marginTop: 2 }}>
              {printLayout.headerSub}
            </Text>

            <Text style={{ fontSize: fs(11), color: colors.secondaryText, textAlign: 'center', marginTop: 4, paddingHorizontal: 16 }}>
              {printLayout.address}
            </Text>
            {printLayout.gstin ? (
              <Text style={{ fontSize: fs(11), color: colors.secondaryText, fontWeight: '600', marginTop: 2 }}>
                GSTIN: {printLayout.gstin}
              </Text>
            ) : null}

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: 2 }}>
              {printLayout.contactNumber || user?.phone ? (
                <Text style={{ fontSize: fs(10), color: colors.secondaryText, marginRight: 8 }}>
                  📞 {printLayout.contactNumber || user?.phone}
                </Text>
              ) : null}
              {printLayout.gmail || user?.email ? (
                <Text style={{ fontSize: fs(10), color: colors.secondaryText }}>
                  ✉️ {printLayout.gmail || user?.email}
                </Text>
              ) : null}
            </View>
          </View>

          <Divider style={{ marginBottom: 15, backgroundColor: colors.border }} />

          <View style={styles.row}>
            <Text style={[styles.label, { color: colors.secondaryText, fontSize: fs(14) }]}>Invoice Number</Text>
            <Text style={[styles.value, { color: colors.text, fontSize: fs(14) }]}># {invoice.invoice_number}</Text>
          </View>
          <View style={styles.row}>
            <Text style={[styles.label, { color: colors.secondaryText, fontSize: fs(14) }]}>Date</Text>
            <Text style={[styles.value, { color: colors.text, fontSize: fs(14) }]}>{new Date(invoice.created_at).toLocaleString()}</Text>
          </View>
          <View style={styles.row}>
            <Text style={[styles.label, { color: colors.secondaryText, fontSize: fs(14) }]}>Customer Name</Text>
            <Text style={[styles.value, { color: colors.text, fontSize: fs(14) }]}>
              {invoice.customer_name} {invoice.customer_phone ? `(${invoice.customer_phone})` : ''}
            </Text>
          </View>
          <View style={styles.row}>
            <Text style={[styles.label, { color: colors.secondaryText, fontSize: fs(14) }]}>Payment Method</Text>
            <Text style={[styles.value, { color: colors.text, fontSize: fs(14) }]}>{invoice.payment_method}</Text>
          </View>
          <View style={styles.row}>
            <Text style={[styles.label, { color: colors.secondaryText, fontSize: fs(14) }]}>Sync Status</Text>
            <Text
              style={[
                styles.value,
                { color: invoice.sync_status === 'synced' ? colors.success : colors.warning, fontSize: fs(14) },
              ]}
            >
              {invoice.sync_status}
            </Text>
          </View>

          <Divider style={[styles.divider, { backgroundColor: colors.border }]} />

          <Text style={[styles.sectionTitle, { color: colors.text, fontSize: fs(15) }]}>
            Items Purchased ({items.length})
          </Text>
          <View
            style={[
              styles.itemsListBox,
              {
                maxHeight: Math.max(160, Math.min(300, Math.round(windowHeight * 0.36))),
                backgroundColor: colors.inputBackground,
                borderColor: colors.border,
              },
            ]}
          >
            <ScrollView
              nestedScrollEnabled
              showsVerticalScrollIndicator
              contentContainerStyle={styles.itemsListContent}
            >
              {items.map((item, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.invoiceItemRow,
                    {
                      backgroundColor: colors.surface,
                      borderColor: colors.border,
                      marginBottom: idx === items.length - 1 ? 0 : 8,
                    },
                  ]}
                >
                  <View style={styles.invoiceItemInfo}>
                    <Text numberOfLines={2} style={[styles.invoiceItemName, { color: colors.text, fontSize: fs(14) }]}>
                      {item.name}
                    </Text>
                    <Text style={[styles.invoiceItemMeta, { color: colors.secondaryText, fontSize: fs(12) }]}>
                      Qty: {item.quantity} × Rs {Number(item.price).toFixed(2)}
                    </Text>
                  </View>
                  <Text style={[styles.itemTotal, { color: colors.text, fontSize: fs(14) }]}>
                    Rs {Number(item.total).toFixed(2)}
                  </Text>
                </View>
              ))}
            </ScrollView>
          </View>

          <View
            style={[
              styles.totalsContainer,
              {
                backgroundColor: colors.inputBackground,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.secondaryText, fontSize: fs(14) }]}>Subtotal</Text>
              <Text style={[styles.subvalue, { color: colors.text, fontSize: fs(14) }]}>Rs {subtotal.toFixed(2)}</Text>
            </View>
            <View style={styles.row}>
              <Text style={[styles.label, { color: colors.secondaryText, fontSize: fs(14) }]}>Discount ({discountPercent.toFixed(2)}%)</Text>
              <Text style={[styles.discount, { color: colors.error, fontSize: fs(14) }]}>-Rs {discountAmount.toFixed(2)}</Text>
            </View>
            {Number(invoice.tax) > 0 && (
              <View style={styles.row}>
                <Text style={[styles.label, { color: colors.secondaryText, fontSize: fs(14) }]}>Tax</Text>
                <Text style={[styles.subvalue, { color: colors.text, fontSize: fs(14) }]}>+Rs {Number(invoice.tax).toFixed(2)}</Text>
              </View>
            )}
            <Divider style={{ marginVertical: 8, backgroundColor: colors.border }} />
            <View style={styles.row}>
              <Text style={[styles.grandLabel, { color: colors.primary, fontSize: fs(16) }]}>Total</Text>
              <Text style={[styles.grandValue, { color: colors.primary, fontSize: fs(18) }]}>Rs {Number(invoice.total).toFixed(2)}</Text>
            </View>
          </View>

          {/* Social and print layout footer details */}
          <Divider style={{ marginVertical: 12, backgroundColor: colors.border }} />

          <View style={{ marginBottom: 15 }}>
            {printLayout.instagram ? (
              <Text style={{ fontSize: fs(11), color: colors.secondaryText, fontStyle: 'italic', marginBottom: 4 }}>
                📷 Instagram: {printLayout.instagram}
              </Text>
            ) : null}
            {printLayout.footerMsg ? (
              <Text style={{ fontSize: fs(11), color: colors.secondaryText, fontStyle: 'italic', lineHeight: fs(14) }}>
                {printLayout.footerMsg}
              </Text>
            ) : null}
            {printLayout.showSign ? (
              <View style={{ alignSelf: 'flex-end', alignItems: 'center', marginTop: 15, width: 100 }}>
                <Divider style={{ width: '100%', backgroundColor: colors.secondaryText, height: 1 }} />
                <Text style={{ fontSize: fs(9), fontWeight: 'bold', color: colors.secondaryText, marginTop: 4, letterSpacing: 1 }}>SIGN</Text>
              </View>
            ) : null}
          </View>

          <Button
            mode="contained"
            buttonColor={colors.primary}
            textColor={colors.onPrimary}
            onPress={handleSharePdf}
            style={styles.btn}
            icon="share-variant"
          >
            Share PDF Receipt
          </Button>
        </Card.Content>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
  },
  card: {
    elevation: 3,
    borderRadius: 16,
    marginBottom: 30,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 4,
  },
  label: {
    fontSize: 14,
  },
  value: {
    fontWeight: '600',
    fontSize: 14,
  },
  divider: {
    marginVertical: 14,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  itemsListBox: {
    borderWidth: 1,
    borderRadius: 10,
    overflow: 'hidden',
  },
  itemsListContent: {
    padding: 8,
  },
  invoiceItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
  },
  invoiceItemInfo: {
    flex: 1,
    minWidth: 0,
    paddingRight: 10,
  },
  invoiceItemName: {
    fontWeight: '600',
  },
  invoiceItemMeta: {
    marginTop: 2,
  },
  itemTotal: {
    fontSize: 14,
    fontWeight: '600',
    flexShrink: 0,
  },
  totalsContainer: {
    marginTop: 16,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  subvalue: {
    fontWeight: '500',
  },
  discount: {
    fontWeight: '500',
  },
  grandLabel: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  grandValue: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  btn: {
    marginTop: 20,
    borderRadius: 8,
  },
});
