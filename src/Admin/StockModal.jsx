// src/admin/StockModal.jsx
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, PackageSearch, X } from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';

export default function StockModal({ product, onClose, showToast, onSave }) {
  const insets = useSafeAreaInsets();
  const [stocks, setStocks] = useState(
    (product.sizes || []).map(s => ({ size: s.size, stock: String(s.stock ?? 0) })),
  );
  const [loadingSize, setLoadingSize] = useState(null);
  const [savedSize, setSavedSize] = useState(null);

  const handleUpdate = async (size, stock) => {
    setLoadingSize(size);
    try {
      await API.patch(`/api/v1/products/${product._id}/stock`, {
        size,
        stock: Number(stock),
      });
      showToast(`Stock updated for size ${size}`, 'success');
      setSavedSize(size);
      setTimeout(() => setSavedSize(null), 1500);
      onSave();
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to update stock'), 'error');
    } finally {
      setLoadingSize(null);
    }
  };

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.backdrop}>
        <View style={[styles.sheet, { marginTop: insets.top + 16 }]}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconChip}>
                <PackageSearch size={16} color="#1D4ED8" />
              </View>
              <View style={styles.flex1}>
                <View style={styles.pill}>
                  <View style={styles.dot} />
                  <Text style={styles.pillText}>Stock</Text>
                </View>
                <Text style={styles.title} numberOfLines={1}>
                  {product.name}
                </Text>
              </View>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <X size={18} color="#4B5563" />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <View style={styles.colsHeader}>
              <Text style={[styles.colText, { width: 54 }]}>Size</Text>
              <Text style={[styles.colText, { flex: 1 }]}>Stock</Text>
              <Text style={[styles.colText, { width: 72, textAlign: 'center' }]}>Action</Text>
            </View>

            <View style={styles.listGap}>
              {stocks.map((s, i) => (
                <View key={s.size} style={styles.stockRow}>
                  <Text style={styles.sizeLabel} numberOfLines={1}>
                    {s.size}
                  </Text>
                  <TextInput
                    keyboardType="number-pad"
                    value={s.stock}
                    onChangeText={val => {
                      const clean = val.replace(/\D/g, '');
                      setStocks(prev =>
                        prev.map((item, idx) => (idx === i ? { ...item, stock: clean } : item)),
                      );
                    }}
                    style={styles.stockInput}
                  />
                  <Pressable
                    onPress={() => handleUpdate(s.size, s.stock)}
                    disabled={loadingSize === s.size}
                    style={[styles.saveBtn, loadingSize === s.size && styles.disabled]}
                  >
                    {loadingSize === s.size ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : savedSize === s.size ? (
                      <Check size={14} color="#fff" />
                    ) : (
                      <Text style={styles.saveText}>Save</Text>
                    )}
                  </Pressable>
                </View>
              ))}
            </View>
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
            <Pressable onPress={onClose} style={styles.closeFooterBtn}>
              <Text style={styles.closeFooterText}>Close</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  disabled: { opacity: 0.6 },
  backdrop: { flex: 1, backgroundColor: 'rgba(17,24,39,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '80%' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F8',
  },
  headerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconChip: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(37,99,235,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    marginBottom: 4,
  },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#2563EB' },
  pillText: { fontSize: 10, fontWeight: '700', color: '#1D4ED8', textTransform: 'uppercase' },
  title: { fontSize: 15, fontWeight: '900', color: '#111827' },
  closeBtn: { padding: 6, borderRadius: 8, backgroundColor: '#F3F4F6' },

  body: { padding: 18, gap: 10 },
  colsHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  colText: { fontSize: 10, fontWeight: '700', color: '#9CA3AF', textTransform: 'uppercase' },
  listGap: { gap: 10 },
  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  sizeLabel: { width: 54, fontSize: 12, fontWeight: '700', color: '#374151', textTransform: 'uppercase' },
  stockInput: {
    flex: 1,
    height: 38,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 8,
    paddingHorizontal: 10,
    fontSize: 14,
    color: '#1F2937',
  },
  saveBtn: {
    width: 72,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },

  footer: { padding: 16, borderTopWidth: 1, borderTopColor: '#EEF2F8' },
  closeFooterBtn: { paddingVertical: 12, borderRadius: 12, backgroundColor: '#F3F4F6', alignItems: 'center' },
  closeFooterText: { fontSize: 14, fontWeight: '700', color: '#4B5563' },
});
