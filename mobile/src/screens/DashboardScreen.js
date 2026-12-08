import React, { useState, useEffect, useContext, useCallback } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { Text, Card, List, Divider, Button } from 'react-native-paper';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { AuthContext } from '../context/AuthContext';
import { ThemeContext } from '../context/ThemeContext';
import { dbService } from '../services/dbService';
import { syncService } from '../services/syncService';

export default function DashboardScreen() {
  const { user } = useContext(AuthContext);
  const { colors, isDarkMode, fs } = useContext(ThemeContext);
  const navigation = useNavigation();
  const isFocused = useIsFocused();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [metrics, setMetrics] = useState({
    todaySales: 0,
    invoiceCount: 0,
    lowStockCount: 0,
    syncQueueCount: 0,
  });
  const [recentInvoices, setRecentInvoices] = useState([]);
  const [lowStockProducts, setLowStockProducts] = useState([]);

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    try {
      const products = await dbService.getProducts(user.id);
      const invoices = await dbService.getInvoices(user.id);
      const queue = await dbService.getSyncQueue();

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      let todaySales = 0;
      let todayInvoiceCount = 0;

      invoices.forEach((inv) => {
        const invDate = new Date(inv.created_at);
        if (invDate >= today) {
          todaySales += inv.total;
          todayInvoiceCount++;
        }
      });

      const lowStock = products.filter((p) => p.stock <= 5);

      setMetrics({
        todaySales,
        invoiceCount: invoices.length,
        lowStockCount: lowStock.length,
        syncQueueCount: queue.length,
      });

      setRecentInvoices(invoices.slice(0, 3));
      setLowStockProducts(lowStock.slice(0, 3));
    } catch (err) {
      console.error('Error loading dashboard metrics:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (isFocused && user) {
      loadData();
      syncService.syncIfEnabled(user.id)
        .then(() => loadData())
        .catch(err => console.log('Auto background sync failed:', err));
    }
  }, [isFocused, user, loadData]);

  useEffect(() => {
    if (!user?.id) return undefined;
    const unsubscribe = dbService.subscribe(() => {
      loadData();
    });
    return unsubscribe;
  }, [user?.id, loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const cardSurfaceStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: isDarkMode ? 1 : 0,
  };

  if (loading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.secondaryText, fontSize: fs(14) }}>Loading Dashboard...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContainer}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
            progressBackgroundColor={colors.surface}
          />
        }
      >
        <View style={styles.welcomeBanner}>
          <Text style={[styles.welcomeTitle, { color: colors.secondaryText, fontSize: fs(16) }]}>Welcome back,</Text>
          <Text style={[styles.shopName, { color: colors.primary, fontSize: fs(26) }]}>{user?.shopName || 'My Shop'}</Text>
          <Text style={[styles.ownerSub, { color: colors.placeholder, fontSize: fs(12) }]}>
            Category: {user?.shopCategory} | Owner: {user?.ownerName}
          </Text>
        </View>

        {metrics.syncQueueCount > 0 && (
          <Card
            style={[
              styles.syncAlertCard,
              {
                backgroundColor: colors.warningBackground,
                borderColor: colors.warningBorder,
              },
            ]}
          >
            <Card.Content style={styles.syncAlertContent}>
              <Text style={[styles.syncAlertText, { color: colors.warning, fontSize: fs(13) }]}>
                ⚠️ {metrics.syncQueueCount} billing operations pending database sync.
              </Text>
            </Card.Content>
          </Card>
        )}

        <View style={styles.grid}>
          <Card style={[styles.gridCard, cardSurfaceStyle]}>
            <Card.Content>
              <Text style={[styles.metricLabel, { color: colors.secondaryText, fontSize: fs(12) }]}>Today's Sales</Text>
              <Text style={[styles.metricValue, { color: colors.text, fontSize: fs(20) }]}>₹{metrics.todaySales.toFixed(2)}</Text>
            </Card.Content>
          </Card>
          <Card style={[styles.gridCard, cardSurfaceStyle]}>
            <Card.Content>
              <Text style={[styles.metricLabel, { color: colors.secondaryText, fontSize: fs(12) }]}>Total Bills</Text>
              <Text style={[styles.metricValue, { color: colors.text, fontSize: fs(20) }]}>{metrics.invoiceCount}</Text>
            </Card.Content>
          </Card>
        </View>

        <View style={styles.grid}>
          <Card style={[styles.gridCard, cardSurfaceStyle]}>
            <Card.Content>
              <Text style={[styles.metricLabel, { color: colors.secondaryText, fontSize: fs(12) }]}>Low Stock Items</Text>
              <Text
                style={[
                  styles.metricValue,
                  { color: metrics.lowStockCount > 0 ? colors.error : colors.text, fontSize: fs(20) },
                ]}
              >
                {metrics.lowStockCount}
              </Text>
            </Card.Content>
          </Card>
          <Card style={[styles.gridCard, cardSurfaceStyle]}>
            <Card.Content>
              <Text style={[styles.metricLabel, { color: colors.secondaryText, fontSize: fs(12) }]}>Offline Changes</Text>
              <Text style={[styles.metricValue, { color: colors.text, fontSize: fs(20) }]}>{metrics.syncQueueCount}</Text>
            </Card.Content>
          </Card>
        </View>

        <Card style={[styles.sectionCard, cardSurfaceStyle]}>
          <Card.Content>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: colors.text, fontSize: fs(16) }]}>Recent Invoices</Text>
              <Button
                mode="text"
                compact
                textColor={colors.primary}
                onPress={() => navigation.navigate('InvoiceHistory')}
              >
                View All
              </Button>
            </View>
            <Divider style={[styles.divider, { backgroundColor: colors.border }]} />
            {recentInvoices.length === 0 ? (
              <Text style={[styles.emptyText, { color: colors.placeholder, fontSize: fs(14) }]}>No invoices created yet.</Text>
            ) : (
              recentInvoices.map((inv) => (
                <View key={inv.id}>
                  <List.Item
                    title={`# ${inv.invoice_number}`}
                    titleStyle={{ color: colors.text, fontWeight: 'bold', fontSize: fs(15) }}
                    description={`Customer: ${inv.customer_name} | ${inv.payment_method}`}
                    descriptionStyle={{ color: colors.secondaryText, fontSize: fs(13) }}
                    right={() => (
                      <Text style={[styles.invoiceAmount, { color: colors.text, fontSize: fs(15) }]}>
                        ₹{Number(inv.total).toFixed(2)}
                      </Text>
                    )}
                    onPress={() => navigation.navigate('InvoiceDetails', { invoice: inv })}
                    style={styles.listItem}
                  />
                  <Divider style={{ backgroundColor: colors.border }} />
                </View>
              ))
            )}
          </Card.Content>
        </Card>

        <Card style={[styles.sectionCard, styles.bottomSpace, cardSurfaceStyle]}>
          <Card.Content>
            <Text style={[styles.sectionTitle, { color: colors.text, fontSize: fs(16) }]}>Low Stock Alerts</Text>
            <Divider style={[styles.divider, { backgroundColor: colors.border }]} />
            {lowStockProducts.length === 0 ? (
              <Text style={[styles.emptyText, { color: colors.placeholder, fontSize: fs(14) }]}>All products are well stocked.</Text>
            ) : (
              lowStockProducts.map((p) => (
                <View key={p.id}>
                  <List.Item
                    title={p.name}
                    titleStyle={{ color: colors.text, fontWeight: 'bold', fontSize: fs(15) }}
                    description={`SKU: ${p.sku || 'N/A'} | Price: ₹${p.price.toFixed(2)}`}
                    descriptionStyle={{ color: colors.secondaryText, fontSize: fs(13) }}
                    right={() => (
                      <Text style={[styles.stockCountAlert, { color: colors.error, fontSize: fs(13) }]}>
                        {p.stock} units left
                      </Text>
                    )}
                    style={styles.listItem}
                  />
                  <Divider style={{ backgroundColor: colors.border }} />
                </View>
              ))
            )}
          </Card.Content>
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContainer: {
    padding: 16,
    paddingTop: 50,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  welcomeBanner: {
    marginBottom: 20,
  },
  welcomeTitle: {
    fontSize: 16,
  },
  shopName: {
    fontSize: 26,
    fontWeight: 'bold',
    marginTop: 2,
  },
  ownerSub: {
    fontSize: 12,
    marginTop: 4,
  },
  syncAlertCard: {
    borderWidth: 1,
    marginBottom: 16,
    borderRadius: 8,
  },
  syncAlertContent: {
    paddingVertical: 10,
  },
  syncAlertText: {
    fontSize: 13,
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  gridCard: {
    flex: 1,
    marginHorizontal: 4,
    elevation: 2,
    borderRadius: 12,
  },
  metricLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  metricValue: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  sectionCard: {
    marginTop: 16,
    elevation: 2,
    borderRadius: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  divider: {
    marginVertical: 10,
  },
  emptyText: {
    textAlign: 'center',
    marginVertical: 10,
    fontSize: 14,
  },
  listItem: {
    paddingVertical: 4,
    paddingHorizontal: 0,
  },
  invoiceAmount: {
    fontSize: 15,
    fontWeight: 'bold',
    alignSelf: 'center',
  },
  stockCountAlert: {
    fontSize: 13,
    fontWeight: '600',
    alignSelf: 'center',
  },
  bottomSpace: {
    marginBottom: 40,
  },
});
