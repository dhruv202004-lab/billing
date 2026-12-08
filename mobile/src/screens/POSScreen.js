import React, { useState, useEffect, useContext, useRef, useCallback } from 'react';
import { View, StyleSheet, ScrollView, Modal, FlatList, Alert, Image, Linking, Platform, useWindowDimensions, RefreshControl } from 'react-native';
import { Text, TextInput, Button, Card, IconButton, Divider, Portal, Dialog, List, Chip } from 'react-native-paper';
import { useIsFocused } from '@react-navigation/native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { AuthContext } from '../context/AuthContext';
import { ThemeContext } from '../context/ThemeContext';
import { dbService } from '../services/dbService';
import { syncService } from '../services/syncService';
import { pdfService } from '../services/pdfService';
import { notificationService } from '../services/notificationService';
import { thermalPrintService } from '../services/thermalPrintService';
import { getDB } from '../database/sqlite';
import * as Print from 'expo-print';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function POSScreen() {
  const { user } = useContext(AuthContext);
  const { colors, isDarkMode, fs } = useContext(ThemeContext);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isWideLayout = windowWidth >= 768;
  const isFocused = useIsFocused();

  const getAvatarColor = (name) => {
    const avatarColors = ['#00bfa5', '#3f51b5', '#ff5722', '#673ab7', '#e91e63', '#795548', '#2196f3', '#4caf50'];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash % avatarColors.length);
    return avatarColors[index];
  };

  const getInitials = (name) => {
    if (!name) return '';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.substring(0, 2).toUpperCase();
  };

  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);

  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [cart, setCart] = useState([]);
  const [discount, setDiscount] = useState('0');
  const [taxRate, setTaxRate] = useState('18'); // default GST is 18%
  const [taxType, setTaxType] = useState('GST'); // 'GST' (CGST+SGST), 'IGST', 'None'
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [customCustomerName, setCustomCustomerName] = useState('');
  const [customCustomerPhone, setCustomCustomerPhone] = useState('');

  // Modals/Dialogs
  const [customerModalVisible, setCustomerModalVisible] = useState(false);
  const [productModalVisible, setProductModalVisible] = useState(false);
  const [successDialogVisible, setSuccessDialogVisible] = useState(false);
  const [newInvoice, setNewInvoice] = useState(null);

  // Quick Customer Create State
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustDialogVisible, setNewCustDialogVisible] = useState(false);

  // Barcode Camera State
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [scannerVisible, setScannerVisible] = useState(false);
  const [scanned, setScanned] = useState(false);

  const [searchProductQuery, setSearchProductQuery] = useState('');
  const [searchCustomerQuery, setSearchCustomerQuery] = useState('');
  const [refreshingList, setRefreshingList] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const receiptRef = useRef(null);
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
      console.log('Error loading print layout in POSScreen:', err);
    }
  };

  const getInvoiceDiscountPercent = (invoice) => {
    const subtotalValue = Number(invoice?.subtotal) || 0;
    const storedPercent = invoice?.discount_percentage ?? invoice?.discountPercentage;
    if (storedPercent !== undefined && storedPercent !== null) {
      return Number(storedPercent) || 0;
    }
    const discountValue = Number(invoice?.discount) || 0;
    return subtotalValue > 0 ? (discountValue / subtotalValue) * 100 : 0;
  };

  const getInvoiceDateStr = (date) => {
    if (!date) return '';
    const invoiceDate = new Date(date);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const day = String(invoiceDate.getDate()).padStart(2, '0');
    const month = months[invoiceDate.getMonth()];
    const year = invoiceDate.getFullYear();
    return `${day}-${month}-${year}`;
  };

  const getInvoiceTimeStr = (date) => {
    if (!date) return '';
    const invoiceDate = new Date(date);
    let hours = invoiceDate.getHours();
    const minutes = String(invoiceDate.getMinutes()).padStart(2, '0');
    const seconds = String(invoiceDate.getSeconds()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const hoursStr = String(hours).padStart(2, '0');
    return `${hoursStr}:${minutes}:${seconds}${ampm}`;
  };

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    try {
      const [p, c] = await Promise.all([
        dbService.getProducts(user.id),
        dbService.getCustomers(user.id),
      ]);
      setProducts(p);
      setCustomers(c);
    } catch (err) {
      console.error(err);
    }
  }, [user?.id]);

  useEffect(() => {
    if (isFocused && user) {
      loadData();
      loadPrintLayout();
      syncService.syncIfEnabled(user.id)
        .then(() => loadData())
        .catch(err => console.log('Auto background sync failed:', err));
    }
  }, [isFocused, user, loadData]);

  useEffect(() => {
    if (!user?.id) return undefined;
    const unsubscribe = dbService.subscribe((entity) => {
      if (entity === 'products' || entity === 'customers' || entity === 'invoices' || entity === 'sync') {
        loadData();
      }
    });
    return unsubscribe;
  }, [user?.id, loadData]);

  useEffect(() => {
    if ((productModalVisible || customerModalVisible) && user?.id) {
      loadData();
    }
  }, [productModalVisible, customerModalVisible, user?.id, loadData]);

  const handleRefreshModalList = async () => {
    if (!user?.id) return;
    setRefreshingList(true);
    try {
      await loadData();
      await syncService.syncIfEnabled(user.id).catch(() => null);
      await loadData();
    } finally {
      setRefreshingList(false);
    }
  };

  useEffect(() => {
    notificationService.requestPermissions().catch((err) => console.log('Notification permission request error:', err));
  }, []);

  // GST & Totals Calculations
  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const discountPercent = Math.max(0, Number(discount) || 0);
  const discountAmt = subtotal * (discountPercent / 100);
  const taxableAmount = Math.max(0, subtotal - discountAmt);

  let taxAmt = 0;
  let cgstAmt = 0;
  let sgstAmt = 0;
  let igstAmt = 0;

  if (taxType === 'GST') {
    const rate = Number(taxRate) || 0;
    taxAmt = taxableAmount * (rate / 100);
    cgstAmt = taxAmt / 2;
    sgstAmt = taxAmt / 2;
  } else if (taxType === 'IGST') {
    const rate = Number(taxRate) || 0;
    taxAmt = taxableAmount * (rate / 100);
    igstAmt = taxAmt;
  }

  const total = Math.max(0, taxableAmount + taxAmt);

  const addToCart = (product) => {
    const existing = cart.find(item => item.id === product.id);
    if (existing) {
      if (existing.quantity >= product.stock) {
        Alert.alert('Out of Stock', `Cannot add more "${product.name}". Local stock limit reached.`);
        return;
      }
      setCart(cart.map(item => item.id === product.id ? { ...item, quantity: item.quantity + 1, total: (item.quantity + 1) * item.price } : item));
    } else {
      if (product.stock <= 0) {
        Alert.alert('Out of Stock', `"${product.name}" has no stock left.`);
        return;
      }
      setCart([...cart, {
        id: product.id,
        productId: product.id,
        name: product.name,
        price: product.price,
        quantity: 1,
        total: product.price
      }]);
    }
    setProductModalVisible(false);
    setSearchProductQuery('');
  };

  const updateQuantity = (itemId, change) => {
    const item = cart.find(i => i.id === itemId);
    const prod = products.find(p => p.id === itemId);
    if (!item) return;

    const newQty = item.quantity + change;
    if (newQty <= 0) {
      setCart(cart.filter(i => i.id !== itemId));
    } else {
      if (prod && newQty > prod.stock) {
        Alert.alert('Out of Stock', 'Cannot add more. Local stock limit reached.');
        return;
      }
      setCart(cart.map(i => i.id === itemId ? { ...i, quantity: newQty, total: newQty * i.price } : i));
    }
  };

  const removeFromCart = (itemId) => {
    setCart(cart.filter(i => i.id !== itemId));
  };

  const handleQuickCustomerCreate = async () => {
    if (!newCustName || !newCustPhone) return;
    try {
      const cust = await dbService.addCustomer(user.id, { name: newCustName, phone: newCustPhone });
      setCustomers([...customers, cust]);
      setSelectedCustomer(cust);
      syncService.syncIfEnabled(user.id).catch((err) => console.log('Quick customer auto sync failed:', err));
      setNewCustName('');
      setNewCustPhone('');
      setNewCustDialogVisible(false);
      setCustomerModalVisible(false);
    } catch (err) {
      console.error(err);
    }
  };

  const handleBarcodeScanned = ({ data }) => {
    if (scanned) return;
    setScanned(true);

    const matched = products.find(p => p.sku === data);
    if (matched) {
      addToCart(matched);
      Alert.alert('Barcode Scanned', `Added "${matched.name}" to cart.`);
    } else {
      Alert.alert('Barcode Scanned', `Product with SKU "${data}" not found in inventory.`);
    }

    setTimeout(() => setScanned(false), 2000);
  };

  const openBarcodeScanner = async () => {
    if (!cameraPermission?.granted) {
      const res = await requestCameraPermission();
      if (!res.granted) {
        Alert.alert('Camera Access Required', 'Please enable camera permissions in settings to scan barcodes.');
        return;
      }
    }
    setScannerVisible(true);
  };

  const handleCheckout = async () => {
    if (cart.length === 0) {
      Alert.alert('Cart is Empty', 'Please add products to checkout.');
      return;
    }
    try {
      const db = await getDB();
      const invoiceNumber = 'INV-' + Date.now().toString().slice(-6);

      let finalCustomerId = null;
      let finalCustName = selectedCustomer ? selectedCustomer.name : (customCustomerName.trim() || 'Walk-in Customer');
      let finalCustPhone = selectedCustomer ? selectedCustomer.phone : (customCustomerPhone.trim() || '');

      if (selectedCustomer) {
        finalCustomerId = selectedCustomer.id;
        if (paymentMethod === 'Credit') {
          const newBalance = (selectedCustomer.outstanding_balance || 0) + total;
          await dbService.updateCustomer(user.id, selectedCustomer.id, {
            name: selectedCustomer.name,
            phone: selectedCustomer.phone,
            email: selectedCustomer.email || '',
            outstandingBalance: newBalance
          });
        }
      } else if (finalCustName && finalCustName.toLowerCase() !== 'walk-in customer') {
        let existingCust = null;
        if (finalCustPhone) {
          existingCust = await db.getFirstAsync('SELECT * FROM customers WHERE phone = ? AND user_id = ?;', [finalCustPhone, user.id]);
        }
        if (existingCust) {
          finalCustomerId = existingCust.id;
          if (paymentMethod === 'Credit') {
            const newBalance = (existingCust.outstanding_balance || 0) + total;
            await dbService.updateCustomer(user.id, existingCust.id, {
              name: existingCust.name,
              phone: existingCust.phone,
              email: existingCust.email || '',
              outstandingBalance: newBalance
            });
          }
        } else {
          const newCust = await dbService.addCustomer(user.id, {
            name: finalCustName,
            phone: finalCustPhone,
            email: '',
            outstandingBalance: paymentMethod === 'Credit' ? total : 0
          });
          finalCustomerId = newCust.id;
        }
      }

      const invoiceData = {
        invoiceNumber,
        customerId: finalCustomerId,
        customerName: finalCustName,
        customerPhone: finalCustPhone,
        items: cart,
        subtotal,
        discount: discountAmt,
        discountPercentage: discountPercent,
        tax: taxAmt,
        taxType,
        cgst: cgstAmt,
        sgst: sgstAmt,
        igst: igstAmt,
        total,
        paymentMethod
      };

      const inv = await dbService.addInvoice(user.id, invoiceData);
      setNewInvoice(inv);
      syncService.syncIfEnabled(user.id).catch((err) => console.log('Invoice auto sync failed:', err));

      // Low stock notification trigger check
      const updatedProducts = products.map(p => {
        const cartItem = cart.find(c => c.productId === p.id);
        if (cartItem) {
          const finalStock = p.stock - cartItem.quantity;
          if (finalStock <= 5) {
            notificationService.triggerLowStockAlert(p.name, finalStock);
          }
          return { ...p, stock: finalStock };
        }
        return p;
      });
      setProducts(updatedProducts);

      setSuccessDialogVisible(true);

      setCart([]);
      setDiscount('0');
      setTaxRate('18');
      setTaxType('GST');
      setSelectedCustomer(null);
      setCustomCustomerName('');
      setCustomCustomerPhone('');
      setPaymentMethod('Cash');
    } catch (err) {
      console.error(err);
      Alert.alert('Checkout Error', 'Failed to generate invoice.');
    }
  };

  const handleSharePdf = async () => {
    if (!newInvoice || isSharing) return;
    setIsSharing(true);
    try {
      await pdfService.shareInvoicePdf(user.shopName, newInvoice, newInvoice.items, user);
      setSuccessDialogVisible(false);
    } catch (err) {
      console.error(err);
      const errMsg = err.message || '';
      if (!errMsg.includes('rejected') && !errMsg.includes('cancel') && !errMsg.includes('dismiss')) {
        Alert.alert('PDF Error', 'Failed to generate PDF invoice.');
      }
    } finally {
      setIsSharing(false);
    }
  };

  const handleShareImage = async () => {
    if (!newInvoice || isSharing) return;
    setIsSharing(true);
    try {
      if (!receiptRef.current) {
        throw new Error('Receipt view is not ready yet.');
      }

      const uri = await captureRef(receiptRef, {
        format: 'png',
        quality: 0.9,
      });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: `Invoice_${newInvoice.invoice_number}`,
          UTI: 'public.png',
        });
        setSuccessDialogVisible(false);
      } else {
        Alert.alert('Sharing Error', 'Sharing is not available on this device.');
      }
    } catch (err) {
      console.error(err);
      const errMsg = err.message || '';
      if (!errMsg.includes('rejected') && !errMsg.includes('cancel') && !errMsg.includes('dismiss')) {
        Alert.alert('Share Error', 'Failed to capture and share receipt image.');
      }
    } finally {
      setIsSharing(false);
    }
  };

  const handleSendTextBill = () => {
    if (!newInvoice) return;
    const phone = newInvoice.customer_phone || '';
    if (!phone) {
      Alert.alert('No Phone Number', 'This customer does not have a phone number saved.');
      return;
    }
    const cleanPhone = phone.replace(/[^0-9+]/g, '');

    const itemsList = newInvoice.items || [];
    const itemsText = itemsList.map((item, idx) =>
      `${idx + 1}. *${item.name}* - ${item.quantity}x @ ₹${item.price.toFixed(2)} = ₹${item.total.toFixed(2)}`
    ).join('\n');

    const shopName = user?.shopName || 'Our Shop';
    const invoiceNum = newInvoice.invoice_number;
    const dateStr = newInvoice.created_at ? new Date(newInvoice.created_at).toLocaleDateString() : new Date().toLocaleDateString();

    const discountText = newInvoice.discount > 0 ? `\n*Discount:* -₹${newInvoice.discount.toFixed(2)}` : '';
    const taxText = newInvoice.tax > 0 ? `\n*Tax (${newInvoice.tax_type}):* +₹${newInvoice.tax.toFixed(2)}` : '';

    const receiptMsg = `*INVOICE FROM ${shopName.toUpperCase()}*
----------------------------------------
*Invoice No:* ${invoiceNum}
*Date:* ${dateStr}
*Customer:* ${newInvoice.customer_name}
----------------------------------------
*Items Purchased:*
${itemsText}
----------------------------------------
*Subtotal:* ₹${newInvoice.subtotal.toFixed(2)}${discountText}${taxText}
*GRAND TOTAL: ₹${newInvoice.total.toFixed(2)}*
----------------------------------------
*Payment Method:* ${newInvoice.payment_method}
Thank you for your business!`;

    const whatsappUrl = `whatsapp://send?phone=${cleanPhone}&text=${encodeURIComponent(receiptMsg)}`;
    const smsUrl = `sms:${cleanPhone}${Platform.OS === 'ios' ? '&' : '?'}body=${encodeURIComponent(receiptMsg)}`;

    Linking.openURL(whatsappUrl).catch(() => {
      Linking.openURL(smsUrl).catch(() => {
        Alert.alert('Error', 'Could not open WhatsApp or SMS on this device.');
      });
    });
  };

  const handleSendBillPress = async () => {
    if (!newInvoice || isSharing) return;
    setIsSharing(true);
    try {
      const cleanPhone = (newInvoice.customer_phone || '').replace(/[^0-9]/g, '');
      if (!cleanPhone) {
        Alert.alert('No Contact Number', 'This customer does not have a contact number saved.');
        return;
      }

      const pdfUri = await pdfService.createInvoicePdf(
        user?.shopName || 'SHOP',
        newInvoice,
        newInvoice.items,
        user
      );
      const fileName = `Invoice_${String(newInvoice.invoice_number).replace(/[^a-zA-Z0-9_-]/g, '')}.pdf`;

      const { NativeModules } = require('react-native');
      if (NativeModules.RNShare) {
        const Share = require('react-native-share').default;
        await Share.shareSingle({
          title: 'Share Invoice PDF',
          url: pdfUri,
          type: 'application/pdf',
          filename: fileName,
          social: Share.Social.WHATSAPP,
          whatsAppNumber: cleanPhone,
        });
      } else if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(pdfUri, {
          mimeType: 'application/pdf',
          dialogTitle: fileName,
          UTI: 'com.adobe.pdf',
        });
      } else {
        throw new Error('PDF sharing is not available on this device.');
      }

      setSuccessDialogVisible(false);
    } catch (err) {
      console.error('PDF share failed:', err);
      Alert.alert('PDF Share Error', err.message || 'Failed to generate or share the invoice PDF.');
    } finally {
      setIsSharing(false);
    }
  };

  const handleSystemPrint = async () => {
    if (!newInvoice || isPrinting) return;
    setIsPrinting(true);
    try {
      const db = await getDB();
      const enrichedItems = await Promise.all(newInvoice.items.map(async (item) => {
        const prod = await db.getFirstAsync('SELECT description, brand FROM products WHERE id = ?;', [item.id]);
        return {
          ...item,
          description: prod?.description || '',
          brand: prod?.brand || '',
        };
      }));
      const customerPhone = newInvoice.customer_phone || '';
      const html = pdfService.generateInvoiceHtml(user.shopName, newInvoice, enrichedItems, user, customerPhone, {
        headerSub: printLayout.headerSub,
        footerMsg: printLayout.footerMsg,
        showSign: printLayout.showSign,
        address: printLayout.address,
        gstin: printLayout.gstin,
        instagram: printLayout.instagram,
        gmail: printLayout.gmail,
        contactNumber: printLayout.contactNumber,
        logoImage: printLayout.logoImage
      });
      await Print.printAsync({ html });
    } catch (err) {
      console.error(err);
      const errMsg = err.message || '';
      if (!errMsg.includes('rejected') && !errMsg.includes('cancel') && !errMsg.includes('dismiss')) {
        Alert.alert('Print Error', 'Failed to open system print dialog.');
      }
    } finally {
      setIsPrinting(false);
    }
  };

  const handleThermalPrint = () => {
    if (!newInvoice) return;
    const printData = thermalPrintService.formatInvoice(user.shopName, newInvoice, newInvoice.items, {
      headerSub: printLayout.headerSub,
      footerMsg: printLayout.footerMsg,
      address: printLayout.address,
      gstin: printLayout.gstin,
      instagram: printLayout.instagram,
      gmail: printLayout.gmail,
      contactNumber: printLayout.contactNumber
    });
    Alert.alert(
      'Thermal Printer Payload',
      'The receipt has been formatted in standard ESC/POS. Preview:\n\n' + printData.substring(0, 150) + '...',
      [
        { text: 'Close' },
        {
          text: 'Send Raw ESC/POS',
          onPress: () => thermalPrintService.printRawSocket('192.168.1.100', 9100, printData)
        }
      ]
    );
  };

  const filteredProducts = products.filter(p =>
    p.name.toLowerCase().includes(searchProductQuery.toLowerCase()) ||
    (p.sku && p.sku.toLowerCase().includes(searchProductQuery.toLowerCase()))
  );

  const filteredCustomers = customers.filter(c => {
    const query = searchCustomerQuery.trim().toLowerCase();
    if (!query) return true;
    return (
      (c.name && c.name.toLowerCase().includes(query)) ||
      (c.phone && c.phone.toLowerCase().includes(query)) ||
      (c.email && c.email.toLowerCase().includes(query))
    );
  });

  const cardSurfaceStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: isDarkMode ? 1 : 0,
  };

  const cartListMaxHeight = isWideLayout
    ? Math.max(260, Math.round(windowHeight * 0.62))
    : Math.max(220, Math.round(windowHeight * 0.38));

  const cartSection = (
    <View style={[styles.cartSection, isWideLayout && styles.wideLeftColumn]}>
      {/* Customer Selection Card */}
      <Card style={[styles.customerCard, cardSurfaceStyle]}>
        <Card.Content style={styles.customerContent}>
          <View style={styles.customerHeaderRow}>
            <Text style={[styles.custLabel, { color: colors.secondaryText, fontSize: fs(12) }]}>Customer Details</Text>
            <Button
              mode="text"
              compact
              onPress={() => setCustomerModalVisible(true)}
              textColor={colors.primary}
              icon="account-search-outline"
              labelStyle={{ fontSize: fs(13), fontWeight: '600' }}
            >
              {selectedCustomer ? 'Change Customer' : 'Select from Directory'}
            </Button>
          </View>

          {selectedCustomer ? (
            <View
              style={[
                styles.selectedCustomerBox,
                { backgroundColor: colors.inputBackground, borderColor: colors.border },
              ]}
            >
              <View style={[styles.avatar, { backgroundColor: getAvatarColor(selectedCustomer.name), marginLeft: 0 }]}>
                <Text style={styles.avatarText}>{getInitials(selectedCustomer.name)}</Text>
              </View>
              <View style={styles.selectedCustomerDetails}>
                <Text numberOfLines={1} style={[styles.selectedCustName, { color: colors.text, fontSize: fs(15) }]}>
                  {selectedCustomer.name}
                </Text>
                <Text numberOfLines={1} style={[styles.selectedCustPhone, { color: colors.secondaryText, fontSize: fs(12) }]}>
                  {selectedCustomer.phone}
                </Text>
              </View>
              <IconButton
                icon="close-circle-outline"
                iconColor={colors.error}
                size={22}
                onPress={() => setSelectedCustomer(null)}
                style={{ margin: 0 }}
              />
            </View>
          ) : (
            <View style={styles.customCustomerForm}>
              <TextInput
                placeholder="Customer Name"
                placeholderTextColor={colors.placeholder}
                textColor={colors.text}
                value={customCustomerName}
                onChangeText={setCustomCustomerName}
                mode="outlined"
                dense
                style={[styles.customCustomerInput, { backgroundColor: colors.inputBackground, fontSize: fs(13) }]}
                activeOutlineColor={colors.primary}
                outlineColor={colors.border}
                left={<TextInput.Icon icon="account-outline" color={colors.secondaryText} size={20} />}
              />
              <TextInput
                placeholder="Mobile Number"
                placeholderTextColor={colors.placeholder}
                textColor={colors.text}
                value={customCustomerPhone}
                onChangeText={setCustomCustomerPhone}
                keyboardType="phone-pad"
                mode="outlined"
                dense
                style={[styles.customCustomerInput, { marginLeft: 8, backgroundColor: colors.inputBackground, fontSize: fs(13) }]}
                activeOutlineColor={colors.primary}
                outlineColor={colors.border}
                left={<TextInput.Icon icon="phone-outline" color={colors.secondaryText} size={20} />}
              />
            </View>
          )}
        </Card.Content>
      </Card>

      {/* POS Cart List Header */}
      <View style={styles.cartHeaderRow}>
        <Text style={[styles.cartTitle, { color: colors.text, fontSize: fs(16) }]}>Billing Cart ({cart.length} items)</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <IconButton
            icon="barcode-scan"
            iconColor={colors.primary}
            size={24}
            onPress={openBarcodeScanner}
            style={{ marginRight: 4 }}
          />
          <Button
            icon="plus"
            mode="contained"
            buttonColor={colors.primary}
            textColor={colors.onPrimary}
            onPress={() => setProductModalVisible(true)}
          >
            Add Item
          </Button>
        </View>
      </View>

      {cart.length === 0 ? (
        <View style={[styles.emptyCartContainer, cardSurfaceStyle, { borderRadius: 12, paddingVertical: 20 }]}>
          <IconButton icon="calculator" size={44} iconColor={colors.placeholder} />
          <Text style={[styles.emptyCartText, { color: colors.secondaryText, fontSize: fs(14) }]}>
            POS terminal ready. Scan or add items to start billing.
          </Text>
        </View>
      ) : (
        <View style={[styles.cartListWrapper, cardSurfaceStyle, { maxHeight: cartListMaxHeight }]}>
          <ScrollView
            style={styles.cartListScroll}
            contentContainerStyle={styles.cartListContent}
            nestedScrollEnabled
            showsVerticalScrollIndicator
          >
            {cart.map((item, idx) => (
              <View
                key={item.id}
                style={[
                  styles.cartItemCard,
                  {
                    backgroundColor: colors.inputBackground,
                    borderColor: colors.border,
                    marginBottom: idx === cart.length - 1 ? 0 : 8,
                  },
                ]}
              >
                <View style={styles.cartItemInfo}>
                  <Text numberOfLines={2} style={[styles.itemName, { color: colors.text, fontSize: fs(15) }]}>
                    {item.name}
                  </Text>
                  <Text style={[styles.itemSub, { color: colors.secondaryText, fontSize: fs(12) }]}>
                    ₹{Number(item.price).toFixed(2)} × {item.quantity}
                  </Text>
                </View>

                <View style={[styles.qtyContainer, { borderColor: colors.border, backgroundColor: colors.surface }]}>
                  <IconButton
                    icon="minus"
                    size={16}
                    iconColor={colors.primary}
                    onPress={() => updateQuantity(item.id, -1)}
                    style={styles.qtyBtn}
                  />
                  <Text style={[styles.qtyText, { color: colors.text, fontSize: fs(14) }]}>{item.quantity}</Text>
                  <IconButton
                    icon="plus"
                    size={16}
                    iconColor={colors.primary}
                    onPress={() => updateQuantity(item.id, 1)}
                    style={styles.qtyBtn}
                  />
                </View>

                <View style={styles.cartItemRight}>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.itemTotal, { color: colors.text, fontSize: fs(14) }]}>
                    ₹{Number(item.total).toFixed(2)}
                  </Text>
                  <IconButton
                    icon="delete-outline"
                    size={18}
                    iconColor={colors.error}
                    onPress={() => removeFromCart(item.id)}
                    style={styles.deleteItemBtn}
                    accessibilityLabel={`Remove ${item.name}`}
                  />
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );

  const summarySection = (
    <Card
      style={[
        styles.footerCard,
        cardSurfaceStyle,
        isWideLayout ? styles.wideRightColumn : { maxHeight: Math.round(windowHeight * 0.44) },
      ]}
    >
      <ScrollView
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Card.Content style={styles.footerContent}>
          <View style={styles.inputRow}>
            <TextInput
              label="Discount (%)"
              value={discount}
              onChangeText={setDiscount}
              keyboardType="numeric"
              mode="outlined"
              dense
              textColor={colors.text}
              placeholderTextColor={colors.placeholder}
              style={[styles.calcInput, { flex: 1.15, backgroundColor: colors.inputBackground }]}
              activeOutlineColor={colors.primary}
              outlineColor={colors.border}
            />
            <TextInput
              label="Tax Rate (%)"
              value={taxRate}
              onChangeText={setTaxRate}
              keyboardType="numeric"
              mode="outlined"
              dense
              textColor={colors.text}
              placeholderTextColor={colors.placeholder}
              style={[
                styles.calcInput,
                {
                  flex: 1,
                  backgroundColor: taxType === 'None' ? colors.disabled : colors.inputBackground,
                },
              ]}
              activeOutlineColor={colors.primary}
              outlineColor={colors.border}
              disabled={taxType === 'None'}
            />
          </View>

          {/* GST Type Selector */}
          <View style={styles.taxSelectorRow}>
            <Text style={[styles.taxLabel, { color: colors.secondaryText, fontSize: fs(12) }]}>Tax Type:</Text>
            <View style={styles.taxOptions}>
              {['GST', 'IGST', 'None'].map((type) => {
                const isSelected = taxType === type;
                return (
                  <Chip
                    key={type}
                    compact
                    selected={isSelected}
                    onPress={() => setTaxType(type)}
                    style={[
                      styles.taxChip,
                      {
                        backgroundColor: isSelected ? colors.primary : colors.inputBackground,
                        borderColor: isSelected ? colors.primary : colors.border,
                        borderWidth: 1,
                      },
                    ]}
                    textStyle={{
                      color: isSelected ? colors.onPrimary : colors.text,
                      fontWeight: '600',
                      fontSize: fs(11),
                      marginVertical: 0,
                    }}
                    selectedColor={isSelected ? colors.onPrimary : colors.text}
                    showSelectedOverlay={false}
                  >
                    {type}
                  </Chip>
                );
              })}
            </View>
          </View>

          {/* Payment Method Selector */}
          <View style={styles.paymentContainer}>
            <Text style={[styles.payLabel, { color: colors.secondaryText, fontSize: fs(12) }]}>Payment:</Text>
            <View style={styles.payOptionRow}>
              {['Cash', 'Card', 'UPI', 'Credit'].map((method) => {
                const isSelected = paymentMethod === method;
                return (
                  <Chip
                    key={method}
                    compact
                    selected={isSelected}
                    onPress={() => setPaymentMethod(method)}
                    style={[
                      styles.payChip,
                      {
                        backgroundColor: isSelected ? colors.primary : colors.inputBackground,
                        borderColor: isSelected ? colors.primary : colors.border,
                        borderWidth: 1,
                      },
                    ]}
                    textStyle={{
                      color: isSelected ? colors.onPrimary : colors.text,
                      fontWeight: '600',
                      fontSize: fs(11),
                      marginVertical: 0,
                      marginHorizontal: 6,
                    }}
                    selectedColor={isSelected ? colors.onPrimary : colors.text}
                    showSelectedOverlay={false}
                  >
                    {method}
                  </Chip>
                );
              })}
            </View>
          </View>

          <Divider style={{ marginVertical: 6, backgroundColor: colors.border }} />

          {/* Totals Summary with CGST/SGST/IGST breakouts */}
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: colors.secondaryText, fontSize: fs(13) }]}>Subtotal</Text>
            <Text style={[styles.summaryVal, { color: colors.text, fontSize: fs(13) }]}>₹{subtotal.toFixed(2)}</Text>
          </View>

          {taxType !== 'None' && (
            <>
              <View style={styles.summaryRow}>
                <Text style={[styles.summaryLabel, { color: colors.secondaryText, fontSize: fs(13) }]}>Tax ({taxType} {taxRate}%)</Text>
                <Text style={[styles.summaryVal, { color: colors.text, fontSize: fs(13) }]}>+₹{taxAmt.toFixed(2)}</Text>
              </View>
              {cgstAmt > 0 && sgstAmt > 0 && (
                <View style={styles.summaryRow}>
                  <Text style={[styles.taxBreakoutLabel, { color: colors.placeholder, fontSize: fs(11) }]}>
                    CGST: ₹{cgstAmt.toFixed(2)}  ·  SGST: ₹{sgstAmt.toFixed(2)}
                  </Text>
                </View>
              )}
              {igstAmt > 0 && (
                <View style={styles.summaryRow}>
                  <Text style={[styles.taxBreakoutLabel, { color: colors.placeholder, fontSize: fs(11) }]}>  - IGST</Text>
                  <Text style={[styles.taxBreakoutVal, { color: colors.secondaryText, fontSize: fs(11) }]}>+₹{igstAmt.toFixed(2)}</Text>
                </View>
              )}
            </>
          )}

          {discountAmt >= 0 && (
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, { color: colors.secondaryText, fontSize: fs(13) }]}>Discount ({discountPercent.toFixed(2)}%)</Text>
              <Text style={[styles.summaryVal, { color: colors.error, fontSize: fs(13) }]}>-₹{discountAmt.toFixed(2)}</Text>
            </View>
          )}

          <View style={[styles.summaryRow, { marginTop: 3 }]}>
            <Text style={[styles.grandLabel, { color: colors.primary, fontSize: fs(16) }]}>Total Amount</Text>
            <Text style={[styles.grandVal, { color: colors.primary, fontSize: fs(18) }]}>₹{total.toFixed(2)}</Text>
          </View>

          <Button
            mode="contained"
            buttonColor={colors.primary}
            textColor={colors.onPrimary}
            onPress={handleCheckout}
            disabled={cart.length === 0}
            style={styles.checkoutBtn}
            contentStyle={{ paddingVertical: 2 }}
          >
            Generate Bill
          </Button>
        </Card.Content>
      </ScrollView>
    </Card>
  );

  return (
    <Portal.Host>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.billingLayout, isWideLayout && styles.billingLayoutWide]}>
          {cartSection}
          {summarySection}
        </View>

        {/* MODAL: Select Customer */}
        <Modal
          visible={customerModalVisible}
          animationType="slide"
          onRequestClose={() => {
            setCustomerModalVisible(false);
            setSearchCustomerQuery('');
          }}
        >
          <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.text, fontSize: fs(20) }]}>Select Customer</Text>
              <IconButton
                icon="close"
                iconColor={colors.text}
                onPress={() => {
                  setCustomerModalVisible(false);
                  setSearchCustomerQuery('');
                }}
              />
            </View>

            <View style={styles.modalActionRow}>
              <Button
                mode="contained"
                buttonColor={colors.primary}
                textColor={colors.onPrimary}
                onPress={() => {
                  setSelectedCustomer(null);
                  setCustomerModalVisible(false);
                  setSearchCustomerQuery('');
                }}
                style={{ flex: 1, marginRight: 8 }}
              >
                Walk-in Customer
              </Button>
              <Button
                mode="outlined"
                onPress={() => setNewCustDialogVisible(true)}
                textColor={colors.primary}
                style={{ borderColor: colors.primary }}
              >
                + New Customer
              </Button>
            </View>

            <TextInput
              placeholder="Search by Name or Mobile..."
              placeholderTextColor={colors.placeholder}
              textColor={colors.text}
              value={searchCustomerQuery}
              onChangeText={setSearchCustomerQuery}
              mode="outlined"
              dense
              style={[styles.searchBar, { backgroundColor: colors.inputBackground }]}
              activeOutlineColor={colors.primary}
              outlineColor={colors.border}
              left={<TextInput.Icon icon="magnify" color={colors.secondaryText} />}
              right={
                searchCustomerQuery ? (
                  <TextInput.Icon
                    icon="close-circle"
                    color={colors.secondaryText}
                    onPress={() => setSearchCustomerQuery('')}
                  />
                ) : null
              }
            />

            <FlatList
              data={filteredCustomers}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 24, gap: 8, flexGrow: 1 }}
              refreshControl={
                <RefreshControl
                  refreshing={refreshingList}
                  onRefresh={handleRefreshModalList}
                  tintColor={colors.primary}
                  colors={[colors.primary]}
                />
              }
              ListEmptyComponent={
                <View style={{ paddingVertical: 40, alignItems: 'center' }}>
                  <Text style={{ color: colors.secondaryText, fontSize: fs(14) }}>
                    {searchCustomerQuery.trim() ? 'No matching customers found.' : 'No customers found.'}
                  </Text>
                </View>
              }
              renderItem={({ item }) => (
                <List.Item
                  title={item.name}
                  titleStyle={{ color: colors.text, fontWeight: 'bold', fontSize: fs(15) }}
                  description={item.phone}
                  descriptionStyle={{ color: colors.secondaryText, fontSize: fs(13) }}
                  left={() => (
                    <View style={[styles.avatar, { backgroundColor: getAvatarColor(item.name) }]}>
                      <Text style={styles.avatarText}>{getInitials(item.name)}</Text>
                    </View>
                  )}
                  onPress={() => {
                    setSelectedCustomer(item);
                    setCustomerModalVisible(false);
                    setSearchCustomerQuery('');
                  }}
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
          </View>
        </Modal>

        {/* MODAL: Select Product */}
        <Modal
          visible={productModalVisible}
          animationType="slide"
          onRequestClose={() => setProductModalVisible(false)}
        >
          <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.text, fontSize: fs(20) }]}>Add Product to Bill</Text>
              <IconButton icon="close" iconColor={colors.text} onPress={() => setProductModalVisible(false)} />
            </View>

            <TextInput
              placeholder="Search by Name or SKU..."
              placeholderTextColor={colors.placeholder}
              textColor={colors.text}
              value={searchProductQuery}
              onChangeText={setSearchProductQuery}
              mode="outlined"
              style={[styles.searchBar, { backgroundColor: colors.inputBackground }]}
              activeOutlineColor={colors.primary}
              outlineColor={colors.border}
            />

            <FlatList
              data={filteredProducts}
              keyExtractor={(item) => item.id}
              contentContainerStyle={{ paddingBottom: 24, gap: 8 }}
              refreshControl={
                <RefreshControl
                  refreshing={refreshingList}
                  onRefresh={handleRefreshModalList}
                  tintColor={colors.primary}
                  colors={[colors.primary]}
                />
              }
              renderItem={({ item }) => (
                <List.Item
                  title={item.name}
                  titleStyle={{ color: colors.text, fontWeight: 'bold', fontSize: fs(15) }}
                  description={`Price: ₹${item.price.toFixed(2)} | Stock: ${item.stock} | SKU: ${item.sku || 'N/A'}`}
                  descriptionStyle={{ color: colors.secondaryText, fontSize: fs(13) }}
                  left={() => (
                    item.image ? (
                      <Image source={{ uri: item.image }} style={styles.listProductImage} />
                    ) : (
                      <List.Icon icon="package-variant-closed" color={colors.primary} />
                    )
                  )}
                  right={() => <IconButton icon="plus-circle-outline" iconColor={colors.primary} />}
                  onPress={() => addToCart(item)}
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
          </View>
        </Modal>

        {/* MODAL: Camera Barcode Scanner */}
        <Modal
          visible={scannerVisible}
          animationType="slide"
          onRequestClose={() => setScannerVisible(false)}
        >
          <View style={[styles.cameraContainer, { backgroundColor: colors.background }]}>
            <View style={[styles.modalHeader, { borderBottomColor: colors.border, paddingHorizontal: 16 }]}>
              <Text style={[styles.modalTitle, { color: colors.text, fontSize: fs(20) }]}>Scan Item Barcode</Text>
              <IconButton icon="close" iconColor={colors.text} onPress={() => setScannerVisible(false)} />
            </View>
            <CameraView
              style={styles.cameraView}
              barcodeScannerSettings={{
                barcodeTypes: ['qr', 'ean13', 'ean8', 'code128', 'upc_a'],
              }}
              onBarcodeScanned={handleBarcodeScanned}
            />
            <Text style={[styles.cameraTip, { color: colors.secondaryText, fontSize: fs(14) }]}>
              Align the product barcode within the camera view.
            </Text>
          </View>
        </Modal>

        {/* DIALOG: Quick Customer Register */}
        <Portal>
          <Dialog
            visible={newCustDialogVisible}
            onDismiss={() => setNewCustDialogVisible(false)}
            style={{ backgroundColor: colors.surface }}
          >
            <Dialog.Title style={{ color: colors.text }}>Add Customer</Dialog.Title>
            <Dialog.Content>
              <TextInput
                label="Customer Name"
                value={newCustName}
                onChangeText={setNewCustName}
                mode="outlined"
                textColor={colors.text}
                placeholderTextColor={colors.placeholder}
                style={{ marginBottom: 12, backgroundColor: colors.inputBackground }}
                activeOutlineColor={colors.primary}
                outlineColor={colors.border}
              />
              <TextInput
                label="Phone Number"
                value={newCustPhone}
                onChangeText={setNewCustPhone}
                keyboardType="phone-pad"
                mode="outlined"
                textColor={colors.text}
                placeholderTextColor={colors.placeholder}
                style={{ backgroundColor: colors.inputBackground }}
                activeOutlineColor={colors.primary}
                outlineColor={colors.border}
              />
            </Dialog.Content>
            <Dialog.Actions>
              <Button textColor={colors.secondaryText} onPress={() => setNewCustDialogVisible(false)}>Cancel</Button>
              <Button textColor={colors.primary} onPress={handleQuickCustomerCreate}>Create & Select</Button>
            </Dialog.Actions>
          </Dialog>

          {/* MODAL: Success Invoice Preview & Actions */}
          <Modal
            visible={successDialogVisible}
            animationType="slide"
            onRequestClose={() => setSuccessDialogVisible(false)}
          >
            <View style={[styles.previewModalContainer, { backgroundColor: colors.background }]}>
              <View
                style={[
                  styles.modalHeader,
                  {
                    borderBottomColor: colors.border,
                    backgroundColor: isDarkMode ? colors.header : colors.surface,
                    paddingHorizontal: 16,
                    paddingTop: 10,
                    marginBottom: 0,
                  },
                ]}
              >
                <Text style={[styles.modalTitle, { color: colors.text, fontSize: fs(20) }]}>Bill Preview</Text>
                <IconButton icon="close" iconColor={colors.text} onPress={() => setSuccessDialogVisible(false)} />
              </View>

              <ScrollView contentContainerStyle={styles.receiptScrollContent}>
                {/* Print/Capture Receipt Paper — intentionally kept with print colors */}
                <View ref={receiptRef} collapsable={false} style={{ backgroundColor: '#ffffff', padding: 24, borderRadius: 4, borderWidth: 1, borderColor: '#ebdcd0' }}>
                  {/* Top Invoice Label */}
                  <Text style={{ textAlign: 'right', fontSize: 11, letterSpacing: 2, color: '#7a431d', fontWeight: 'bold', textTransform: 'uppercase', marginBottom: 12 }}>
                    {printLayout.headerSub || 'INVOICE / BILL SUMMARY'}
                  </Text>

                  {/* Logo or Shop Name Box */}
                  <View style={{ alignItems: 'center', marginBottom: 15 }}>
                    {printLayout.logoImage ? (
                      <Image source={{ uri: printLayout.logoImage }} style={{ width: 180, height: 60, resizeMode: 'contain', marginBottom: 8 }} />
                    ) : (
                      <View style={{ backgroundColor: '#7a431d', paddingVertical: 12, paddingHorizontal: 36, borderRadius: 2, marginBottom: 8 }}>
                        <Text style={{ color: '#ffffff', fontSize: 26, fontWeight: '800', letterSpacing: 2 }}>
                          {(user?.shopName || 'SHOP RECEIPT').toUpperCase()}
                        </Text>
                      </View>
                    )}
                    <Text style={{ fontSize: 12, color: '#475569', textAlign: 'center', lineHeight: 16 }}>
                      {printLayout.address}
                    </Text>
                    <Text style={{ fontSize: 12, color: '#475569', textAlign: 'center', marginTop: 2 }}>
                      {printLayout.gmail || user?.email || 'contact@lumina.com'}
                    </Text>
                  </View>

                  <View style={{ borderTopWidth: 1.5, borderColor: '#ebdcd0', marginVertical: 15 }} />

                  {/* Customer and Invoice Metadata Section */}
                  <View style={{ flexDirection: 'row', marginBottom: 25 }}>
                    <View style={{ flex: 1.0, paddingRight: 8 }}>
                      <Text style={{ fontSize: 12, color: '#64748b', marginBottom: 4, fontWeight: 'bold' }}>To,</Text>
                      <Text style={{ fontSize: 15, fontWeight: 'bold', color: '#0f172a' }}>{newInvoice?.customer_name}</Text>
                      {newInvoice?.customer_phone ? (
                        <Text style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>{newInvoice.customer_phone}</Text>
                      ) : null}
                    </View>

                    <View style={{ flex: 1.4, borderLeftWidth: 1.5, borderColor: '#ebdcd0', paddingLeft: 12 }}>
                      <View style={{ flexDirection: 'row', paddingVertical: 3 }}>
                        <Text style={{ fontSize: 11, fontWeight: '600', color: '#64748b', width: 70 }}>Invoice No</Text>
                        <Text style={{ fontSize: 11, color: '#0f172a', fontWeight: 'bold', flex: 1 }}>: {newInvoice?.invoice_number}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', paddingVertical: 3 }}>
                        <Text style={{ fontSize: 11, fontWeight: '600', color: '#64748b', width: 70 }}>Invoice Dt</Text>
                        <Text style={{ fontSize: 11, color: '#0f172a', flex: 1 }}>: {getInvoiceDateStr(newInvoice?.created_at)}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', paddingVertical: 3 }}>
                        <Text style={{ fontSize: 11, fontWeight: '600', color: '#64748b', width: 70 }}>Time</Text>
                        <Text style={{ fontSize: 11, color: '#0f172a', flex: 1 }}>: {getInvoiceTimeStr(newInvoice?.created_at)}</Text>
                      </View>
                    </View>
                  </View>

                  {/* Items Table Header */}
                  <View style={{ flexDirection: 'row', backgroundColor: '#7a431d', paddingVertical: 10, paddingHorizontal: 8, borderTopLeftRadius: 2, borderTopRightRadius: 2, borderWidth: 1, borderColor: '#7a431d' }}>
                    <Text style={{ flex: 0.6, color: '#ffffff', fontSize: 11, fontWeight: 'bold', textTransform: 'uppercase', textAlign: 'center' }}>Sr.</Text>
                    <Text style={{ flex: 3, color: '#ffffff', fontSize: 11, fontWeight: 'bold', textTransform: 'uppercase' }}>Description</Text>
                    <Text style={{ flex: 1, color: '#ffffff', fontSize: 11, fontWeight: 'bold', textTransform: 'uppercase', textAlign: 'center' }}>Qty</Text>
                    <Text style={{ flex: 1.8, color: '#ffffff', fontSize: 11, fontWeight: 'bold', textTransform: 'uppercase', textAlign: 'right' }}>Rate</Text>
                    <Text style={{ flex: 2, color: '#ffffff', fontSize: 11, fontWeight: 'bold', textTransform: 'uppercase', textAlign: 'right' }}>Total</Text>
                  </View>

                  {/* Items Table Rows */}
                  <View style={{ borderWidth: 1, borderTopWidth: 0, borderColor: '#ebdcd0' }}>
                    {newInvoice?.items?.map((item, idx) => (
                      <View key={idx} style={{ flexDirection: 'row', paddingVertical: 10, paddingHorizontal: 8, borderBottomWidth: idx === newInvoice.items.length - 1 ? 0 : 1, borderColor: '#ebdcd0', alignItems: 'center' }}>
                        <Text style={{ flex: 0.6, fontSize: 12, color: '#1e293b', textAlign: 'center' }}>{idx + 1}</Text>
                        <View style={{ flex: 3 }}>
                          <Text style={{ fontSize: 13, fontWeight: 'bold', color: '#0f172a' }}>{item.name}</Text>
                          {item.brand || item.description ? (
                            <Text style={{ fontSize: 11, color: '#64748b', fontStyle: 'italic', marginTop: 2 }}>
                              {item.brand ? item.brand : ''}{item.brand && item.description ? ' - ' : ''}{item.description ? item.description : ''}
                            </Text>
                          ) : null}
                        </View>
                        <Text style={{ flex: 1, fontSize: 12, color: '#1e293b', textAlign: 'center' }}>{item.quantity}</Text>
                        <Text style={{ flex: 1.8, fontSize: 12, color: '#1e293b', textAlign: 'right' }}>₹{Number(item.price || 0).toFixed(2)}</Text>
                        <Text style={{ flex: 2, fontSize: 13, fontWeight: 'bold', color: '#0f172a', textAlign: 'right' }}>₹{Number(item.total || 0).toFixed(2)}</Text>
                      </View>
                    ))}
                  </View>

                  <View style={{ borderStyle: 'dashed', borderTopWidth: 1.5, borderColor: '#7a431d', marginVertical: 20 }} />

                  {/* Footer / Summary Section */}
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                    <View style={{ flex: 0.9, minWidth: 0, paddingRight: 10 }}>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 10 }}>
                        {printLayout.contactNumber || user?.phone ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 15, marginBottom: 5 }}>
                            <Text style={{ fontSize: 11, color: '#475569', fontWeight: '600' }}>📞 {printLayout.contactNumber || user?.phone}</Text>
                          </View>
                        ) : null}
                        {printLayout.instagram ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 15, marginBottom: 5 }}>
                            <Text style={{ fontSize: 11, color: '#475569', fontWeight: '600' }}>📷 {printLayout.instagram}</Text>
                          </View>
                        ) : null}
                        {printLayout.gmail || user?.email ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', marginRight: 15, marginBottom: 5 }}>
                            <Text style={{ fontSize: 11, color: '#475569', fontWeight: '600' }}>✉️ {printLayout.gmail || user?.email}</Text>
                          </View>
                        ) : null}
                      </View>
                      {printLayout.gstin ? (
                        <Text style={{ fontSize: 11, color: '#64748b', fontWeight: 'bold', letterSpacing: 0.5, marginBottom: 15 }}>GSTIN: {printLayout.gstin}</Text>
                      ) : null}
                      {printLayout.footerMsg ? (
                        <Text style={{ fontSize: 11, color: '#64748b', fontStyle: 'italic', lineHeight: 14, textAlign: 'left' }}>
                          {printLayout.footerMsg}
                        </Text>
                      ) : null}
                    </View>

                    <View style={{ flex: 1.1, minWidth: 0, paddingLeft: 8, alignItems: 'flex-end' }}>
                      <View style={{ width: '100%', maxWidth: 220, alignSelf: 'flex-end' }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
                          <Text numberOfLines={1} style={{ flex: 1, minWidth: 0, marginRight: 8, fontSize: 13, color: '#475569' }}>Subtotal</Text>
                          <Text numberOfLines={1} style={{ width: 90, flexShrink: 0, textAlign: 'right', fontSize: 13, color: '#0f172a', fontWeight: '500' }}>₹{Number(newInvoice?.subtotal || 0).toFixed(2)}</Text>
                        </View>
                        {newInvoice?.discount !== undefined ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 4 }}>
                            <Text numberOfLines={1} style={{ flex: 1, minWidth: 0, marginRight: 8, fontSize: 13, color: '#475569' }}>Discount</Text>
                            <Text numberOfLines={1} style={{ width: 90, flexShrink: 0, textAlign: 'right', fontSize: 13, color: '#dc2626', fontWeight: '500' }}>-₹{Number(newInvoice?.discount || 0).toFixed(2)}</Text>
                          </View>
                        ) : null}
                        {newInvoice?.tax > 0 ? (
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
                            <Text numberOfLines={1} style={{ flex: 1, minWidth: 0, marginRight: 8, fontSize: 13, color: '#475569' }}>Tax ({newInvoice?.tax_type})</Text>
                            <Text numberOfLines={1} style={{ width: 90, flexShrink: 0, textAlign: 'right', fontSize: 13, color: '#0f172a', fontWeight: '500' }}>+₹{Number(newInvoice?.tax || 0).toFixed(2)}</Text>
                          </View>
                        ) : null}

                        <View style={{ borderTopWidth: 1.5, borderBottomWidth: 1.5, borderColor: '#7a431d', paddingVertical: 6, marginVertical: 6, flexDirection: 'row', alignItems: 'center' }}>
                          <Text style={{ flex: 1, minWidth: 0, marginRight: 8, fontSize: 15, fontWeight: 'bold', color: '#7a431d' }}>TOTAL</Text>
                          <Text numberOfLines={1} style={{ width: 90, flexShrink: 0, textAlign: 'right', fontSize: 15, fontWeight: 'bold', color: '#7a431d' }}>₹{Number(newInvoice?.total || 0).toFixed(2)}</Text>
                        </View>
                      </View>

                      {printLayout.showSign ? (
                        <View style={{ marginTop: 25, alignItems: 'center', width: 140 }}>
                          <View style={{ width: '100%', borderTopWidth: 1, borderColor: '#7a431d', marginBottom: 4 }} />
                          <Text style={{ fontSize: 10, fontWeight: 'bold', color: '#7a431d', letterSpacing: 1 }}>SIGN</Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </View>
              </ScrollView>

              <View style={[styles.previewFooter, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
                <View style={styles.footerActionRow}>
                  <Button
                    mode="contained"
                    buttonColor="#25d366"
                    onPress={handleSendBillPress}
                    style={[styles.footerActionBtn, { flex: 1, marginRight: 8 }]}
                    icon="whatsapp"
                    textColor="#fff"
                  >
                    Send PDF
                  </Button>
                  <Button
                    mode="contained"
                    buttonColor={colors.primary}
                    textColor={colors.onPrimary}
                    onPress={handleSystemPrint}
                    style={[styles.footerActionBtn, { flex: 1 }]}
                    icon="printer"
                  >
                    Print Bill
                  </Button>
                </View>

                <Button
                  mode="outlined"
                  onPress={handleThermalPrint}
                  style={{ borderColor: colors.primary, marginTop: 10 }}
                  textColor={colors.primary}
                  icon="receipt"
                >
                  Print Thermal Receipt
                </Button>

                <Button
                  mode="text"
                  onPress={() => setSuccessDialogVisible(false)}
                  style={{ marginTop: 6 }}
                  textColor={colors.primary}
                >
                  Done & Close
                </Button>
              </View>
            </View>
          </Modal>
        </Portal>
      </View>
    </Portal.Host>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 38,
    paddingBottom: 8,
  },
  billingLayout: {
    flex: 1,
    minHeight: 0,
  },
  billingLayoutWide: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 16,
  },
  cartSection: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
    overflow: 'hidden',
    marginBottom: 8,
  },
  wideLeftColumn: {
    flex: 1.25,
    marginBottom: 0,
  },
  wideRightColumn: {
    flex: 0.95,
    minWidth: 300,
    maxWidth: 460,
    alignSelf: 'flex-start',
  },
  customerCard: {
    elevation: 2,
    borderRadius: 12,
    marginBottom: 8,
  },
  customerContent: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  customerHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  selectedCustomerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
  },
  selectedCustomerDetails: {
    flex: 1,
    marginLeft: 12,
  },
  selectedCustName: {
    fontSize: 15,
    fontWeight: 'bold',
  },
  selectedCustPhone: {
    fontSize: 12,
    marginTop: 1,
  },
  customCustomerForm: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  customCustomerInput: {
    flex: 1,
    height: 42,
    fontSize: 13,
  },
  custLabel: {
    fontSize: 12,
  },
  cartHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  cartTitle: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  emptyCartContainer: {
    flex: 1,
    minHeight: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyCartText: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 30,
  },
  cartListWrapper: {
    flex: 1,
    minHeight: 0,
    borderRadius: 12,
    elevation: 1,
    overflow: 'hidden',
  },
  cartListScroll: {
    flex: 1,
  },
  cartListContent: {
    padding: 8,
  },
  cartItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  cartItemInfo: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  itemName: {
    fontSize: 15,
    fontWeight: '600',
  },
  itemSub: {
    fontSize: 12,
    marginTop: 2,
  },
  qtyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    marginHorizontal: 4,
    flexShrink: 0,
  },
  qtyBtn: {
    margin: 0,
    width: 28,
    height: 28,
  },
  qtyText: {
    fontSize: 14,
    fontWeight: 'bold',
    paddingHorizontal: 6,
    minWidth: 22,
    textAlign: 'center',
  },
  cartItemRight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginLeft: 6,
    flexShrink: 0,
  },
  itemTotal: {
    fontSize: 14,
    fontWeight: 'bold',
    minWidth: 56,
    maxWidth: 82,
    textAlign: 'right',
  },
  deleteItemBtn: {
    margin: 0,
    marginLeft: 2,
    width: 28,
    height: 28,
  },
  footerCard: {
    elevation: 4,
    borderRadius: 16,
    flexShrink: 0,
    zIndex: 2,
  },
  footerContent: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  inputRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  calcInput: {
    marginHorizontal: 2,
    height: 40,
  },
  taxSelectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 3,
  },
  taxLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    width: 60,
  },
  taxOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    flex: 1,
  },
  taxChip: {
    marginHorizontal: 2,
    height: 30,
  },
  paymentContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 3,
  },
  payLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    width: 60,
  },
  payOptionRow: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  payChip: {
    marginHorizontal: 2,
    marginVertical: 1,
    height: 30,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 1.5,
  },
  summaryLabel: {
    fontSize: 13,
  },
  summaryVal: {
    fontSize: 13,
    fontWeight: '500',
  },
  taxBreakoutLabel: {
    fontSize: 12,
  },
  taxBreakoutVal: {
    fontSize: 12,
  },
  grandLabel: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  grandVal: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  checkoutBtn: {
    marginTop: 8,
    borderRadius: 8,
  },
  modalContainer: {
    flex: 1,
    padding: 16,
    paddingTop: 40,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingBottom: 8,
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  modalActionRow: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  searchBar: {
    marginBottom: 16,
  },
  cameraContainer: {
    flex: 1,
    paddingTop: 40,
  },
  cameraView: {
    flex: 1,
    marginVertical: 20,
  },
  cameraTip: {
    textAlign: 'center',
    fontSize: 14,
    marginBottom: 30,
    paddingHorizontal: 20,
  },
  listProductImage: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignSelf: 'center',
    marginLeft: 8,
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
    alignSelf: 'center',
  },
  avatarText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 13,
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
  previewModalContainer: {
    flex: 1,
    paddingTop: 10,
  },
  receiptScrollContent: {
    padding: 16,
  },
  previewFooter: {
    padding: 16,
    borderTopWidth: 1,
    elevation: 8,
  },
  footerActionRow: {
    flexDirection: 'row',
  },
  footerActionBtn: {
    borderRadius: 10,
    paddingVertical: 4,
  },
});
