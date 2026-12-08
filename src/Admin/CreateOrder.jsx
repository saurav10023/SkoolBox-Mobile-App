// src/admin/CreateOrder.jsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ChevronDown,
  FilePlus2,
  Minus,
  Package,
  Plus,
  Settings2,
  ShoppingBag,
  User,
  X,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import Pulse from '@/components/Pulse';
import { ORDER_STATUSES } from './constants';

const PAYMENT_OPTS = [
  { v: 'pending', l: 'Pending' },
  { v: 'paid', l: 'Paid' },
  { v: 'failed', l: 'Failed' },
  { v: 'refund_initiated', l: 'Refund Initiated' },
  { v: 'refund_completed', l: 'Refund Completed' },
];

export default function CreateOrder({ showToast }) {
  const insets = useSafeAreaInsets();
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productPickerOpen, setProductPickerOpen] = useState(false);

  const [customer, setCustomer] = useState({
    customerName: '',
    mobileNumber: '',
    email: '',
    deliveryAddress: '',
    city: '',
    pincode: '',
  });

  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState('1');

  const [orderItems, setOrderItems] = useState([]);
  const [orderStatus, setOrderStatus] = useState('placed');
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [paymentStatus, setPaymentStatus] = useState('pending');
  const [submitting, setSubmitting] = useState(false);

  const fetchProducts = useCallback(async () => {
    try {
      const res = await API.get('/api/v1/products');
      setProducts(res.data.data || []);
    } catch {
      showToast('Failed to fetch products', 'error');
    } finally {
      setLoadingProducts(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const selectedProduct = products.find(p => p._id === selectedProductId);
  const availableSizes = selectedProduct?.sizes || [];
  const selectedSizeObj = availableSizes.find(s => s.size === selectedSize);
  const isMobileValid = /^[0-9]{10}$/.test(customer.mobileNumber);

  const handleAddItem = () => {
    if (!selectedProduct || !selectedSize) {
      showToast('Select a product and size', 'error');
      return;
    }
    const qty = Number(quantity);
    if (!qty || qty < 1) {
      showToast('Quantity must be at least 1', 'error');
      return;
    }

    setOrderItems(prev => {
      const existingIndex = prev.findIndex(
        i => i.productId === selectedProduct._id && i.size === selectedSize,
      );
      if (existingIndex !== -1) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + qty,
        };
        return updated;
      }
      return [
        ...prev,
        {
          productId: selectedProduct._id,
          name: selectedProduct.name,
          image: selectedProduct.images?.[0],
          size: selectedSize,
          price: selectedSizeObj?.price || 0,
          quantity: qty,
          stock: selectedSizeObj?.stock ?? 0,
        },
      ];
    });

    setSelectedProductId('');
    setSelectedSize('');
    setQuantity('1');
  };

  const updateItemQty = (index, qty) => {
    const q = Math.max(1, Number(qty) || 1);
    setOrderItems(prev => prev.map((it, i) => (i === index ? { ...it, quantity: q } : it)));
  };

  const removeItem = index => setOrderItems(prev => prev.filter((_, i) => i !== index));
  const totalAmount = orderItems.reduce((sum, i) => sum + i.price * i.quantity, 0);

  const resetForm = () => {
    setCustomer({
      customerName: '',
      mobileNumber: '',
      email: '',
      deliveryAddress: '',
      city: '',
      pincode: '',
    });
    setOrderItems([]);
    setOrderStatus('placed');
    setPaymentMethod('cod');
    setPaymentStatus('pending');
    setSelectedProductId('');
    setSelectedSize('');
    setQuantity('1');
  };

  const handleSubmit = async () => {
    if (
      !customer.customerName ||
      !customer.mobileNumber ||
      !customer.deliveryAddress ||
      !customer.city
    ) {
      showToast('Name, mobile number, address and city are required', 'error');
      return;
    }
    if (!isMobileValid) {
      showToast('Enter a valid 10-digit mobile number', 'error');
      return;
    }
    if (orderItems.length === 0) {
      showToast('Add at least one product to the order', 'error');
      return;
    }

    setSubmitting(true);
    try {
      await API.post('/api/v1/orders/admin/create', {
        customerName: customer.customerName,
        mobileNumber: customer.mobileNumber,
        email: customer.email,
        deliveryAddress: customer.deliveryAddress,
        city: customer.city,
        pincode: customer.pincode,
        orderItems: orderItems.map(i => ({
          product: i.productId,
          size: i.size,
          quantity: i.quantity,
          price: i.price,
        })),
        totalAmount,
        orderStatus,
        paymentMethod,
        paymentStatus,
      });
      showToast('Order created successfully', 'success');
      resetForm();
    } catch (err) {
      showToast(getErrorMessage(err, 'Failed to create order'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loadingProducts) {
    return (
      <View style={styles.sectionGap}>
        {[1, 2, 3].map(i => (
          <Pulse key={i} style={{ height: 90, borderRadius: 20 }} />
        ))}
      </View>
    );
  }

  return (
    <View style={styles.sectionGap}>
      {/* Step 1: Customer details */}
      <View style={styles.card}>
        <View style={styles.stepHeader}>
          <View style={styles.iconChip}>
            <User size={15} color="#1D4ED8" />
          </View>
          <View style={styles.stepPill}>
            <View style={styles.stepDot} />
            <Text style={styles.stepPillText}>Step 1</Text>
          </View>
          <Text style={styles.cardTitle}>Customer Details</Text>
        </View>

        <View style={styles.formGap}>
          <Text style={styles.label}>Customer Name *</Text>
          <TextInput
            value={customer.customerName}
            onChangeText={customerName => setCustomer(prev => ({ ...prev, customerName }))}
            style={styles.input}
          />

          <Text style={styles.label}>Mobile Number *</Text>
          <TextInput
            value={customer.mobileNumber}
            keyboardType="phone-pad"
            maxLength={10}
            onChangeText={t =>
              setCustomer(prev => ({ ...prev, mobileNumber: t.replace(/\D/g, '') }))
            }
            style={[
              styles.input,
              customer.mobileNumber && !isMobileValid && styles.inputError,
            ]}
          />
          {!!customer.mobileNumber && (
            <Text
              style={[
                styles.hint,
                { color: isMobileValid ? '#16A34A' : '#9CA3AF' },
              ]}
            >
              {customer.mobileNumber.length}/10 {isMobileValid ? '✓' : ''}
            </Text>
          )}

          <Text style={styles.label}>
            Email <Text style={styles.optional}>(optional)</Text>
          </Text>
          <TextInput
            keyboardType="email-address"
            autoCapitalize="none"
            value={customer.email}
            onChangeText={email => setCustomer(prev => ({ ...prev, email }))}
            style={styles.input}
          />

          <Text style={styles.label}>City *</Text>
          <TextInput
            value={customer.city}
            onChangeText={city => setCustomer(prev => ({ ...prev, city }))}
            style={styles.input}
          />

          <Text style={styles.label}>Delivery Address *</Text>
          <TextInput
            multiline
            numberOfLines={2}
            textAlignVertical="top"
            value={customer.deliveryAddress}
            onChangeText={deliveryAddress =>
              setCustomer(prev => ({ ...prev, deliveryAddress }))
            }
            style={[styles.input, styles.textArea]}
          />

          <Text style={styles.label}>
            Pincode <Text style={styles.optional}>(optional)</Text>
          </Text>
          <TextInput
            keyboardType="number-pad"
            maxLength={6}
            value={customer.pincode}
            onChangeText={t =>
              setCustomer(prev => ({ ...prev, pincode: t.replace(/\D/g, '') }))
            }
            style={styles.input}
          />
        </View>
      </View>

      {/* Step 2: Add products */}
      <View style={styles.card}>
        <View style={styles.stepHeader}>
          <View style={styles.iconChip}>
            <ShoppingBag size={15} color="#1D4ED8" />
          </View>
          <View style={styles.stepPill}>
            <View style={styles.stepDot} />
            <Text style={styles.stepPillText}>Step 2</Text>
          </View>
          <Text style={styles.cardTitle}>Add Products</Text>
        </View>

        {products.length === 0 ? (
          <Text style={styles.emptyHint}>No products available. Add products first.</Text>
        ) : (
          <View style={styles.formGap}>
            <Text style={styles.label}>Product</Text>
            <Pressable
              onPress={() => setProductPickerOpen(true)}
              style={styles.selectBtn}
            >
              <Text
                style={[styles.selectText, !selectedProduct && { color: '#9CA3AF' }]}
                numberOfLines={1}
              >
                {selectedProduct
                  ? `${selectedProduct.name}${!selectedProduct.isAvailable ? ' (hidden)' : ''}`
                  : 'Select product'}
              </Text>
              <ChevronDown size={16} color="#6B7280" />
            </Pressable>

            <Text style={styles.label}>Size</Text>
            {!selectedProduct ? (
              <View style={styles.sizePlaceholder}>
                <Text style={styles.sizePlaceholderText}>Select a product first</Text>
              </View>
            ) : (
              <View style={styles.pillsRow}>
                {availableSizes.map(s => {
                  const active = selectedSize === s.size;
                  return (
                    <Pressable
                      key={s.size}
                      onPress={() => setSelectedSize(s.size)}
                      style={[styles.pillOpt, active && styles.pillOptActive]}
                    >
                      <Text style={[styles.pillOptText, active && { color: '#fff' }]}>
                        {active ? '✓ ' : ''}
                        {s.size} · ₹{s.price}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <View style={styles.qtyAddRow}>
              <View style={styles.qtyCol}>
                <Text style={styles.label}>Qty</Text>
                <TextInput
                  keyboardType="number-pad"
                  value={quantity}
                  onChangeText={t => setQuantity(t.replace(/\D/g, ''))}
                  style={styles.input}
                />
              </View>
              <Pressable onPress={handleAddItem} style={styles.addBtn}>
                <Plus size={15} color="#fff" />
                <Text style={styles.addBtnText}>Add</Text>
              </Pressable>
            </View>
          </View>
        )}

        {orderItems.length > 0 && (
          <View style={styles.selectedList}>
            {orderItems.map((item, i) => (
              <View key={`${item.productId}-${item.size}`} style={styles.selectedRow}>
                <View style={styles.itemThumb}>
                  {item.image ? (
                    <Image source={{ uri: item.image }} style={styles.thumbImg} />
                  ) : (
                    <Package size={14} color="#CBD5E1" />
                  )}
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.itemName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.itemMeta}>
                    Size {item.size} · ₹{item.price} each
                  </Text>
                </View>
                <View style={styles.itemQtyControls}>
                  <Pressable
                    onPress={() => updateItemQty(i, item.quantity - 1)}
                    style={styles.qtySmBtn}
                  >
                    <Minus size={12} color="#374151" />
                  </Pressable>
                  <Text style={styles.qtyVal}>{item.quantity}</Text>
                  <Pressable
                    onPress={() => updateItemQty(i, item.quantity + 1)}
                    style={styles.qtySmBtn}
                  >
                    <Plus size={12} color="#374151" />
                  </Pressable>
                </View>
                <Text style={styles.lineTotal}>₹{item.price * item.quantity}</Text>
                <Pressable onPress={() => removeItem(i)} hitSlop={8}>
                  <X size={15} color="#EF4444" />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Step 3: Order settings */}
      <View style={styles.card}>
        <View style={styles.stepHeader}>
          <View style={styles.iconChip}>
            <Settings2 size={15} color="#1D4ED8" />
          </View>
          <View style={styles.stepPill}>
            <View style={styles.stepDot} />
            <Text style={styles.stepPillText}>Step 3</Text>
          </View>
          <Text style={styles.cardTitle}>Order Settings</Text>
        </View>

        <View style={styles.formGap}>
          <Text style={styles.label}>Order Status</Text>
          <View style={styles.pillsRow}>
            {ORDER_STATUSES.map(s => {
              const active = orderStatus === s;
              return (
                <Pressable
                  key={s}
                  onPress={() => setOrderStatus(s)}
                  style={[styles.pillOpt, active && styles.pillOptActive]}
                >
                  <Text
                    style={[
                      styles.pillOptText,
                      { textTransform: 'capitalize' },
                      active && { color: '#fff' },
                    ]}
                  >
                    {active ? '✓ ' : ''}
                    {s}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>Payment Status</Text>
          <View style={styles.pillsRow}>
            {PAYMENT_OPTS.map(opt => {
              const active = paymentStatus === opt.v;
              return (
                <Pressable
                  key={opt.v}
                  onPress={() => setPaymentStatus(opt.v)}
                  style={[styles.pillOpt, active && styles.pillOptActive]}
                >
                  <Text style={[styles.pillOptText, active && { color: '#fff' }]}>
                    {active ? '✓ ' : ''}
                    {opt.l}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>Payment Method</Text>
          <View style={styles.pillsRow}>
            {['cod', 'online'].map(m => {
              const active = paymentMethod === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setPaymentMethod(m)}
                  style={[styles.pillOpt, active && styles.pillOptActive]}
                >
                  <Text style={[styles.pillOptText, active && { color: '#fff' }]}>
                    {active ? '✓ ' : ''}
                    {m === 'cod' ? 'Cash on Delivery' : 'Online Payment'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.totalBox}>
            <Text style={styles.totalLabel}>Total Amount</Text>
            <Text style={styles.totalVal}>₹{totalAmount}</Text>
          </View>

          <Pressable
            onPress={handleSubmit}
            disabled={submitting}
            style={[styles.submitBtn, submitting && styles.disabled]}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <FilePlus2 size={15} color="#fff" />
            )}
            <Text style={styles.submitText}>
              {submitting ? 'Creating Order...' : 'Create Order'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Product Picker Modal */}
      <Modal
        visible={productPickerOpen}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setProductPickerOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { marginTop: insets.top + 16 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Product</Text>
              <Pressable onPress={() => setProductPickerOpen(false)} hitSlop={8}>
                <X size={18} color="#6B7280" />
              </Pressable>
            </View>
            <ScrollView
              contentContainerStyle={[
                styles.modalBody,
                { paddingBottom: Math.max(insets.bottom, 16) + 12 },
              ]}
            >
              {products.map(p => (
                <Pressable
                  key={p._id}
                  onPress={() => {
                    setSelectedProductId(p._id);
                    setSelectedSize('');
                    setProductPickerOpen(false);
                  }}
                  style={[
                    styles.pickerRow,
                    p._id === selectedProductId && styles.pickerRowActive,
                  ]}
                >
                  <Text style={styles.pickerName}>
                    {p.name}
                    {!p.isAvailable ? ' (hidden)' : ''}
                  </Text>
                  <Text style={styles.pickerCat}>{p.category}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  sectionGap: { gap: 14 },
  disabled: { opacity: 0.6 },

  card: {
    padding: 16,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    gap: 14,
  },
  stepHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconChip: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: 'rgba(37,99,235,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepPill: {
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
  stepDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#2563EB' },
  stepPillText: { fontSize: 10, fontWeight: '700', color: '#1D4ED8', textTransform: 'uppercase' },
  cardTitle: { fontSize: 14, fontWeight: '900', color: '#111827' },

  formGap: { gap: 8 },
  label: { fontSize: 12, fontWeight: '600', color: '#4B5563', marginTop: 4 },
  optional: { fontWeight: '400', color: '#9CA3AF' },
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
  inputError: { borderColor: '#FCA5A5' },
  textArea: { minHeight: 64 },
  hint: { fontSize: 12, marginLeft: 2 },
  emptyHint: { fontSize: 12, color: '#9CA3AF' },

  selectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  selectText: { flex: 1, fontSize: 14, color: '#1F2937' },

  sizePlaceholder: {
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  sizePlaceholderText: { fontSize: 13, color: '#9CA3AF' },

  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 2 },
  pillOpt: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  pillOptActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  pillOptText: { fontSize: 12, fontWeight: '600', color: '#4B5563' },

  qtyAddRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: 4 },
  qtyCol: { width: 96, gap: 6 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#2563EB',
  },
  addBtnText: { fontSize: 13, fontWeight: '700', color: '#fff' },

  selectedList: { gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#EEF2F8' },
  selectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  itemThumb: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImg: { width: '100%', height: '100%' },
  itemName: { fontSize: 12, fontWeight: '700', color: '#1F2937' },
  itemMeta: { fontSize: 11, color: '#9CA3AF', marginTop: 1 },
  itemQtyControls: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  qtySmBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyVal: { fontSize: 12, fontWeight: '700', color: '#111827', minWidth: 18, textAlign: 'center' },
  lineTotal: { fontSize: 12, fontWeight: '900', color: '#2563EB', minWidth: 46, textAlign: 'right' },

  totalBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F8FAFF',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    marginTop: 6,
  },
  totalLabel: { fontSize: 13, fontWeight: '600', color: '#4B5563' },
  totalVal: { fontSize: 18, fontWeight: '900', color: '#2563EB' },

  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 14,
    backgroundColor: '#2563EB',
    marginTop: 4,
  },
  submitText: { fontSize: 14, fontWeight: '700', color: '#fff' },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(17,24,39,0.45)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '75%' },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F8',
  },
  modalTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
  modalBody: { padding: 14, gap: 6 },
  pickerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F8FAFF',
  },
  pickerRowActive: { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE' },
  pickerName: { fontSize: 14, fontWeight: '600', color: '#1F2937', flex: 1 },
  pickerCat: { fontSize: 11, color: '#9CA3AF', textTransform: 'capitalize' },
});
