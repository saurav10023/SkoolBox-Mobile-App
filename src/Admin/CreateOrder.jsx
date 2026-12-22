// src/admin/CreateOrder.jsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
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
  CheckCircle2,
  ChevronDown,
  FilePlus2,
  Minus,
  Package,
  Phone,
  Plus,
  Search,
  UserPlus,
  X,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import { queryClient } from '@/api/queryClient';
import Pulse from '@/components/Pulse';
import { ORDER_STATUSES } from './constants';
import { CreateUserPromptModal } from './CreateOrderUserModals';

const PAYMENT_OPTS = [
  { v: 'pending', l: 'Pending' },
  { v: 'paid', l: 'Paid' },
  { v: 'failed', l: 'Failed' },
  { v: 'refund_initiated', l: 'Refund initiated' },
  { v: 'refund_completed', l: 'Refund completed' },
];

export default function CreateOrder({ showToast, onOrderCreated, onStatsChange }) {
  const insets = useSafeAreaInsets();
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [productPickerOpen, setProductPickerOpen] = useState(false);

  const [selectedUser, setSelectedUser] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [searchingUsers, setSearchingUsers] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [createUserModalOpen, setCreateUserModalOpen] = useState(false);
  const lookupReqIdRef = useRef(0);
  const createdUserToastRef = useRef(false);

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
  const [productQuery, setProductQuery] = useState('');

  const fetchProducts = useCallback(async () => {
    try {
      const res = await API.get('/api/v1/products', { params: { limit: 500 } });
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

  // Live user lookup as admin types Customer name / mobile
  useEffect(() => {
    const term = customer.customerName.trim();
    if (selectedUser || !term) {
      setSuggestions([]);
      setSearchingUsers(false);
      return undefined;
    }

    const reqId = ++lookupReqIdRef.current;
    setSearchingUsers(true);
    const timer = setTimeout(async () => {
      try {
        const res = await API.get('/api/v1/admin/usersearch', {
          params: { query: term, limit: 8 },
        });
        if (reqId !== lookupReqIdRef.current) {
          return;
        }
        setSuggestions(res.data?.data?.users || []);
      } catch {
        if (reqId === lookupReqIdRef.current) {
          setSuggestions([]);
        }
      } finally {
        if (reqId === lookupReqIdRef.current) {
          setSearchingUsers(false);
        }
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [customer.customerName, selectedUser]);

  const applyLinkedUser = useCallback(user => {
    if (!user?._id) return;
    Keyboard.dismiss();
    setSelectedUser(user);
    setDropdownOpen(false);
    setSuggestions([]);
    const savedAddrs = Array.isArray(user.addresses) ? user.addresses : [];
    const defaultAddr =
      savedAddrs.find(a => a.isDefault) || savedAddrs[0] || null;

    setCustomer(prev => ({
      ...prev,
      customerName: user.username || defaultAddr?.name || prev.customerName,
      mobileNumber: user.mobileNumber || defaultAddr?.phone || prev.mobileNumber,
      email: user.email || '',
      deliveryAddress: defaultAddr?.fullAddress || prev.deliveryAddress,
    }));
  }, []);

  const handleCustomerNameChange = value => {
    setCustomer(prev => ({ ...prev, customerName: value }));
    if (!selectedUser) {
      setDropdownOpen(Boolean(value.trim()));
    }
  };

  const handleUnlinkUser = () => {
    setSelectedUser(null);
    setCustomer(prev => ({
      ...prev,
      mobileNumber: '',
      email: '',
      deliveryAddress: '',
    }));
    setDropdownOpen(Boolean(customer.customerName.trim()));
  };

  const openCreateUserModal = () => {
    Keyboard.dismiss();
    setDropdownOpen(false);
    createdUserToastRef.current = false;
    setCreateUserModalOpen(true);
  };

  const handleNewUserCreated = createdUser => {
    if (createdUser) {
      applyLinkedUser(createdUser);
      createdUserToastRef.current = true;
    }
    onStatsChange?.();
  };

  const handleCloseCreateUserModal = createdUser => {
    Keyboard.dismiss();
    setCreateUserModalOpen(false);
    setDropdownOpen(false);
    if (createdUserToastRef.current || createdUser?._id) {
      createdUserToastRef.current = false;
      showToast('User created and linked to this order', 'success');
    }
  };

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

  const matchingProducts = products.filter(p =>
    `${p.name} ${p.category}`.toLowerCase().includes(productQuery.trim().toLowerCase()),
  );

  const resetForm = () => {
    setSelectedUser(null);
    setSuggestions([]);
    setDropdownOpen(false);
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
        userId: selectedUser?._id || undefined,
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
      queryClient.invalidateQueries({ queryKey: ['products'] });
      fetchProducts();
      resetForm();
      onOrderCreated?.();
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
          <Pulse key={i} style={styles.skeletonCard} />
        ))}
      </View>
    );
  }

  const trimmedName = customer.customerName.trim();
  const savedAddresses = Array.isArray(selectedUser?.addresses)
    ? selectedUser.addresses
    : [];

  return (
    <View style={styles.sectionGap}>
      {/* Step 1: Customer details with live lookup */}
      <View style={styles.card}>
        <View style={styles.stepHeaderRow}>
          <View style={styles.stepHeader}>
            <View style={styles.stepNumber}>
              <Text style={styles.stepNumberText}>1</Text>
            </View>
            <Text style={styles.cardTitle}>Customer details</Text>
          </View>

          {!selectedUser && (
            <Pressable
              onPress={openCreateUserModal}
              style={styles.newUserChip}
            >
              <UserPlus size={13} color="#2563EB" />
              <Text style={styles.newUserChipText}>New user</Text>
            </Pressable>
          )}
        </View>

        {selectedUser && (
          <View style={styles.linkedPillRow}>
            <CheckCircle2 size={14} color="#15803D" />
            <Text style={styles.linkedPillText} numberOfLines={1}>
              Linked: @{selectedUser.username} · {selectedUser.mobileNumber}
            </Text>
            <Pressable
              onPress={handleUnlinkUser}
              hitSlop={10}
              accessibilityLabel="Unlink user"
            >
              <X size={14} color="#15803D" />
            </Pressable>
          </View>
        )}

        <View style={styles.formGap}>
          <Text style={styles.label}>
            Customer name *{' '}
            <Text style={styles.optional}>(type to search existing user)</Text>
          </Text>
          <View style={styles.lookupInputWrap}>
            <Search size={15} color="#9CA3AF" />
            <TextInput
              value={customer.customerName}
              onFocus={() => {
                if (!selectedUser && customer.customerName.trim()) {
                  setDropdownOpen(true);
                }
              }}
              onChangeText={handleCustomerNameChange}
              placeholder="Start typing name or mobile..."
              placeholderTextColor="#9CA3AF"
              style={styles.lookupInput}
            />
            {searchingUsers && (
              <ActivityIndicator size="small" color="#2563EB" />
            )}
          </View>

          {dropdownOpen && !selectedUser && trimmedName.length > 0 && (
            <View style={styles.suggestionsBox}>
              {searchingUsers && suggestions.length === 0 ? (
                <View style={styles.suggestLoading}>
                  <ActivityIndicator size="small" color="#2563EB" />
                  <Text style={styles.suggestMutedText}>Searching existing users...</Text>
                </View>
              ) : suggestions.length > 0 ? (
                <View>
                  {suggestions.map((u, idx) => {
                    const isBlocked = !!u.isBlocked;
                    return (
                      <Pressable
                        key={u._id}
                        disabled={isBlocked}
                        onPress={() => applyLinkedUser(u)}
                        style={[
                          styles.suggestRow,
                          idx > 0 && styles.suggestRowBorder,
                          isBlocked && styles.disabled,
                        ]}
                      >
                        <View style={styles.suggestAvatar}>
                          <Text style={styles.suggestAvatarText}>
                            {(u.username || 'U').slice(0, 2).toUpperCase()}
                          </Text>
                        </View>
                        <View style={styles.flex1}>
                          <View style={styles.suggestNameLine}>
                            <Text style={styles.suggestUsername} numberOfLines={1}>
                              @{u.username}
                            </Text>
                            {isBlocked && (
                              <View style={styles.blockedTag}>
                                <Text style={styles.blockedTagText}>Blocked</Text>
                              </View>
                            )}
                          </View>
                          {!!u.email && (
                            <Text style={styles.suggestEmail} numberOfLines={1}>
                              {u.email}
                            </Text>
                          )}
                        </View>
                        <View style={styles.phoneChip}>
                          <Phone size={11} color="#2563EB" />
                          <Text style={styles.phoneChipText}>{u.mobileNumber}</Text>
                        </View>
                      </Pressable>
                    );
                  })}
                  <Pressable
                    onPress={openCreateUserModal}
                    style={[styles.suggestFooterAction, styles.suggestRowBorder]}
                  >
                    <UserPlus size={14} color="#2563EB" />
                    <Text style={styles.suggestFooterText}>
                      Create new user &ldquo;{trimmedName}&rdquo; instead
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.noMatchBox}>
                  <Text style={styles.noMatchText}>
                    No user found for &ldquo;{trimmedName}&rdquo;
                  </Text>
                  <Pressable
                    onPress={openCreateUserModal}
                    style={styles.createInlineBtn}
                  >
                    <UserPlus size={13} color="#FFFFFF" />
                    <Text style={styles.createInlineBtnText}>Create User</Text>
                  </Pressable>
                </View>
              )}
            </View>
          )}

          {savedAddresses.length > 0 && (
            <View style={styles.savedAddrWrap}>
              <Text style={styles.savedAddrLabel}>Saved addresses</Text>
              <View style={styles.pillsRow}>
                {savedAddresses.map(addr => {
                  const active = customer.deliveryAddress === addr.fullAddress;
                  return (
                    <Pressable
                      key={addr._id || addr.fullAddress}
                      onPress={() =>
                        setCustomer(prev => ({
                          ...prev,
                          mobileNumber: addr.phone || prev.mobileNumber,
                          deliveryAddress: addr.fullAddress || prev.deliveryAddress,
                        }))
                      }
                      style={[styles.pillOpt, active && styles.pillOptActive]}
                    >
                      <Text
                        style={[styles.pillOptText, active && styles.pillOptTextActive]}
                        numberOfLines={1}
                      >
                        {addr.name || 'Address'}
                        {addr.isDefault ? ' (Default)' : ''}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          <Text style={styles.label}>Mobile number *</Text>
          <TextInput
            value={customer.mobileNumber}
            keyboardType="phone-pad"
            maxLength={10}
            autoComplete="off"
            importantForAutofill="no"
            textContentType="none"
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
                isMobileValid ? styles.hintValid : styles.hintMuted,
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
            autoComplete="off"
            importantForAutofill="no"
            textContentType="none"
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

          <Text style={styles.label}>Delivery address *</Text>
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
          <View style={styles.stepNumber}>
            <Text style={styles.stepNumberText}>2</Text>
          </View>
          <Text style={styles.cardTitle}>Add products</Text>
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
                style={[styles.selectText, !selectedProduct && styles.selectPlaceholderText]}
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
                      <Text style={[styles.pillOptText, active && styles.pillOptTextActive]}>
                        {active ? '✓ ' : ''}
                        {s.size} · ₹{s.price}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            <Text style={styles.label}>Quantity</Text>
            <View style={styles.qtyAddRow}>
              <View style={styles.stepper}>
                <Pressable
                  onPress={() => setQuantity(q => String(Math.max(1, (Number(q) || 1) - 1)))}
                  style={styles.qtySmBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease quantity"
                >
                  <Minus size={16} color="#374151" />
                </Pressable>
                <TextInput
                  keyboardType="number-pad"
                  value={quantity}
                  onChangeText={t => setQuantity(t.replace(/\D/g, ''))}
                  accessibilityLabel="Quantity"
                  style={styles.stepperInput}
                />
                <Pressable
                  onPress={() => setQuantity(q => String((Number(q) || 0) + 1))}
                  style={styles.qtySmBtn}
                  accessibilityRole="button"
                  accessibilityLabel="Increase quantity"
                >
                  <Plus size={16} color="#374151" />
                </Pressable>
              </View>
              <Pressable
                onPress={handleAddItem}
                accessibilityRole="button"
                style={({ pressed }) => [styles.addBtn, pressed && styles.pressed]}
              >
                <Plus size={16} color="#fff" />
                <Text style={styles.addBtnText}>Add item</Text>
              </Pressable>
            </View>
          </View>
        )}

        {orderItems.length > 0 && (
          <View style={styles.selectedList}>
            {orderItems.map((item, i) => (
              <View key={`${item.productId}-${item.size}`} style={styles.selectedRow}>
                <View style={styles.itemTop}>
                  <View style={styles.itemThumb}>
                    {item.image ? (
                      <Image source={{ uri: item.image }} style={styles.thumbImg} />
                    ) : (
                      <Package size={18} color="#9CA3AF" />
                    )}
                  </View>
                  <View style={styles.flex1}>
                    <Text style={styles.itemName} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <Text style={styles.itemMeta}>
                      Size {item.size} · ₹{item.price} each
                    </Text>
                    {item.quantity > item.stock && (
                      <Text style={styles.stockWarning}>Only {item.stock} in stock</Text>
                    )}
                  </View>
                  <Pressable
                    onPress={() => removeItem(i)}
                    hitSlop={12}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${item.name}`}
                  >
                    <X size={18} color="#6B7280" />
                  </Pressable>
                </View>
                <View style={styles.itemBottom}>
                  <View style={styles.itemQtyControls}>
                    <Pressable
                      onPress={() => updateItemQty(i, item.quantity - 1)}
                      style={styles.qtySmBtn}
                      accessibilityRole="button"
                      accessibilityLabel={`Decrease ${item.name}`}
                    >
                      <Minus size={16} color="#374151" />
                    </Pressable>
                    <Text style={styles.qtyVal}>{item.quantity}</Text>
                    <Pressable
                      onPress={() => updateItemQty(i, item.quantity + 1)}
                      style={styles.qtySmBtn}
                      accessibilityRole="button"
                      accessibilityLabel={`Increase ${item.name}`}
                    >
                      <Plus size={16} color="#374151" />
                    </Pressable>
                  </View>
                  <Text style={styles.lineTotal}>₹{item.price * item.quantity}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Step 3: Order settings */}
      <View style={styles.card}>
        <View style={styles.stepHeader}>
          <View style={styles.stepNumber}>
            <Text style={styles.stepNumberText}>3</Text>
          </View>
          <Text style={styles.cardTitle}>Order settings</Text>
        </View>

        <View style={styles.formGap}>
          <Text style={styles.label}>Order status</Text>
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
                      styles.capitalizeText,
                      active && styles.pillOptTextActive,
                    ]}
                  >
                    {active ? '✓ ' : ''}
                    {s}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>Payment status</Text>
          <View style={styles.pillsRow}>
            {PAYMENT_OPTS.map(opt => {
              const active = paymentStatus === opt.v;
              return (
                <Pressable
                  key={opt.v}
                  onPress={() => setPaymentStatus(opt.v)}
                  style={[styles.pillOpt, active && styles.pillOptActive]}
                >
                  <Text style={[styles.pillOptText, active && styles.pillOptTextActive]}>
                    {active ? '✓ ' : ''}
                    {opt.l}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>Payment method</Text>
          <View style={styles.pillsRow}>
            {['cod', 'online'].map(m => {
              const active = paymentMethod === m;
              return (
                <Pressable
                  key={m}
                  onPress={() => setPaymentMethod(m)}
                  style={[styles.pillOpt, active && styles.pillOptActive]}
                >
                  <Text style={[styles.pillOptText, active && styles.pillOptTextActive]}>
                    {active ? '✓ ' : ''}
                    {m === 'cod' ? 'Cash on delivery' : 'Online payment'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.totalBox}>
            <Text style={styles.totalLabel}>Total amount</Text>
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
              {submitting ? 'Creating order...' : 'Create order'}
            </Text>
          </Pressable>
        </View>
      </View>

      <CreateUserPromptModal
        visible={createUserModalOpen}
        initialData={{ name: customer.customerName }}
        onClose={handleCloseCreateUserModal}
        onUserCreated={handleNewUserCreated}
      />

      {/* Product Picker Modal */}
      <Modal
        visible={productPickerOpen}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => {
          setProductPickerOpen(false);
          setProductQuery('');
        }}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { marginTop: insets.top + 16 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select product</Text>
              <Pressable
                onPress={() => {
                  setProductPickerOpen(false);
                  setProductQuery('');
                }}
                hitSlop={14}
                accessibilityLabel="Close"
              >
                <X size={18} color="#6B7280" />
              </Pressable>
            </View>
            <View style={styles.pickerSearch}>
              <Search size={16} color="#9CA3AF" />
              <TextInput
                value={productQuery}
                onChangeText={setProductQuery}
                placeholder="Search products"
                placeholderTextColor="#9CA3AF"
                style={styles.pickerSearchInput}
              />
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[
                styles.modalBody,
                { paddingBottom: Math.max(insets.bottom, 16) + 12 },
              ]}
            >
              {matchingProducts.length === 0 && (
                <Text style={styles.emptyHint}>No matching products</Text>
              )}
              {matchingProducts.map(p => (
                <Pressable
                  key={p._id}
                  onPress={() => {
                    setSelectedProductId(p._id);
                    setSelectedSize('');
                    setProductPickerOpen(false);
                    setProductQuery('');
                  }}
                  style={[
                    styles.pickerRow,
                    p._id === selectedProductId && styles.pickerRowActive,
                  ]}
                >
                  <View style={styles.itemThumb}>
                    {p.images?.[0] ? (
                      <Image source={{ uri: p.images[0] }} style={styles.thumbImg} />
                    ) : (
                      <Package size={18} color="#9CA3AF" />
                    )}
                  </View>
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
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  skeletonCard: { height: 90, borderRadius: 22 },
  stepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stepNumber: { width: 32, height: 32, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFF6FF' },
  stepNumberText: { fontSize: 14, fontWeight: '800', color: '#2563EB' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stepperInput: { width: 48, textAlign: 'center', fontSize: 17, fontWeight: '800', color: '#111827', paddingVertical: 4 },
  itemTop: { flexDirection: 'row', gap: 12 },
  itemBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stockWarning: { fontSize: 12, fontWeight: '700', color: '#B91C1C', marginTop: 2 },
  pickerSearch: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 14, marginTop: 12, paddingHorizontal: 16, minHeight: 48, borderRadius: 999, backgroundColor: '#F1F5F9' },
  pickerSearchInput: { flex: 1, fontSize: 14, color: '#1F2937', paddingVertical: 0 },
  flex1: { flex: 1 },
  sectionGap: { gap: 14 },
  disabled: { opacity: 0.6 },

  card: { padding: 16, borderRadius: 22, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7', gap: 14 },
  stepHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardTitle: { fontSize: 17, fontWeight: '800', letterSpacing: -0.3, color: '#111827' },

  newUserChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  newUserChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  linkedPillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  linkedPillText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: '#166534',
  },
  lookupInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 48,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 12,
  },
  lookupInput: {
    flex: 1,
    fontSize: 14,
    color: '#1F2937',
    paddingVertical: 8,
  },
  suggestionsBox: {
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    overflow: 'hidden',
  },
  suggestLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
  },
  suggestMutedText: {
    fontSize: 12,
    color: '#6B7280',
  },
  suggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  suggestRowBorder: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  suggestAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestAvatarText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#1D4ED8',
  },
  suggestNameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  suggestUsername: {
    fontSize: 13,
    fontWeight: '700',
    color: '#111827',
    flexShrink: 1,
  },
  blockedTag: {
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 999,
  },
  blockedTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#B91C1C',
  },
  suggestEmail: {
    fontSize: 11,
    color: '#9CA3AF',
    marginTop: 1,
  },
  phoneChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  phoneChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  suggestFooterAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#F8FAFC',
  },
  suggestFooterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  noMatchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
    flexWrap: 'wrap',
  },
  noMatchText: {
    fontSize: 12,
    color: '#6B7280',
    flexShrink: 1,
  },
  createInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#2563EB',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  createInlineBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  savedAddrWrap: {
    gap: 6,
    marginTop: 2,
  },
  savedAddrLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },

  formGap: { gap: 8 },
  label: { fontSize: 12, fontWeight: '600', color: '#374151', marginTop: 4 },
  optional: { fontWeight: '400', color: '#9CA3AF' },
  input: { minHeight: 48, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, fontSize: 14, color: '#1F2937' },
  inputError: { borderColor: '#FCA5A5' },
  textArea: { minHeight: 64 },
  hint: { fontSize: 12, marginLeft: 2 },
  hintValid: { color: '#15803D' },
  hintMuted: { color: '#6B7280' },
  emptyHint: { fontSize: 12, color: '#9CA3AF' },

  selectBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 48, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 14, paddingHorizontal: 14 },
  selectText: { flex: 1, fontSize: 14, color: '#1F2937' },
  selectPlaceholderText: { color: '#9CA3AF' },

  sizePlaceholder: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#EEF2F7',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  sizePlaceholderText: { fontSize: 13, color: '#9CA3AF' },

  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 2 },
  pillOpt: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB' },
  pillOptActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  pillOptText: { fontSize: 12, fontWeight: '600', color: '#374151' },
  pillOptTextActive: { color: '#FFFFFF' },
  capitalizeText: { textTransform: 'capitalize' },

  qtyAddRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  addBtn: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, backgroundColor: '#2563EB' },
  addBtnText: { fontSize: 13, fontWeight: '700', color: '#fff' },

  selectedList: { gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  selectedRow: { padding: 12, gap: 10, borderRadius: 16, backgroundColor: '#F8FAFC' },
  itemThumb: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#F1F5F9', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  thumbImg: { width: '100%', height: '100%' },
  itemName: { fontSize: 13, fontWeight: '600', color: '#1F2937' },
  itemMeta: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  itemQtyControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtySmBtn: { width: 40, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },
  qtyVal: { fontSize: 14, fontWeight: '700', color: '#111827', minWidth: 24, textAlign: 'center' },
  lineTotal: { fontSize: 17, fontWeight: '800', color: '#111827' },

  totalBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderRadius: 16, backgroundColor: '#EFF6FF', marginTop: 6 },
  totalLabel: { fontSize: 13, fontWeight: '600', color: '#374151' },
  totalVal: { fontSize: 20, fontWeight: '800', color: '#111827' },

  submitBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 52, borderRadius: 999, backgroundColor: '#2563EB', marginTop: 4 },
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
    borderBottomColor: '#EEF2F7',
  },
  modalTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
  modalBody: { padding: 14, gap: 6 },
  pickerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 16, backgroundColor: '#F8FAFC' },
  pickerRowActive: { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE' },
  pickerName: { fontSize: 14, fontWeight: '600', color: '#1F2937', flex: 1 },
  pickerCat: { fontSize: 11, color: '#9CA3AF', textTransform: 'capitalize' },
});
