// src/admin/ProductDetailSheet.jsx
import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Boxes, Eye, EyeOff, Pencil, Trash2, Users } from 'lucide-react-native';
import AdminSheet, { sheetStyles } from './AdminSheet';
import { COLORS, formatAmount, getCategory, getSizeColor, getStockStatus, titleCase } from './productUtils';

export default function ProductDetailSheet({ product, busy, onClose, onAction, onToggle }) {
  const status = getStockStatus(product);

  return (
    <AdminSheet
      title={product.name}
      subtitle={`${titleCase(getCategory(product))} · ${status.total} in stock · ${product.isAvailable ? 'Visible' : 'Hidden'}`}
      onClose={onClose}
      footer={
        <>
          <Pressable onPress={() => onAction('edit')} style={sheetStyles.secondaryBtn} accessibilityRole="button">
            <Pencil size={16} color={COLORS.body} />
            <Text style={sheetStyles.secondaryText}>Edit</Text>
          </Pressable>
          <Pressable onPress={() => onAction('stock')} style={sheetStyles.primaryBtn} accessibilityRole="button">
            <Boxes size={16} color="#FFFFFF" />
            <Text style={sheetStyles.primaryText}>Update stock</Text>
          </Pressable>
        </>
      }
    >
      {!!product.images?.length && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.images}>
          {product.images.map((uri, i) => (
            <Image key={`${uri}-${i}`} source={{ uri }} style={styles.image} resizeMode="cover" />
          ))}
        </ScrollView>
      )}

      {!!product.description && <Text style={styles.description}>{product.description}</Text>}

      {status.sizes.length > 0 && (
        <View style={styles.table}>
          <View style={[styles.tableRow, styles.tableHead]}>
            <Text style={[styles.cell, styles.headText]}>Size</Text>
            <Text style={[styles.cell, styles.headText]}>Price</Text>
            <Text style={[styles.cell, styles.headText, styles.right]}>Stock</Text>
          </View>
          {status.sizes.map((s, i) => (
            <View key={`${s.size}-${i}`} style={styles.tableRow}>
              <Text style={[styles.cell, styles.bold]}>{s.size}</Text>
              <Text style={styles.cell}>{formatAmount(s.price)}</Text>
              <Text style={[styles.cell, styles.bold, styles.right, { color: getSizeColor(s.stockNum) }]}>
                {s.stockNum <= 0 ? 'Out' : s.stockNum}
              </Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.actions}>
        <Pressable onPress={() => onAction('buyers')} style={styles.action} accessibilityRole="button">
          <Users size={18} color={COLORS.body} />
          <Text style={styles.actionText}>Buyers</Text>
        </Pressable>
        <Pressable onPress={() => onToggle(product)} disabled={busy} style={[styles.action, busy && sheetStyles.disabled]} accessibilityRole="button">
          {product.isAvailable ? <EyeOff size={18} color={COLORS.body} /> : <Eye size={18} color={COLORS.body} />}
          <Text style={styles.actionText}>{product.isAvailable ? 'Hide' : 'Show'}</Text>
        </Pressable>
        <Pressable onPress={() => onAction('delete')} disabled={busy} style={[styles.action, styles.danger]} accessibilityRole="button">
          <Trash2 size={18} color={COLORS.danger} />
          <Text style={[styles.actionText, { color: COLORS.danger }]}>Delete</Text>
        </Pressable>
      </View>
    </AdminSheet>
  );
}

const styles = StyleSheet.create({
  images: { gap: 8 },
  image: { width: 120, height: 120, borderRadius: 16, backgroundColor: COLORS.chip },
  description: { fontSize: 13, lineHeight: 19, color: COLORS.muted },
  table: { borderRadius: 16, overflow: 'hidden', backgroundColor: COLORS.subtle },
  tableRow: { flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 9, borderTopWidth: 1, borderTopColor: COLORS.border },
  tableHead: { borderTopWidth: 0, backgroundColor: COLORS.primarySoft },
  cell: { flex: 1, fontSize: 13, color: COLORS.body },
  headText: { fontSize: 11, fontWeight: '700', color: COLORS.muted },
  bold: { fontWeight: '700' },
  right: { textAlign: 'right' },
  actions: { flexDirection: 'row', gap: 8 },
  action: { flex: 1, minHeight: 58, alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 16, backgroundColor: COLORS.chip },
  danger: { backgroundColor: COLORS.dangerSoft },
  actionText: { fontSize: 12, fontWeight: '700', color: COLORS.body },
});