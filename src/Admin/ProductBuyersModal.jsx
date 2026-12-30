// src/admin/ProductBuyersModal.jsx
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AlertCircle, Mail, Phone, RefreshCw, Search, ShoppingBag } from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import Pulse from '@/components/Pulse';
import AdminSheet from './AdminSheet';
import { COLORS, formatAmount, isSale } from './productUtils';

const ORDER_COLORS = { placed: COLORS.primary, processing: COLORS.warn, shipped: '#7E22CE', delivered: COLORS.ok, cancelled: COLORS.danger };
const PAYMENT_COLORS = { pending: COLORS.warn, paid: COLORS.ok, failed: COLORS.danger, refund_initiated: '#0369A1', refund_completed: COLORS.muted };

const formatDate = value => {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

const formatStatus = value =>
  value ? String(value).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : 'Unknown';

const openLink = url => Linking.openURL(url).catch(() => {});

function BuyerRow({ item }) {
  const qty = Number(item.quantity) || 0;
  const price = Number(item.price) || 0;
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={styles.flex1}>
          <Text style={styles.name} numberOfLines={1}>
            {item.customerName || 'Customer'}
            {item.createdByAdmin ? <Text style={styles.meta}>  · Added by admin</Text> : null}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {item.orderNumber ? `#${item.orderNumber} · ` : ''}{formatDate(item.purchasedAt)}
          </Text>
        </View>
        {!!item.phoneNumber && (
          <Pressable onPress={() => openLink(`tel:${item.phoneNumber}`)} style={styles.contact} hitSlop={4} accessibilityLabel={`Call ${item.phoneNumber}`}>
            <Phone size={15} color={COLORS.primary} />
          </Pressable>
        )}
        {!!item.email && (
          <Pressable onPress={() => openLink(`mailto:${item.email}`)} style={styles.contact} hitSlop={4} accessibilityLabel={`Email ${item.email}`}>
            <Mail size={15} color={COLORS.primary} />
          </Pressable>
        )}
      </View>
      <View style={styles.bottom}>
        <Text style={styles.spec}>
          {item.size ? `Size ${item.size} · ` : ''}{qty} × {formatAmount(price)}
        </Text>
        <Text style={[styles.amount, !isSale(item) && styles.struck]}>{formatAmount(qty * price)}</Text>
      </View>
      <View style={styles.statuses}>
        <Text style={[styles.status, { color: ORDER_COLORS[item.orderStatus] || COLORS.muted }]}>
          Order: {formatStatus(item.orderStatus)}
        </Text>
        <Text style={[styles.status, { color: PAYMENT_COLORS[item.paymentStatus] || COLORS.muted }]}>
          Payment: {formatStatus(item.paymentStatus)}
        </Text>
      </View>
    </View>
  );
}

export default function ProductBuyersModal({ product, onClose }) {
  const [buyers, setBuyers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [size, setSize] = useState('All');
  const [query, setQuery] = useState('');
  const productId = product._id;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await API.get(`/api/v1/admin/products/${productId}/sellout-track`);
      setBuyers(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load buyers history'));
    } finally {
      setLoading(false);
    }
  }, [productId]);

  useEffect(() => {
    load();
  }, [load]);

  const sizes = useMemo(
    () => ['All', ...new Set(buyers.filter(b => b.size).map(b => String(b.size)))],
    [buyers],
  );
  const bySize = useMemo(
    () => (size === 'All' ? buyers : buyers.filter(b => String(b.size) === size)),
    [buyers, size],
  );
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return bySize;
    return bySize.filter(b =>
      [b.customerName, b.phoneNumber, b.email, b.orderNumber].join(' ').toLowerCase().includes(q),
    );
  }, [bySize, query]);

  // Totals follow the size filter (not the search) and count real sales only.
  const sales = bySize.filter(isSale);
  const units = sales.reduce((sum, b) => sum + (Number(b.quantity) || 0), 0);
  const revenue = sales.reduce((sum, b) => sum + (Number(b.quantity) || 0) * (Number(b.price) || 0), 0);
  const excluded = bySize.length - sales.length;

  const header = (
    <View style={styles.header}>
      <View style={styles.stats}>
        {[['Units sold', units], ['Revenue', formatAmount(revenue)], ['Purchases', sales.length]].map(([label, value]) => (
          <View key={label} style={styles.stat}>
            <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
            <Text style={styles.meta}>{label}</Text>
          </View>
        ))}
      </View>
      {excluded > 0 && (
        <Text style={styles.meta}>Totals leave out {excluded} cancelled, failed or refunded.</Text>
      )}
      <View style={styles.search}>
        <Search size={16} color={COLORS.faint} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Name, phone, email or order no."
          placeholderTextColor={COLORS.faint}
          autoCorrect={false}
          autoCapitalize="none"
          style={styles.searchInput}
        />
      </View>
      {sizes.length > 2 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} keyboardShouldPersistTaps="handled">
          {sizes.map(value => (
            <Pressable key={value} onPress={() => setSize(value)} style={[styles.chip, size === value && styles.chipActive]} accessibilityRole="button" accessibilityState={{ selected: size === value }}>
              <Text style={[styles.chipText, size === value && styles.chipTextActive]}>
                {value === 'All' ? 'All sizes' : value}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );

  let empty;
  if (loading) {
    empty = [1, 2, 3].map(i => <Pulse key={i} style={styles.skeleton} />);
  } else if (error) {
    empty = (
      <View style={styles.center}>
        <AlertCircle size={28} color={COLORS.danger} />
        <Text style={styles.name}>{error}</Text>
        <Pressable onPress={load} style={styles.chip} accessibilityRole="button">
          <Text style={styles.chipText}>Retry</Text>
        </Pressable>
      </View>
    );
  } else {
    empty = (
      <View style={styles.center}>
        <ShoppingBag size={28} color={COLORS.faint} />
        <Text style={styles.name}>{query ? 'No matching buyers' : 'No purchases recorded yet'}</Text>
      </View>
    );
  }

  return (
    <AdminSheet
      title={product.name || 'Product buyers'}
      subtitle="Buyers and sales history"
      onClose={onClose}
      scroll={false}
      headerRight={
        <Pressable onPress={load} disabled={loading} style={styles.contact} accessibilityRole="button" accessibilityLabel="Refresh buyers list">
          <RefreshCw size={17} color={COLORS.primary} />
        </Pressable>
      }
    >
      <FlatList
        style={styles.list}
        data={loading || error ? [] : shown}
        keyExtractor={(item, i) => `${item.orderId || 'order'}-${item.size || 'na'}-${i}`}
        renderItem={({ item }) => <BuyerRow item={item} />}
        ListHeaderComponent={header}
        ListEmptyComponent={<View style={styles.gap}>{empty}</View>}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      />
    </AdminSheet>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  gap: { gap: 10 },
  list: { flexGrow: 0 },
  content: { padding: 16, gap: 10 },
  header: { gap: 10 },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, alignItems: 'center', paddingVertical: 10, paddingHorizontal: 6, borderRadius: 16, backgroundColor: COLORS.primarySoft },
  statValue: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: 999, backgroundColor: COLORS.chip },
  searchInput: { flex: 1, paddingVertical: 8, fontSize: 14, color: COLORS.text },
  chips: { gap: 8 },
  chip: { justifyContent: 'center', minHeight: 36, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: COLORS.border },
  chipActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  chipText: { fontSize: 12, fontWeight: '700', color: COLORS.body },
  chipTextActive: { color: COLORS.primary },
  card: { gap: 6, padding: 12, borderRadius: 18, borderWidth: 1, borderColor: COLORS.border },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontSize: 14, fontWeight: '700', color: COLORS.text, textAlign: 'auto' },
  meta: { fontSize: 11, fontWeight: '500', color: COLORS.muted },
  contact: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.primarySoft },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  spec: { flex: 1, fontSize: 12, fontWeight: '600', color: COLORS.body },
  amount: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  struck: { textDecorationLine: 'line-through', color: COLORS.faint },
  statuses: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  status: { fontSize: 11, fontWeight: '700' },
  skeleton: { height: 92, borderRadius: 18 },
  center: { alignItems: 'center', paddingVertical: 28, gap: 8 },
});