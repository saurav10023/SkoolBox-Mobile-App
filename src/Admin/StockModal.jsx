// src/admin/StockModal.jsx
import React, { useEffect, useRef, useState } from 'react';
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
import { AlertCircle, Check, X } from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';

export default function StockModal({ product, onClose, showToast, onSave }) {
  const insets = useSafeAreaInsets();
  const [stocks, setStocks] = useState(
    (product.sizes || []).map(s => ({ size: s.size, stock: String(s.stock ?? 0) })),
  );
  const [loadingSize, setLoadingSize] = useState(null);
  const [savedSize, setSavedSize] = useState(null);
  const [error, setError] = useState('');
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const handleUpdate = async (size, stock) => {
    setLoadingSize(size);
    setError('');
    try {
      await API.patch(`/api/v1/products/${product._id}/stock`, {
        size,
        stock: Number(stock),
      });
      showToast(`Stock updated for size ${size}`, 'success');
      setSavedSize(size);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setSavedSize(null), 1500);
      onSave();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update stock'));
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
            <View style={styles.flex1}>
              <Text style={styles.title}>Update stock</Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {product.name}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={4} accessibilityLabel="Close">
              <X size={18} color="#4B5563" />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {!!error && (
              <View style={styles.formError} accessibilityRole="alert">
                <AlertCircle size={16} color="#DC2626" />
                <Text style={styles.formErrorText}>{error}</Text>
              </View>
            )}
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
                    disabled={loadingSize !== null || s.stock === ''}
                    style={[styles.saveBtn, s.stock === '' && styles.disabled]}
                    accessibilityLabel={`Save stock for size ${s.size}`}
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
  subtitle: { fontSize: 12, color: '#6B7280' },
  formError: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, backgroundColor: '#FEF2F2' },
  formErrorText: { flex: 1, fontSize: 13, fontWeight: '600', color: '#DC2626' },
  flex1: { flex: 1 },
  disabled: { opacity: 0.6 },
  backdrop: { flex: 1, backgroundColor: 'rgba(17,24,39,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '80%' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F7',
  },
  title: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3, color: '#111827' },
  closeBtn: { width: 40, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },

  body: { padding: 18, gap: 10 },
  colsHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  colText: { fontSize: 12, fontWeight: '600', color: '#6B7280' },
  listGap: { gap: 10 },
  stockRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 16, backgroundColor: '#F8FAFC' },
  sizeLabel: { width: 54, fontSize: 14, fontWeight: '700', color: '#111827' },
  stockInput: { flex: 1, height: 44, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 12, fontSize: 14, color: '#1F2937' },
  saveBtn: { width: 76, height: 44, borderRadius: 999, backgroundColor: '#2563EB', alignItems: 'center', justifyContent: 'center' },
  saveText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },

  footer: { padding: 16, borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  closeFooterBtn: { minHeight: 48, borderRadius: 999, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  closeFooterText: { fontSize: 14, fontWeight: '700', color: '#374151' },
});