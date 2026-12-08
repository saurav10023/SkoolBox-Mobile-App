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
import { Plus, Trash2, Upload, X } from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';

export default function ProductModal({ product, onClose, onSave, showToast }) {
  const insets = useSafeAreaInsets();
  const isEdit = !!product;
  const [form, setForm] = useState({
    name: product?.name || '',
    description: product?.description || '',
    category: product?.category || '',
    sizes:
      product?.sizes?.map(s => ({
        size: String(s.size ?? ''),
        price: s.price !== undefined && s.price !== null ? String(s.price) : '',
        stock: s.stock !== undefined && s.stock !== null ? String(s.stock) : '',
      })) || [{ size: '', price: '', stock: '' }],
  });
  const [existingImages, setExistingImages] = useState(product?.images || []);
  const [newImages, setNewImages] = useState([]);
  const [loading, setLoading] = useState(false);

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
    const remaining = 5 - existingImages.length - newImages.length;
    if (remaining <= 0) {
      showToast('Maximum 5 images allowed', 'error');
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
        showToast(result.errorMessage || 'Could not select images', 'error');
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
      showToast(getErrorMessage(err, 'Failed to open photo library'), 'error');
    }
  };

  const handleSubmit = async () => {
    if (!form.name.trim() || !form.category.trim() || form.sizes.length === 0) {
      showToast('Name, category and at least one size are required', 'error');
      return;
    }

    const invalidSize = form.sizes.some(
      s =>
        !String(s.size).trim() ||
        s.price === '' ||
        Number(s.price) < 0 ||
        (s.stock !== '' && Number(s.stock) < 0),
    );
    if (invalidSize) {
      showToast('Each size needs a name, non-negative price, and non-negative stock', 'error');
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
      showToast(getErrorMessage(err, 'Failed to save product'), 'error');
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
            <View style={styles.headerLeft}>
              <View style={styles.pill}>
                <View style={styles.dot} />
                <Text style={styles.pillText}>{isEdit ? 'Editing' : 'New'}</Text>
              </View>
              <Text style={styles.title}>{isEdit ? 'Edit Product' : 'Add Product'}</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn} hitSlop={8}>
              <X size={18} color="#4B5563" />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            <Text style={styles.label}>Product Name *</Text>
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
              <Pressable onPress={addSize} style={styles.addSizeBtn}>
                <Plus size={12} color="#2563EB" />
                <Text style={styles.addSizeText}>Add Size</Text>
              </Pressable>
            </View>

            <View style={styles.sizesList}>
              {form.sizes.map((s, i) => (
                <View key={i} style={styles.sizeBox}>
                  {form.sizes.length > 1 && (
                    <Pressable
                      onPress={() => removeSize(i)}
                      style={styles.removeSizeBtn}
                      hitSlop={8}
                    >
                      <Trash2 size={14} color="#EF4444" />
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
                <Upload size={16} color="#9CA3AF" />
                <Text style={styles.dropzoneText}>Tap to upload images</Text>
              </Pressable>
            )}

            {totalImages > 0 && (
              <View style={styles.imagesGrid}>
                {existingImages.map((url, i) => (
                  <View key={`existing-${url}-${i}`} style={styles.imgThumbWrap}>
                    <Image source={{ uri: url }} style={styles.imgThumb} />
                    <Pressable
                      onPress={() => removeExistingImage(i)}
                      style={styles.imgRemoveBtn}
                    >
                      <X size={11} color="#fff" />
                    </Pressable>
                  </View>
                ))}
                {newImages.map((file, i) => (
                  <View key={`new-${file.uri}-${i}`} style={styles.imgThumbWrap}>
                    <Image source={{ uri: file.uri }} style={styles.imgThumb} />
                    <Pressable
                      onPress={() => removeNewImage(i)}
                      style={styles.imgRemoveBtn}
                    >
                      <X size={11} color="#fff" />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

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
  flex1: { flex: 1 },
  disabled: { opacity: 0.6 },
  backdrop: { flex: 1, backgroundColor: 'rgba(17,24,39,0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '92%',
  },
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
    borderBottomColor: '#EEF2F8',
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#2563EB' },
  pillText: { fontSize: 10, fontWeight: '700', color: '#1D4ED8', textTransform: 'uppercase' },
  title: { fontSize: 17, fontWeight: '900', color: '#111827' },
  closeBtn: { padding: 6, borderRadius: 8, backgroundColor: '#F3F4F6' },

  body: { padding: 18, gap: 10 },
  label: { fontSize: 12, fontWeight: '600', color: '#4B5563', marginTop: 4 },
  input: {
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1F2937',
  },
  textArea: { minHeight: 72 },

  sizesHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  addSizeBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  addSizeText: { fontSize: 12, fontWeight: '700', color: '#2563EB' },
  sizesList: { gap: 10 },
  sizeBox: {
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    position: 'relative',
  },
  removeSizeBtn: { position: 'absolute', top: 8, right: 8, zIndex: 1 },
  sizeGrid: { flexDirection: 'row', gap: 8, paddingRight: 22 },
  sizeColLabel: { fontSize: 10, fontWeight: '700', color: '#9CA3AF', textTransform: 'uppercase', marginBottom: 4 },
  smallInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 7,
    fontSize: 12,
    color: '#1F2937',
  },

  dropzone: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    backgroundColor: '#F8FAFF',
  },
  dropzoneText: { fontSize: 12, color: '#9CA3AF' },
  imagesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  imgThumbWrap: { width: 64, height: 64, position: 'relative' },
  imgThumb: { width: '100%', height: '100%', borderRadius: 10 },
  imgRemoveBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    padding: 3,
  },

  footer: {
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F8',
  },
  cancelBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: '#F3F4F6', alignItems: 'center' },
  cancelText: { fontSize: 14, fontWeight: '700', color: '#4B5563' },
  saveBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
});
