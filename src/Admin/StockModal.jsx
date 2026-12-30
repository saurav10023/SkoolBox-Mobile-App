// src/admin/StockModal.jsx
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { AlertCircle, Minus, Plus } from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import AdminSheet, { sheetStyles } from './AdminSheet';
import { COLORS, getSizeColor } from './productUtils';

export default function StockModal({ product, onClose, showToast, onSave }) {
  const [rows, setRows] = useState(() =>
    (product.sizes || []).map(s => {
      const value = String(s.stock ?? 0);
      return { size: s.size, saved: value, stock: value };
    }),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const changed = rows.filter(r => r.stock !== '' && Number(r.stock) !== Number(r.saved));

  const setStock = (index, value) =>
    setRows(prev => prev.map((r, i) => (i === index ? { ...r, stock: value } : r)));
  const step = (index, delta) =>
    setStock(index, String(Math.max(0, (Number(rows[index].stock) || 0) + delta)));

  const requestClose = () => {
    if (saving) return;
    if (changed.length === 0) {
      onClose();
      return;
    }
    Alert.alert('Discard changes?', 'Your stock changes are not saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: onClose },
    ]);
  };

  // Saves only the edited sizes, one request at a time. Failed ones stay marked for retry.
  const handleSave = async () => {
    setSaving(true);
    setError('');
    const done = [];
    const failed = [];
    let reason = '';
    for (const row of changed) {
      try {
        await API.patch(`/api/v1/products/${product._id}/stock`, {
          size: row.size,
          stock: Number(row.stock),
        });
        done.push(row.size);
      } catch (err) {
        failed.push(row.size);
        reason = getErrorMessage(err, 'Failed to update stock');
      }
    }
    setRows(prev => prev.map(r => (done.includes(r.size) ? { ...r, saved: r.stock } : r)));
    setSaving(false);
    if (done.length) onSave();
    if (failed.length) {
      setError(`Not saved: ${failed.join(', ')}. ${reason}`);
    } else {
      showToast('Stock updated', 'success');
      onClose();
    }
  };

  const disabled = saving || changed.length === 0;

  return (
    <AdminSheet
      title="Update stock"
      subtitle={product.name}
      onClose={requestClose}
      footer={
        <>
          <Pressable onPress={requestClose} style={sheetStyles.secondaryBtn} accessibilityRole="button">
            <Text style={sheetStyles.secondaryText}>Cancel</Text>
          </Pressable>
          <Pressable
            onPress={handleSave}
            disabled={disabled}
            style={[sheetStyles.primaryBtn, disabled && sheetStyles.disabled]}
            accessibilityRole="button"
          >
            {saving && <ActivityIndicator size="small" color="#FFFFFF" />}
            <Text style={sheetStyles.primaryText}>
              {saving ? 'Saving...' : changed.length ? `Save ${changed.length} change${changed.length > 1 ? 's' : ''}` : 'No changes'}
            </Text>
          </Pressable>
        </>
      }
    >
      {!!error && (
        <View style={styles.error} accessibilityRole="alert">
          <AlertCircle size={16} color={COLORS.danger} />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
      {rows.length === 0 && <Text style={styles.was}>This product has no sizes. Add one from Edit.</Text>}
      {rows.map((row, i) => {
        const isChanged = row.stock !== '' && Number(row.stock) !== Number(row.saved);
        return (
          <View key={`${row.size}-${i}`} style={[styles.row, isChanged && styles.rowChanged]}>
            <View style={styles.label}>
              <Text style={styles.size} numberOfLines={1}>{row.size}</Text>
              <Text style={[styles.was, !isChanged && { color: getSizeColor(Number(row.saved)) }]}>
                {isChanged ? `was ${row.saved}` : Number(row.saved) === 0 ? 'Out of stock' : 'Current'}
              </Text>
            </View>
            <Pressable onPress={() => step(i, -1)} disabled={saving} style={styles.stepBtn} accessibilityLabel={`Decrease size ${row.size}`}>
              <Minus size={16} color={COLORS.body} />
            </Pressable>
            <TextInput
              value={row.stock}
              onChangeText={value => setStock(i, value.replace(/\D/g, ''))}
              editable={!saving}
              keyboardType="number-pad"
              selectTextOnFocus
              style={styles.input}
              accessibilityLabel={`Stock for size ${row.size}`}
            />
            <Pressable onPress={() => step(i, 1)} disabled={saving} style={styles.stepBtn} accessibilityLabel={`Increase size ${row.size}`}>
              <Plus size={16} color={COLORS.body} />
            </Pressable>
          </View>
        );
      })}
    </AdminSheet>
  );
}

const styles = StyleSheet.create({
  error: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, backgroundColor: COLORS.dangerSoft },
  errorText: { flex: 1, fontSize: 13, fontWeight: '600', color: COLORS.danger },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 16, borderWidth: 1.5, borderColor: 'transparent', backgroundColor: COLORS.subtle },
  rowChanged: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  label: { flex: 1 },
  size: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  was: { fontSize: 11, fontWeight: '600', color: COLORS.muted },
  stepBtn: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.chip },
  input: { width: 72, height: 42, textAlign: 'center', paddingVertical: 0, fontSize: 16, fontWeight: '700', color: COLORS.text, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, backgroundColor: COLORS.surface },
});