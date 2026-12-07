import React, { useCallback, useContext, useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, IconButton, Portal, SegmentedButtons, Text } from 'react-native-paper';
import { useIsFocused } from '@react-navigation/native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { AuthContext } from '../context/AuthContext';
import { ThemeContext } from '../context/ThemeContext';
import { dbService } from '../services/dbService';

const money = value => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const monthStart = date => new Date(date.getFullYear(), date.getMonth(), 1);

export default function AnalyticsScreen() {
  const { user } = useContext(AuthContext);
  const { colors, isDarkMode, fs } = useContext(ThemeContext);
  const isFocused = useIsFocused();
  const [period, setPeriod] = useState('month');
  const [invoices, setInvoices] = useState([]);
  const [products, setProducts] = useState([]);
  const [activeReport, setActiveReport] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      const [loadedInvoices, loadedProducts] = await Promise.all([
        dbService.getInvoices(user.id), dbService.getProducts(user.id),
      ]);
      setInvoices(loadedInvoices || []);
      setProducts(loadedProducts || []);
    } catch (error) {
      console.error('Unable to load analytics:', error);
      Alert.alert('Analytics unavailable', 'Could not load local invoice and product data.');
    }
  }, [user]);

  React.useEffect(() => { if (isFocused) loadData(); }, [isFocused, loadData]);

  const report = useMemo(() => {
    const now = new Date();
    let start = null;
    let end = null;
    if (period === 'month') { start = monthStart(now); end = new Date(now.getFullYear(), now.getMonth() + 1, 1); }
    if (period === 'previous') { start = new Date(now.getFullYear(), now.getMonth() - 1, 1); end = monthStart(now); }
    const selected = invoices.filter(invoice => {
      const date = new Date(invoice.created_at);
      return (!start || date >= start) && (!end || date < end);
    });
    const byId = Object.fromEntries(products.map(product => [product.id, product]));
    const totals = selected.reduce((data, invoice) => {
      data.sales += Number(invoice.total || 0);
      data.tax += Number(invoice.tax || 0);
      data.discount += Number(invoice.discount || 0);
      if (String(invoice.payment_method || '').toLowerCase() === 'credit') data.pending += Number(invoice.total || 0);
      data.payment[invoice.payment_method || 'Other'] = (data.payment[invoice.payment_method || 'Other'] || 0) + Number(invoice.total || 0);
      let items = [];
      try { items = JSON.parse(invoice.items_json || '[]'); } catch (error) { items = []; }
      items.forEach(item => {
        const quantity = Number(item.quantity || 0);
        const product = byId[item.productId] || {};
        data.cost += Number(product.purchase_price || 0) * quantity;
        const key = item.productId || item.name || 'Unknown product';
        if (!data.topProducts[key]) data.topProducts[key] = { name: item.name || product.name || 'Product', quantity: 0, sales: 0 };
        data.topProducts[key].quantity += quantity;
        data.topProducts[key].sales += Number(item.total ?? Number(item.price || 0) * quantity);
      });
      return data;
    }, { sales: 0, tax: 0, discount: 0, cost: 0, pending: 0, payment: {}, topProducts: {} });
    const trend = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
      const value = invoices.reduce((sum, invoice) => {
        const invoiceDate = new Date(invoice.created_at);
        return invoiceDate.getFullYear() === date.getFullYear() && invoiceDate.getMonth() === date.getMonth()
          ? sum + Number(invoice.total || 0) : sum;
      }, 0);
      return { label: date.toLocaleDateString(undefined, { month: 'short' }), value };
    });
    return {
      invoices: selected, sales: totals.sales, bills: selected.length, tax: totals.tax, pending: totals.pending,
      cost: totals.cost, profit: totals.sales - totals.cost, payment: totals.payment,
      topProducts: Object.values(totals.topProducts).sort((a, b) => b.quantity - a.quantity).slice(0, 5),
      trend, periodLabel: period === 'month' ? 'This Month' : period === 'previous' ? 'Last Month' : 'All Time',
    };
  }, [invoices, products, period]);

  const exportOrPrint = async (printOnly = false) => {
    const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font-family:Arial,sans-serif;padding:24px;color:#14213a}h1{color:#123}table{width:100%;border-collapse:collapse;margin:14px 0}td,th{padding:9px;border:1px solid #d5deeb;text-align:left}th{background:#eaf1ff}</style></head><body><h1>${user?.shopName || 'Business'} · Reports &amp; Analytics</h1><p>${report.periodLabel}</p><h2>Business overview</h2><p>Total sales: ${money(report.sales)} · Total bills: ${report.bills} · Tax collected: ${money(report.tax)} · Estimated net profit: ${money(report.profit)}</p><h2>Payment methods</h2><table><tr><th>Method</th><th>Sales</th></tr>${Object.entries(report.payment).map(([name, value]) => `<tr><td>${name}</td><td>${money(value)}</td></tr>`).join('')}</table><h2>Top selling products</h2><table><tr><th>Product</th><th>Units</th><th>Sales</th></tr>${report.topProducts.map(item => `<tr><td>${item.name}</td><td>${item.quantity}</td><td>${money(item.sales)}</td></tr>`).join('')}</table></body></html>`;
    setBusy(true);
    try {
      if (printOnly) await Print.printAsync({ html });
      else {
        const { uri } = await Print.printToFileAsync({ html });
        if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Reports and Analytics', UTI: '.pdf' });
        else Alert.alert('Export unavailable', 'File sharing is not available on this device.');
      }
    } catch (error) {
      console.error('Report export failed:', error);
      Alert.alert('Could not create report', 'Please try again.');
    } finally { setBusy(false); }
  };

  const metricCard = (label, value, detail, color, icon) => (
    <View key={label} style={[styles.metricCard, { backgroundColor: color }]}>
      <View style={styles.metricIcon}><Text style={{ fontSize: fs(21), color: '#fff' }}>{icon}</Text></View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.metricLabel, { fontSize: fs(11) }]}>{label}</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.metricValue, { fontSize: fs(20) }]}>{value}</Text>
        <Text style={[styles.metricDetail, { fontSize: fs(9) }]}>{detail}</Text>
      </View>
    </View>
  );

  const reports = {
    'Sales Report': report.invoices.map(item => `#${item.invoice_number} · ${item.customer_name} · ${money(item.total)}`),
    'Payment Report': Object.entries(report.payment).map(([method, total]) => `${method} · ${money(total)}`),
    'Product Report': report.topProducts.map(item => `${item.name} · ${item.quantity} units · ${money(item.sales)}`),
    'GST Report': [`Tax collected · ${money(report.tax)}`, `Discounts · ${money(report.invoices.reduce((sum, invoice) => sum + Number(invoice.discount || 0), 0))}`],
  };

  const panelStyle = [
    styles.panel,
    {
      backgroundColor: colors.surface,
      borderColor: colors.border,
    },
  ];

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={[styles.brandIcon, { backgroundColor: colors.primary }]}>
            <Text style={{ color: colors.onPrimary, fontSize: 25 }}>▥</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.title, { color: colors.text, fontSize: fs(21) }]}>Reports &amp; Analytics</Text>
            <Text style={[styles.subtitle, { color: colors.secondaryText, fontSize: fs(14) }]}>Business performance overview</Text>
          </View>
          <IconButton icon="refresh" iconColor={colors.text} onPress={loadData} accessibilityLabel="Refresh analytics" />
        </View>
        <View style={styles.toolbar}>
          <SegmentedButtons
            value={period}
            onValueChange={setPeriod}
            buttons={[
              { value: 'month', label: 'This Month' },
              { value: 'previous', label: 'Last Month' },
              { value: 'all', label: 'All Time' },
            ]}
            theme={{
              colors: {
                secondaryContainer: colors.selectedBackground,
                onSecondaryContainer: isDarkMode ? colors.primary : colors.primary,
                outline: colors.border,
                onSurface: colors.text,
              },
            }}
          />
          <View style={styles.actionRow}>
            <Button
              mode="outlined"
              icon="download"
              loading={busy}
              disabled={busy}
              textColor={colors.primary}
              style={{ borderColor: colors.border }}
              onPress={() => exportOrPrint(false)}
            >
              Export PDF
            </Button>
            <Button
              mode="outlined"
              icon="printer"
              disabled={busy}
              textColor={colors.primary}
              style={{ borderColor: colors.border }}
              onPress={() => exportOrPrint(true)}
            >
              Print
            </Button>
          </View>
        </View>

        <View style={styles.metricsGrid}>
          {metricCard('Total Sales', money(report.sales), `${report.bills} bills in ${report.periodLabel.toLowerCase()}`, '#0757b9', '₹')}
          {metricCard('Total Bills', String(report.bills), 'Invoices in selected period', '#5124a7', '▤')}
          {metricCard('Pending Amount', money(report.pending), 'Credit bills in this period', '#914b0b', '💳')}
          {metricCard('Net Profit', money(report.profit), 'Estimated from purchase prices', '#00765f', '↗')}
        </View>

        <View style={panelStyle}>
          <View style={styles.panelHeading}>
            <Text style={[styles.panelIcon, { color: colors.primary, fontSize: fs(20) }]}>▥</Text>
            <View>
              <Text style={[styles.panelTitle, { color: colors.text, fontSize: fs(15) }]}>Sales Overview</Text>
              <Text style={[styles.panelSub, { color: colors.secondaryText, fontSize: fs(11) }]}>Monthly sales trend · last 6 months</Text>
            </View>
          </View>
          <View style={[styles.chart, { borderColor: colors.border }]}>
            {report.trend.map(point => {
              const peak = Math.max(1, ...report.trend.map(item => item.value));
              return (
                <View key={point.label} style={styles.barColumn}>
                  <Text style={[styles.barValue, { color: colors.secondaryText, fontSize: fs(9) }]}>
                    {point.value ? money(point.value) : ''}
                  </Text>
                  <View
                    style={[
                      styles.bar,
                      {
                        height: Math.max(4, point.value / peak * 110),
                        backgroundColor: colors.primary,
                      },
                    ]}
                  />
                  <Text style={[styles.axisLabel, { color: colors.secondaryText, fontSize: fs(10) }]}>{point.label}</Text>
                </View>
              );
            })}
          </View>
        </View>

        <View style={panelStyle}>
          <View style={styles.panelHeading}>
            <Text style={[styles.panelIcon, { color: colors.primary, fontSize: fs(20) }]}>▰</Text>
            <View>
              <Text style={[styles.panelTitle, { color: colors.text, fontSize: fs(15) }]}>Payment Methods</Text>
              <Text style={[styles.panelSub, { color: colors.secondaryText, fontSize: fs(11) }]}>
                {report.bills} bills · {money(report.sales)} total
              </Text>
            </View>
          </View>
          {Object.entries(report.payment).length ? Object.entries(report.payment).sort((a, b) => b[1] - a[1]).map(([method, amount], index) => (
            <View key={method} style={[styles.paymentRow, { borderColor: colors.border }]}>
              <View style={[styles.dot, { backgroundColor: ['#12a8ff', '#12c98a', '#a342f5', '#ffb321'][index % 4] }]} />
              <Text style={[styles.paymentName, { color: colors.text, fontSize: fs(14) }]}>{method}</Text>
              <Text style={[styles.paymentAmount, { color: colors.text, fontSize: fs(14) }]}>{money(amount)}</Text>
              <Text style={[styles.paymentPercent, { color: colors.secondaryText, fontSize: fs(13) }]}>
                {report.sales ? `${Math.round(amount / report.sales * 100)}%` : '0%'}
              </Text>
            </View>
          )) : <Text style={[styles.empty, { color: colors.secondaryText, fontSize: fs(14) }]}>No payment data for this period.</Text>}
        </View>

        <View style={panelStyle}>
          <View style={styles.panelHeading}>
            <Text style={[styles.panelIcon, { color: colors.primary, fontSize: fs(20) }]}>⚡</Text>
            <Text style={[styles.panelTitle, { color: colors.text, fontSize: fs(15) }]}>Quick Reports</Text>
          </View>
          <View style={styles.quickGrid}>
            {[
              ['Sales Report', '▤', '#0d5cae'],
              ['Payment Report', '▰', '#077a60'],
              ['Product Report', '◆', '#5124a7'],
              ['GST Report', '▦', '#94520a'],
            ].map(([name, icon, color]) => (
              <Button
                key={name}
                mode="contained"
                icon={icon === '▤' ? 'file-chart-outline' : icon === '▰' ? 'credit-card-outline' : icon === '◆' ? 'package-variant-closed' : 'calculator-variant-outline'}
                compact
                textColor="#fff"
                style={[styles.quickButton, { backgroundColor: color }]}
                contentStyle={{ height: 64 }}
                labelStyle={{ fontSize: fs(11) }}
                onPress={() => setActiveReport(name)}
              >
                {name}
              </Button>
            ))}
          </View>
        </View>

        <View style={panelStyle}>
          <View style={styles.panelHeading}>
            <Text style={[styles.panelIcon, { color: colors.primary, fontSize: fs(20) }]}>🏆</Text>
            <Text style={[styles.panelTitle, { color: colors.text, fontSize: fs(15) }]}>Top Selling Products</Text>
          </View>
          {report.topProducts.length ? report.topProducts.map((item, index) => (
            <View key={`${item.name}-${index}`} style={[styles.productRow, { borderColor: colors.border }]}>
              <View style={[styles.rank, { backgroundColor: colors.selectedBackground }]}>
                <Text style={[styles.rankText, { color: colors.primary, fontSize: fs(13) }]}>{index + 1}</Text>
              </View>
              <Text numberOfLines={1} style={[styles.productName, { color: colors.text, fontSize: fs(14) }]}>{item.name}</Text>
              <Text style={[styles.productUnits, { color: colors.secondaryText, fontSize: fs(11) }]}>{item.quantity} sold</Text>
              <Text style={[styles.productSales, { color: colors.text, fontSize: fs(14) }]}>{money(item.sales)}</Text>
            </View>
          )) : <Text style={[styles.empty, { color: colors.secondaryText, fontSize: fs(14) }]}>No product sales for this period.</Text>}
        </View>
      </ScrollView>

      <Portal>
        <Dialog
          visible={!!activeReport}
          onDismiss={() => setActiveReport(null)}
          style={{ backgroundColor: colors.surface, maxHeight: '80%' }}
        >
          <Dialog.Title style={{ color: colors.text }}>{activeReport}</Dialog.Title>
          <Dialog.ScrollArea style={{ maxHeight: 440, borderColor: colors.border }}>
            <ScrollView>
              {(reports[activeReport] || []).length
                ? reports[activeReport].map((line, index) => (
                    <Text key={`${line}-${index}`} style={[styles.dialogRow, { color: colors.text, borderColor: colors.border, fontSize: fs(14) }]}>
                      {line}
                    </Text>
                  ))
                : <Text style={[styles.empty, { color: colors.secondaryText, fontSize: fs(14) }]}>No records for {report.periodLabel.toLowerCase()}.</Text>}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button textColor={colors.primary} onPress={() => setActiveReport(null)}>Close</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, paddingTop: 20, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  brandIcon: { width: 50, height: 50, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  title: { fontSize: 21, fontWeight: 'bold' },
  subtitle: { marginTop: 2 },
  toolbar: { marginBottom: 14 },
  actionRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 10 },
  metricsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 9, marginBottom: 14 },
  metricCard: { width: '48.5%', minHeight: 106, borderRadius: 13, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 9 },
  metricIcon: { width: 38, height: 38, borderRadius: 22, backgroundColor: '#ffffff22', alignItems: 'center', justifyContent: 'center' },
  metricLabel: { color: '#e3edff', fontSize: 11 },
  metricValue: { color: '#fff', fontSize: 20, fontWeight: 'bold', marginTop: 3 },
  metricDetail: { color: '#d6e4fa', fontSize: 9, marginTop: 4 },
  panel: { borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 13 },
  panelHeading: { flexDirection: 'row', alignItems: 'center', marginBottom: 13, gap: 10 },
  panelIcon: { fontSize: 20 },
  panelTitle: { fontWeight: 'bold', fontSize: 15 },
  panelSub: { fontSize: 11, marginTop: 2 },
  chart: { height: 168, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-around', borderBottomWidth: 1, paddingTop: 16 },
  barColumn: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: '55%', minWidth: 20, borderTopLeftRadius: 5, borderTopRightRadius: 5 },
  barValue: { fontSize: 9, marginBottom: 4 },
  axisLabel: { fontSize: 10, marginTop: 5 },
  paymentRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  dot: { width: 9, height: 9, borderRadius: 5, marginRight: 9 },
  paymentName: { flex: 1 },
  paymentAmount: { marginRight: 12 },
  paymentPercent: { width: 40, textAlign: 'right' },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickButton: { flexGrow: 1, flexBasis: '47%', borderRadius: 10 },
  productRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderTopWidth: StyleSheet.hairlineWidth, gap: 8 },
  rank: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rankText: { fontWeight: 'bold' },
  productName: { flex: 1 },
  productUnits: { fontSize: 11 },
  productSales: { fontWeight: '600', minWidth: 58, textAlign: 'right' },
  empty: { paddingVertical: 8 },
  dialogRow: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
});
