// src/admin/ProductModal.jsx
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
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
import { launchImageLibrary } from 'react-native-image-picker';
import { AlertCircle, Plus, Trash2, Upload, X } from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';

export default function ProductModal({ product, onClose, onSave, showToast }) {
  const insets = useSafeAreaInsets();
  const isEdit = !!product;
  const [form, setForm] = useState({
    name: product?.name || '',
    description: product?.description || '',
    category: product?.category || '',
    sizes: product?.sizes?.length
      ? product.sizes.map(s => ({
          size: String(s.size ?? ''),
          price: s.price !== undefined && s.price !== null ? String(s.price) : '',
          stock: s.stock !== undefined && s.stock !== null ? String(s.stock) : '',
        }))
      : [{ size: '', price: '', stock: '' }],
  });
  const [existingImages, setExistingImages] = useState(product?.images || []);
  const [newImages, setNewImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const totalImages = existingImages.length + newImages.length;

  const handleSizeChange = (i, field, val) => {
    setForm(prev => ({
      ...prev,
      sizes: prev.sizes.map((s, idx) => (idx === i ? { ...s, [field]: val } : s)),
    }));
  };

  const addSize = () =>
    setForm(prev => ({ ...prev, sizes: [...prev.sizes, { size: '', price: '', stock: '' }] }));
  const removeSize = i =>
    setForm(prev => ({ ...prev, sizes: prev.sizes.filter((_, idx) => idx !== i) }));
  const removeExistingImage = idx =>
    setExistingImages(prev => prev.filter((_, i) => i !== idx));
  const removeNewImage = idx =>
    setNewImages(prev => prev.filter((_, i) => i !== idx));

  const handlePickImages = async () => {
    setError('');
    const remaining = 5 - existingImages.length - newImages.length;
    if (remaining <= 0) {
      setError('Maximum 5 images allowed');
      return;
    }
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: remaining,
        quality: 0.85,
      });
      if (result.didCancel) return;
      if (result.errorCode) {
        setError(result.errorMessage || 'Could not select images');
        return;
      }
      const picked = (result.assets || [])
        .filter(asset => !!asset.uri)
        .slice(0, remaining)
        .map((asset, idx) => ({
          uri: asset.uri,
          type: asset.type || 'image/jpeg',
          name: asset.fileName || `product-${Date.now()}-${idx}.jpg`,
        }));
      if (picked.length > 0) {
        setNewImages(prev => [...prev, ...picked].slice(0, 5 - existingImages.length));
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to open photo library'));
    }
  };

  const handleSubmit = async () => {
    setError('');
    if (!form.name.trim() || !form.category.trim() || form.sizes.length === 0) {
      setError('Name, category and at least one size are required');
      return;
    }

    const invalidSize = form.sizes.some(
      s =>
        !String(s.size).trim() ||
        s.price === '' ||
        !Number.isFinite(Number(s.price)) ||
        Number(s.price) < 0 ||
        (s.stock !== '' && !(Number.isFinite(Number(s.stock)) && Number(s.stock) >= 0)),
    );
    if (invalidSize) {
      setError('Each size needs a name, non-negative price, and non-negative stock');
      return;
    }

    const normalizedSizes = form.sizes.map(s => ({
      size: String(s.size).trim(),
      price: Number(s.price),
      stock: s.stock === '' ? 0 : Number(s.stock),
    }));

    setLoading(true);
    try {
      const data = new FormData();
      data.append('name', form.name.trim());
      data.append('description', form.description);
      data.append('category', form.category.toLowerCase().trim());
      data.append('sizes', JSON.stringify(normalizedSizes));
      if (isEdit) {
        data.append('existingImages', JSON.stringify(existingImages));
      }
      newImages.forEach(file => data.append('images', file));

      if (isEdit) {
        await API.patch(`/api/v1/products/${product._id}`, data, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('Product updated', 'success');
      } else {
        await API.post('/api/v1/products', data, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        showToast('Product created', 'success');
      }
      onSave();
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save product'));
    } finally {
      setLoading(false);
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
          <View style={styles.handle} />

          <View style={styles.header}>
            <Text style={styles.title}>{isEdit ? 'Edit product' : 'Add product'}</Text>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={4} accessibilityLabel="Close">
              <X size={18} color="#4B5563" />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <Text style={styles.label}>Product name *</Text>
            <TextInput
              value={form.name}
              onChangeText={name => setForm(prev => ({ ...prev, name }))}
              style={styles.input}
            />

            <Text style={styles.label}>Category *</Text>
            <TextInput
              value={form.category}
              onChangeText={category => setForm(prev => ({ ...prev, category }))}
              placeholder="e.g. uniform, bag, stationery"
              placeholderTextColor="#9CA3AF"
              style={styles.input}
            />

            <Text style={styles.label}>Description</Text>
            <TextInput
              value={form.description}
              onChangeText={description => setForm(prev => ({ ...prev, description }))}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              style={[styles.input, styles.textArea]}
            />

            <View style={styles.sizesHeader}>
              <Text style={styles.label}>Sizes *</Text>
              <Pressable onPress={addSize} style={styles.addSizeBtn} accessibilityRole="button">
                <Plus size={14} color="#2563EB" />
                <Text style={styles.addSizeText}>Add size</Text>
              </Pressable>
            </View>

            <View style={styles.sizesList}>
              {form.sizes.map((s, i) => (
                <View key={i} style={styles.sizeBox}>
                  {form.sizes.length > 1 && (
                    <Pressable
                      onPress={() => removeSize(i)}
                      style={styles.removeSizeBtn}
                      hitSlop={14}
                      accessibilityLabel={`Remove size ${i + 1}`}
                    >
                      <Trash2 size={16} color="#DC2626" />
                    </Pressable>
                  )}
                  <View style={styles.sizeGrid}>
                    <View style={styles.flex1}>
                      <Text style={styles.sizeColLabel}>Size</Text>
                      <TextInput
                        value={s.size}
                        onChangeText={val => handleSizeChange(i, 'size', val)}
                        placeholder="M / 10"
                        placeholderTextColor="#9CA3AF"
                        style={styles.smallInput}
                      />
                    </View>
                    <View style={styles.flex1}>
                      <Text style={styles.sizeColLabel}>Price ₹</Text>
                      <TextInput
                        value={s.price}
                        onChangeText={val => handleSizeChange(i, 'price', val)}
                        keyboardType="numeric"
                        placeholder="0"
                        placeholderTextColor="#9CA3AF"
                        style={styles.smallInput}
                      />
                    </View>
                    <View style={styles.flex1}>
                      <Text style={styles.sizeColLabel}>Stock</Text>
                      <TextInput
                        value={s.stock}
                        onChangeText={val => handleSizeChange(i, 'stock', val)}
                        keyboardType="numeric"
                        placeholder="0"
                        placeholderTextColor="#9CA3AF"
                        style={styles.smallInput}
                      />
                    </View>
                  </View>
                </View>
              ))}
            </View>

            <Text style={styles.label}>Images ({totalImages}/5)</Text>
            {totalImages < 5 && (
              <Pressable onPress={handlePickImages} style={styles.dropzone}>
                <Upload size={20} color="#2563EB" />
                <Text style={styles.dropzoneText}>Add photos</Text>
              </Pressable>
            )}

            {totalImages > 0 && (
              <View style={styles.imagesGrid}>
                {existingImages.map((url, i) => (
                  <View key={`existing-${url}-${i}`} style={styles.imgThumbWrap}>
                    <Image source={{ uri: url }} style={styles.imgThumb} />
                    <Pressable
                      onPress={() => removeExistingImage(i)}
                      hitSlop={10}
                      accessibilityLabel="Remove image"
                      style={styles.imgRemoveBtn}
                    >
                      <X size={14} color="#fff" />
                    </Pressable>
                  </View>
                ))}
                {newImages.map((file, i) => (
                  <View key={`new-${file.uri}-${i}`} style={styles.imgThumbWrap}>
                    <Image source={{ uri: file.uri }} style={styles.imgThumb} />
                    <Pressable
                      onPress={() => removeNewImage(i)}
                      hitSlop={10}
                      accessibilityLabel="Remove image"
                      style={styles.imgRemoveBtn}
                    >
                      <X size={14} color="#fff" />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

          {!!error && (
            <View style={styles.formError} accessibilityRole="alert">
              <AlertCircle size={16} color="#DC2626" />
              <Text style={styles.formErrorText}>{error}</Text>
            </View>
          )}

          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) + 12 }]}>
            <Pressable onPress={onClose} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleSubmit}
              disabled={loading}
              style={[styles.saveBtn, loading && styles.disabled]}
            >
              {loading && <ActivityIndicator size="small" color="#fff" />}
              <Text style={styles.saveText}>
                {loading ? 'Saving...' : isEdit ? 'Update' : 'Create'}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  formError: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, backgroundColor: '#FEF2F2', marginHorizontal: 16, marginBottom: 8 },
  formErrorText: { flex: 1, fontSize: 13, fontWeight: '600', color: '#DC2626' },
  flex1: { flex: 1 },
  disabled: { opacity: 0.6 },
  backdrop: { flex: 1, backgroundColor: 'rgba(17,24,39,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '92%' },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D1D5DB',
    alignSelf: 'center',
    marginTop: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F7',
  },
  title: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3, color: '#111827' },
  closeBtn: { width: 40, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },

  body: { padding: 18, gap: 10 },
  label: { fontSize: 12, fontWeight: '600', color: '#374151', marginTop: 4 },
  input: { minHeight: 48, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: '#1F2937' },
  textArea: { minHeight: 72 },

  sizesHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  addSizeBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, paddingHorizontal: 12, borderRadius: 999, backgroundColor: '#EFF6FF' },
  addSizeText: { fontSize: 12, fontWeight: '700', color: '#2563EB' },
  sizesList: { gap: 10 },
  sizeBox: { padding: 12, borderRadius: 16, backgroundColor: '#F8FAFC', position: 'relative' },
  removeSizeBtn: { position: 'absolute', top: 40, right: 10, zIndex: 1 },
  sizeGrid: { flexDirection: 'row', gap: 8, paddingRight: 28 },
  sizeColLabel: { fontSize: 11, fontWeight: '700', color: '#6B7280', marginBottom: 4 },
  smallInput: { minHeight: 44, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 10, fontSize: 14, color: '#1F2937' },

  dropzone: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 72, borderRadius: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#BFDBFE', backgroundColor: '#EFF6FF' },
  dropzoneText: { fontSize: 13, fontWeight: '700', color: '#2563EB' },
  imagesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  imgThumbWrap: { width: 76, height: 76, position: 'relative' },
  imgThumb: { width: '100%', height: '100%', borderRadius: 16 },
  imgRemoveBtn: { position: 'absolute', top: -6, right: -6, backgroundColor: '#111827', borderRadius: 999, padding: 4 },

  footer: {
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F7',
  },
  cancelBtn: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, backgroundColor: '#F1F5F9' },
  cancelText: { fontSize: 14, fontWeight: '700', color: '#374151' },
  saveBtn: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, backgroundColor: '#2563EB' },
  saveText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
});