// src/admin/ProductModal.jsx
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { AlertCircle, ImagePlus, Plus, Trash2, X } from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import AdminSheet, { sheetStyles } from './AdminSheet';
import { COLORS, titleCase } from './productUtils';

const MAX_IMAGES = 5;
const SIZE_PRESETS = ['S', 'M', 'L', 'XL', 'XXL'];

const isBlankRow = s => !s.size.trim() && s.price === '' && s.stock === '';

export default function ProductModal({ product, categories = [], onClose, onSave, showToast }) {
  const isEdit = !!product;
  const nextKey = useRef(0);
  const newRow = (values = {}) => ({ key: nextKey.current++, size: '', price: '', stock: '', ...values });

  const [form, setForm] = useState(() => ({
    name: product?.name || '',
    description: product?.description || '',
    category: product?.category || '',
    sizes: product?.sizes?.length
      ? product.sizes.map(s =>
          newRow({ size: String(s.size ?? ''), price: String(s.price ?? ''), stock: String(s.stock ?? '') }),
        )
      : [newRow()],
  }));
  const [existingImages, setExistingImages] = useState(product?.images || []);
  const [newImages, setNewImages] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [dirty, setDirty] = useState(false);

  const totalImages = existingImages.length + newImages.length;

  const update = changes => {
    setDirty(true);
    setForm(prev => ({ ...prev, ...changes }));
  };
  const changeSize = (key, field, value) =>
    update({ sizes: form.sizes.map(s => (s.key === key ? { ...s, [field]: value } : s)) });
  const removeSize = key => update({ sizes: form.sizes.filter(s => s.key !== key) });
  const lastPrice = () => form.sizes[form.sizes.length - 1]?.price || '';
  const addSize = (size = '') => {
    // Fill the untouched first row before adding another.
    const rows = size ? form.sizes.filter(s => !isBlankRow(s)) : form.sizes;
    update({ sizes: [...rows, newRow({ size, price: lastPrice() })] });
  };

  const usedSizes = form.sizes.map(s => s.size.trim().toLowerCase());

  const sizeError = s => {
    const name = s.size.trim().toLowerCase();
    if (!name) return 'Enter a size name';
    if (usedSizes.filter(n => n === name).length > 1) return 'This size is listed twice';
    if (s.price === '' || !(Number(s.price) >= 0)) return 'Enter a valid price';
    if (s.stock !== '' && !/^\d+$/.test(s.stock)) return 'Stock must be a whole number';
    return '';
  };

  const requestClose = () => {
    if (saving) return;
    if (!dirty) {
      onClose();
      return;
    }
    Alert.alert('Discard changes?', 'This product has not been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: onClose },
    ]);
  };

  const pickImages = async () => {
    setError('');
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: MAX_IMAGES - totalImages,
        quality: 0.85,
      });
      if (result.didCancel) return;
      if (result.errorCode) {
        setError(result.errorMessage || 'Could not select images');
        return;
      }
      const picked = (result.assets || [])
        .filter(asset => !!asset.uri)
        .map((asset, i) => ({
          uri: asset.uri,
          type: asset.type || 'image/jpeg',
          name: asset.fileName || `product-${Date.now()}-${i}.jpg`,
        }));
      if (picked.length) {
        setDirty(true);
        setNewImages(prev => [...prev, ...picked].slice(0, MAX_IMAGES - existingImages.length));
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to open photo library'));
    }
  };

  const handleSubmit = async () => {
    setSubmitted(true);
    setError('');
    if (!form.name.trim() || !form.category.trim() || form.sizes.some(sizeError)) {
      setError('Please fix the highlighted fields');
      return;
    }

    const sizes = form.sizes.map(s => ({
      size: s.size.trim(),
      price: Number(s.price),
      stock: s.stock === '' ? 0 : Number(s.stock),
    }));

    setSaving(true);
    try {
      const data = new FormData();
      data.append('name', form.name.trim());
      data.append('description', form.description);
      data.append('category', form.category.toLowerCase().trim());
      data.append('sizes', JSON.stringify(sizes));
      if (isEdit) data.append('existingImages', JSON.stringify(existingImages));
      newImages.forEach(file => data.append('images', file));

      const config = { headers: { 'Content-Type': 'multipart/form-data' } };
      if (isEdit) {
        await API.patch(`/api/v1/products/${product._id}`, data, config);
      } else {
        await API.post('/api/v1/products', data, config);
      }
      showToast(isEdit ? 'Product updated' : 'Product created', 'success');
      onSave();
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save product'));
      setSaving(false);
    }
  };

  const images = [
    ...existingImages.map((uri, i) => ({
      uri,
      remove: () => setExistingImages(prev => prev.filter((_, j) => j !== i)),
    })),
    ...newImages.map((file, i) => ({
      uri: file.uri,
      remove: () => setNewImages(prev => prev.filter((_, j) => j !== i)),
    })),
  ];

  const field = (label, value, key, props = {}) => {
    const missing = submitted && props.required && !value.trim();
    const { required, ...inputProps } = props;
    return (
      <View>
        <Text style={styles.label}>{label}{required ? ' *' : ''}</Text>
        <TextInput
          value={value}
          onChangeText={text => update({ [key]: text })}
          placeholderTextColor={COLORS.faint}
          accessibilityLabel={label}
          {...inputProps}
          style={[styles.input, props.multiline && styles.textArea, missing && styles.invalid]}
        />
        {missing && <Text style={styles.fieldError}>{label} is required</Text>}
      </View>
    );
  };

  return (
    <AdminSheet
      title={isEdit ? 'Edit product' : 'Add product'}
      onClose={requestClose}
      footer={
        <View style={styles.footer}>
          {!!error && (
            <View style={styles.formError} accessibilityRole="alert">
              <AlertCircle size={16} color={COLORS.danger} />
              <Text style={styles.formErrorText}>{error}</Text>
            </View>
          )}
          <View style={styles.footerButtons}>
            <Pressable onPress={requestClose} disabled={saving} style={sheetStyles.secondaryBtn} accessibilityRole="button">
              <Text style={sheetStyles.secondaryText}>Cancel</Text>
            </Pressable>
            <Pressable onPress={handleSubmit} disabled={saving} style={[sheetStyles.primaryBtn, saving && sheetStyles.disabled]} accessibilityRole="button">
              {saving && <ActivityIndicator size="small" color="#FFFFFF" />}
              <Text style={sheetStyles.primaryText}>{saving ? 'Saving...' : isEdit ? 'Update' : 'Create'}</Text>
            </Pressable>
          </View>
        </View>
      }
    >
      <View>
        <Text style={styles.label}>Photos ({totalImages}/{MAX_IMAGES})</Text>
        <View style={styles.wrap}>
          {images.map((image, i) => (
            <View key={`${image.uri}-${i}`} style={styles.photo}>
              <Image source={{ uri: image.uri }} style={styles.photoImage} />
              {i === 0 && <Text style={styles.cover}>Cover</Text>}
              <Pressable
                onPress={() => {
                  setDirty(true);
                  image.remove();
                }}
                hitSlop={10}
                style={styles.removePhoto}
                accessibilityLabel={`Remove photo ${i + 1}`}
              >
                <X size={12} color="#FFFFFF" />
              </Pressable>
            </View>
          ))}
          {totalImages < MAX_IMAGES && (
            <Pressable onPress={pickImages} style={[styles.photo, styles.addPhoto]} accessibilityRole="button" accessibilityLabel="Add photos">
              <ImagePlus size={22} color={COLORS.primary} />
            </Pressable>
          )}
        </View>
      </View>

      {field('Product name', form.name, 'name', { required: true })}
      {field('Category', form.category, 'category', { required: true, placeholder: 'e.g. uniform, bag', autoCapitalize: 'none' })}
      {categories.length > 0 && (
        <View style={styles.wrap}>
          {categories.map(name => {
            const active = form.category.trim().toLowerCase() === name;
            return (
              <Pressable key={name} onPress={() => update({ category: name })} style={[styles.pill, active && styles.pillActive]} accessibilityRole="button" accessibilityState={{ selected: active }}>
                <Text style={[styles.pillText, active && styles.pillTextActive]}>{titleCase(name)}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {field('Description', form.description, 'description', { multiline: true, textAlignVertical: 'top' })}

      <Text style={styles.label}>Sizes, prices and stock *</Text>
      <View style={styles.wrap}>
        {SIZE_PRESETS.filter(s => !usedSizes.includes(s.toLowerCase())).map(size => (
          <Pressable key={size} onPress={() => addSize(size)} style={styles.pill} accessibilityRole="button" accessibilityLabel={`Add size ${size}`}>
            <Text style={styles.pillText}>+ {size}</Text>
          </Pressable>
        ))}
        <Pressable onPress={() => addSize()} style={[styles.pill, styles.pillActive]} accessibilityRole="button">
          <Plus size={13} color={COLORS.primary} />
          <Text style={[styles.pillText, styles.pillTextActive]}>Custom</Text>
        </Pressable>
      </View>

      {form.sizes.map((s, i) => {
        const problem = submitted ? sizeError(s) : '';
        return (
          <View key={s.key} style={[styles.sizeBox, !!problem && styles.invalid]}>
            <View style={styles.sizeRow}>
              {[
                { name: 'size', label: 'Size', placeholder: 'M / 10' },
                { name: 'price', label: 'Price ₹', placeholder: '0', keyboardType: 'decimal-pad' },
                { name: 'stock', label: 'Stock', placeholder: '0', keyboardType: 'number-pad' },
              ].map(({ name, label, ...inputProps }) => (
                <View key={name} style={styles.flex1}>
                  <Text style={styles.colLabel}>{label}</Text>
                  <TextInput
                    value={s[name]}
                    onChangeText={value => changeSize(s.key, name, value)}
                    placeholderTextColor={COLORS.faint}
                    accessibilityLabel={`${label}, row ${i + 1}`}
                    style={styles.smallInput}
                    {...inputProps}
                  />
                </View>
              ))}
              {form.sizes.length > 1 && (
                <Pressable onPress={() => removeSize(s.key)} style={styles.removeSize} accessibilityLabel={`Remove size row ${i + 1}`}>
                  <Trash2 size={16} color={COLORS.danger} />
                </Pressable>
              )}
            </View>
            {!!problem && <Text style={styles.fieldError}>{problem}</Text>}
          </View>
        );
      })}
    </AdminSheet>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.body, marginBottom: 6 },
  input: { minHeight: 46, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: COLORS.text, borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, backgroundColor: COLORS.subtle },
  textArea: { minHeight: 76 },
  invalid: { borderWidth: 1, borderColor: COLORS.danger },
  fieldError: { marginTop: 4, fontSize: 11, fontWeight: '600', color: COLORS.danger },
  photo: { width: 76, height: 76, borderRadius: 16 },
  photoImage: { width: '100%', height: '100%', borderRadius: 16 },
  addPhoto: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#BFDBFE', backgroundColor: COLORS.primarySoft },
  cover: { position: 'absolute', left: 4, bottom: 4, fontSize: 10, fontWeight: '700', color: '#FFFFFF', backgroundColor: COLORS.primary, paddingHorizontal: 6, borderRadius: 6, overflow: 'hidden' },
  removePhoto: { position: 'absolute', top: 4, right: 4, padding: 4, borderRadius: 999, backgroundColor: 'rgba(17,24,39,0.8)' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: COLORS.border },
  pillActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  pillText: { fontSize: 12, fontWeight: '700', color: COLORS.body },
  pillTextActive: { color: COLORS.primary },
  sizeBox: { padding: 10, borderRadius: 16, borderWidth: 1, borderColor: 'transparent', backgroundColor: COLORS.subtle },
  sizeRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  colLabel: { fontSize: 11, fontWeight: '700', color: COLORS.muted, marginBottom: 4 },
  smallInput: { minHeight: 44, paddingHorizontal: 10, fontSize: 14, color: COLORS.text, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, backgroundColor: COLORS.surface },
  removeSize: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: COLORS.dangerSoft },
  footer: { flex: 1, gap: 8 },
  footerButtons: { flexDirection: 'row', gap: 10 },
  formError: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 12, backgroundColor: COLORS.dangerSoft },
  formErrorText: { flex: 1, fontSize: 13, fontWeight: '600', color: COLORS.danger },
});