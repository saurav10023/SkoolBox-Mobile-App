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
  AlertCircle,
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
import { CreatedOrderModal } from './ShareModals';

const PAYMENT_OPTS = [
  { v: 'pending', l: 'Pending' },
  { v: 'paid', l: 'Paid' },
  { v: 'failed', l: 'Failed' },
  { v: 'refund_initiated', l: 'Refund initiated' },
  { v: 'refund_completed', l: 'Refund completed' },
];

const DEFAULT_LOCATION = 'Gumla';

const EMPTY_CUSTOMER = {
  customerName: '',
  mobileNumber: '',
  email: '',
  deliveryAddress: DEFAULT_LOCATION,
  city: DEFAULT_LOCATION,
};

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
  const [createdOrder, setCreatedOrder] = useState(null);
  const [checkingMobile, setCheckingMobile] = useState(false);
  const [mobileMatchChecked, setMobileMatchChecked] = useState(false);
  const [blockedAccount, setBlockedAccount] = useState(null);
  const lookupReqIdRef = useRef(0);
  const mobileLookupReqIdRef = useRef(0);
  const createdUserToastRef = useRef(false);

  const [customer, setCustomer] = useState(EMPTY_CUSTOMER);

  const [selectedProductId, setSelectedProductId] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState('1');

  const [orderItems, setOrderItems] = useState([]);
  const [orderStatus, setOrderStatus] = useState('placed');
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [paymentStatus, setPaymentStatus] = useState('pending');
  const [submitting, setSubmitting] = useState(false);
  const [productQuery, setProductQuery] = useState('');

  const setField = (key, value) => setCustomer(prev => ({ ...prev, [key]: value }));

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

  const applyLinkedUser = useCallback((user, { preserveTyped = false } = {}) => {
    if (!user?._id) return;
    Keyboard.dismiss();
    setSelectedUser(user);
    setBlockedAccount(null);
    setDropdownOpen(false);
    setSuggestions([]);
    const savedAddrs = Array.isArray(user.addresses) ? user.addresses : [];
    const defaultAddr =
      savedAddrs.find(a => a.isDefault) || savedAddrs[0] || null;

    setCustomer(prev => {
      // The prefilled default is not "typed", so a saved address can replace it
      const typedAddress = prev.deliveryAddress.trim();
      const keepAddress =
        preserveTyped && typedAddress && typedAddress !== DEFAULT_LOCATION;

      return {
        ...prev,
        customerName: preserveTyped && prev.customerName.trim()
          ? prev.customerName
          : user.username || defaultAddr?.name || prev.customerName,
        mobileNumber: preserveTyped && prev.mobileNumber.trim()
          ? prev.mobileNumber
          : user.mobileNumber || defaultAddr?.phone || prev.mobileNumber,
        email: preserveTyped && prev.email.trim() ? prev.email : user.email || '',
        deliveryAddress: keepAddress
          ? prev.deliveryAddress
          : defaultAddr?.fullAddress || prev.deliveryAddress,
      };
    });
  }, []);

  const findExactUserMatch = useCallback(async ({ mobile, email }) => {
    const cleanMobile = String(mobile || '').replace(/\D/g, '');
    const cleanEmail = String(email || '').trim().toLowerCase();
    const queries = [];
    if (cleanMobile.length === 10) queries.push({ query: cleanMobile, type: 'mobile' });
    if (cleanEmail) queries.push({ query: cleanEmail, type: 'email' });

    for (const q of queries) {
      try {
        const res = await API.get('/api/v1/admin/usersearch', {
          params: { query: q.query, limit: 8 },
        });
        const users = res.data?.data?.users || [];
        const match = users.find(u =>
          q.type === 'mobile'
            ? u.mobileNumber === cleanMobile
            : (u.email || '').trim().toLowerCase() === cleanEmail,
        );
        if (match) return match;
      } catch {
        // Ignore lookup error and try next
      }
    }
    return null;
  }, []);

  // Automatically detect and link an existing user when a 10-digit mobile number is entered
  useEffect(() => {
    const digits = customer.mobileNumber.replace(/\D/g, '');
    if (selectedUser || digits.length !== 10) {
      mobileLookupReqIdRef.current += 1;
      setCheckingMobile(false);
      setMobileMatchChecked(false);
      if (digits.length < 10) setBlockedAccount(null);
      return undefined;
    }

    const reqId = ++mobileLookupReqIdRef.current;
    setCheckingMobile(true);
    setMobileMatchChecked(false);
    setBlockedAccount(null);

    const timer = setTimeout(async () => {
      const match = await findExactUserMatch({ mobile: digits });
      if (reqId !== mobileLookupReqIdRef.current) return;
      setCheckingMobile(false);
      setMobileMatchChecked(true);
      if (match) {
        if (match.isBlocked) {
          setBlockedAccount(match);
        } else {
          applyLinkedUser(match, { preserveTyped: true });
        }
      }
    }, 220);

    return () => clearTimeout(timer);
  }, [customer.mobileNumber, selectedUser, findExactUserMatch, applyLinkedUser]);

  const handleCustomerNameChange = value => {
    setField('customerName', value);
    if (selectedUser && !value.trim()) {
      setSelectedUser(null);
    }
    if (!selectedUser || !value.trim()) {
      setDropdownOpen(Boolean(value.trim()));
    }
  };

  const handleMobileNumberChange = raw => {
    const digits = raw.replace(/\D/g, '');
    setField('mobileNumber', digits);
    if (selectedUser && digits.length === 10) {
      const knownPhones = [
        selectedUser.mobileNumber,
        ...(Array.isArray(selectedUser.addresses)
          ? selectedUser.addresses.map(a => a.phone)
          : []),
      ].filter(Boolean);
      if (!knownPhones.includes(digits)) {
        setSelectedUser(null);
      }
    }
  };

  const handleUnlinkUser = () => {
    setSelectedUser(null);
    setBlockedAccount(null);
    setMobileMatchChecked(false);
    setCustomer(prev => ({
      ...prev,
      mobileNumber: '',
      email: '',
      deliveryAddress: DEFAULT_LOCATION,
      city: DEFAULT_LOCATION,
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

  const closeProductPicker = () => {
    setProductPickerOpen(false);
    setProductQuery('');
  };

  const resetForm = () => {
    setSelectedUser(null);
    setBlockedAccount(null);
    setMobileMatchChecked(false);
    setSuggestions([]);
    setDropdownOpen(false);
    setCustomer(EMPTY_CUSTOMER);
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
      !customer.customerName.trim() ||
      !customer.mobileNumber ||
      !customer.deliveryAddress.trim() ||
      !customer.city.trim()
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

    Keyboard.dismiss();
    setSubmitting(true);
    try {
      let resolvedUser = selectedUser;
      if (!resolvedUser) {
        const match = await findExactUserMatch({
          mobile: customer.mobileNumber,
          email: customer.email,
        });
        if (match && !match.isBlocked) {
          resolvedUser = match;
        }
      }

      const res = await API.post('/api/v1/orders/admin/create', {
        userId: resolvedUser?._id || undefined,
        customerName: customer.customerName.trim(),
        mobileNumber: customer.mobileNumber,
        email: customer.email.trim(),
        deliveryAddress: customer.deliveryAddress.trim(),
        city: customer.city.trim(),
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
      const serverOrder = res.data?.data || {};
      const orderSnapshot = {
        ...serverOrder,
        _id: serverOrder._id,
        orderNumber: serverOrder.orderNumber,
        createdAt: serverOrder.createdAt || new Date().toISOString(),
        linkedUsername: resolvedUser?.username || serverOrder.user?.username || null,
        customerName: customer.customerName.trim(),
        phoneNumber: customer.mobileNumber,
        deliveryAddress: customer.deliveryAddress.trim(),
        city: customer.city.trim(),
        totalAmount,
        orderStatus,
        paymentMethod,
        paymentStatus,
        orderItems: orderItems.map(it => ({
          product: { name: it.name },
          name: it.name,
          size: it.size,
          quantity: it.quantity,
          price: it.price,
        })),
      };
      queryClient.invalidateQueries({ queryKey: ['products'] });
      fetchProducts();
      resetForm();
      onOrderCreated?.();
      setCreatedOrder(orderSnapshot);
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

  const renderStepHeader = (number, title) => (
    <View style={styles.stepHeader}>
      <View style={styles.stepNumber}>
        <Text style={styles.stepNumberText}>{number}</Text>
      </View>
      <Text style={styles.cardTitle}>{title}</Text>
    </View>
  );

  const renderPills = (options, selected, onSelect) => (
    <View style={styles.pillsRow}>
      {options.map(({ v, l }) => {
        const active = selected === v;
        return (
          <Pressable
            key={v}
            onPress={() => onSelect(v)}
            style={[styles.pillOpt, active && styles.pillOptActive]}
          >
            <Text style={[styles.pillOptText, active && styles.pillOptTextActive]}>
              {active ? '✓ ' : ''}
              {l}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View style={styles.sectionGap}>
      {/* Step 1: Customer details with live lookup */}
      <View style={styles.card}>
        <View style={styles.stepHeaderRow}>
          {renderStepHeader(1, 'Customer')}
          {!selectedUser && (
            <Pressable onPress={openCreateUserModal} style={styles.newUserChip}>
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
          <Text style={styles.label}>Name *</Text>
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
              placeholder="Search name or mobile..."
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
                  <Pressable onPress={openCreateUserModal} style={styles.createInlineBtn}>
                    <UserPlus size={13} color="#FFFFFF" />
                    <Text style={styles.createInlineBtnText}>Create User</Text>
                  </Pressable>
                </View>
              )}
            </View>
          )}

          {savedAddresses.length > 0 && (
            <View style={styles.savedAddrWrap}>
              <Text style={styles.label}>Saved addresses</Text>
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

          <View style={styles.fieldRow}>
            <View style={styles.mobileCol}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>Mobile *</Text>
                {!!customer.mobileNumber && (
                  <Text
                    style={[styles.hint, isMobileValid ? styles.hintValid : styles.hintMuted]}
                  >
                    {checkingMobile
                      ? 'Checking...'
                      : `${customer.mobileNumber.length}/10${isMobileValid ? ' ✓' : ''}`}
                  </Text>
                )}
              </View>
              <TextInput
                value={customer.mobileNumber}
                keyboardType="phone-pad"
                maxLength={10}
                autoComplete="off"
                importantForAutofill="no"
                textContentType="none"
                placeholder="10-digit number"
                placeholderTextColor="#9CA3AF"
                onChangeText={handleMobileNumberChange}
                style={[
                  styles.input,
                  customer.mobileNumber && !isMobileValid && styles.inputError,
                ]}
              />
            </View>
            <View style={styles.flex1}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>City *</Text>
              </View>
              <TextInput
                value={customer.city}
                onChangeText={v => setField('city', v)}
                selectTextOnFocus={customer.city === DEFAULT_LOCATION}
                style={styles.input}
              />
            </View>
          </View>

          {!selectedUser && blockedAccount && (
            <View style={styles.unlinkedWarnBox}>
              <AlertCircle size={14} color="#B91C1C" />
              <Text style={styles.unlinkedWarnText}>
                Account @{blockedAccount.username} for this number is blocked.
              </Text>
            </View>
          )}
          {!selectedUser && isMobileValid && mobileMatchChecked && !blockedAccount && (
            <View style={styles.unlinkedInfoBox}>
              <Text style={styles.unlinkedInfoText}>
                No account linked — order won&apos;t show in a user&apos;s profile.
              </Text>
              <Pressable onPress={openCreateUserModal} style={styles.inlineLinkBtn}>
                <UserPlus size={12} color="#2563EB" />
                <Text style={styles.inlineLinkBtnText}>Create User</Text>
              </Pressable>
            </View>
          )}

          <Text style={styles.label}>Delivery address *</Text>
          <TextInput
            multiline
            textAlignVertical="top"
            value={customer.deliveryAddress}
            onChangeText={v => setField('deliveryAddress', v)}
            selectTextOnFocus={customer.deliveryAddress === DEFAULT_LOCATION}
            style={[styles.input, styles.textArea]}
          />

          <Text style={styles.label}>
            Email <Text style={styles.optional}>(optional)</Text>
          </Text>
          <TextInput
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="off"
            importantForAutofill="no"
            textContentType="none"
            placeholder="customer@example.com"
            placeholderTextColor="#9CA3AF"
            value={customer.email}
            onChangeText={v => setField('email', v)}
            style={styles.input}
          />
        </View>
      </View>

      {/* Step 2: Add products */}
      <View style={styles.card}>
        {renderStepHeader(2, 'Add products')}

        {products.length === 0 ? (
          <Text style={styles.emptyHint}>No products available. Add products first.</Text>
        ) : (
          <View style={styles.formGap}>
            <Text style={styles.label}>Product</Text>
            <Pressable onPress={() => setProductPickerOpen(true)} style={styles.selectBtn}>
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

            {selectedProduct && (
              <>
                <Text style={styles.label}>Size</Text>
                {renderPills(
                  availableSizes.map(s => ({ v: s.size, l: `${s.size} · ₹${s.price}` })),
                  selectedSize,
                  setSelectedSize,
                )}
              </>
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
        {renderStepHeader(3, 'Order settings')}

        <View style={styles.formGap}>
          <Text style={styles.label}>Order status</Text>
          {renderPills(
            ORDER_STATUSES.map(s => ({ v: s, l: s.charAt(0).toUpperCase() + s.slice(1) })),
            orderStatus,
            setOrderStatus,
          )}

          <Text style={styles.label}>Payment status</Text>
          {renderPills(PAYMENT_OPTS, paymentStatus, setPaymentStatus)}

          <Text style={styles.label}>Payment method</Text>
          {renderPills(
            [
              { v: 'cod', l: 'Cash on delivery' },
              { v: 'online', l: 'Online payment' },
            ],
            paymentMethod,
            setPaymentMethod,
          )}

          <View style={styles.totalBox}>
            <Text style={styles.totalLabel}>Total amount</Text>
            <Text style={styles.totalVal}>₹{totalAmount}</Text>
          </View>

          <Pressable
            onPress={handleSubmit}
            disabled={submitting}
            style={({ pressed }) => [
              styles.submitBtn,
              pressed && styles.pressed,
              submitting && styles.disabled,
            ]}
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

      <CreatedOrderModal
        visible={!!createdOrder}
        order={createdOrder}
        onClose={() => {
          setCreatedOrder(null);
          showToast('Order created successfully', 'success');
        }}
      />

      {/* Product Picker Modal */}
      <Modal
        visible={productPickerOpen}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={closeProductPicker}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalSheet, { marginTop: insets.top + 16 }]}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select product</Text>
              <Pressable onPress={closeProductPicker} hitSlop={14} accessibilityLabel="Close">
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
                    closeProductPicker();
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
  flex1: { flex: 1 },
  sectionGap: { gap: 12 },
  disabled: { opacity: 0.6 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  skeletonCard: { height: 90, borderRadius: 20 },

  card: { padding: 14, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7', gap: 10 },
  stepHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  stepHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepNumber: { width: 26, height: 26, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFF6FF' },
  stepNumberText: { fontSize: 12, fontWeight: '800', color: '#2563EB' },
  cardTitle: { fontSize: 16, fontWeight: '800', letterSpacing: -0.3, color: '#111827' },

  newUserChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 999, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE' },
  newUserChipText: { fontSize: 12, fontWeight: '700', color: '#2563EB' },
  linkedPillRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, backgroundColor: '#DCFCE7', borderWidth: 1, borderColor: '#BBF7D0' },
  linkedPillText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#166534' },

  formGap: { gap: 6 },
  fieldRow: { flexDirection: 'row', gap: 8 },
  mobileCol: { flex: 1.4 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  label: { fontSize: 12, fontWeight: '600', color: '#374151', marginTop: 2 },
  optional: { fontWeight: '400', color: '#9CA3AF' },
  input: { minHeight: 44, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, fontSize: 14, color: '#1F2937' },
  inputError: { borderColor: '#FCA5A5' },
  textArea: { minHeight: 46 },
  hint: { fontSize: 11 },
  hintValid: { color: '#15803D' },
  hintMuted: { color: '#6B7280' },

  lookupInputWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 12 },
  lookupInput: { flex: 1, fontSize: 14, color: '#1F2937', paddingVertical: 8 },
  suggestionsBox: { borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#BFDBFE', overflow: 'hidden' },
  suggestLoading: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12 },
  suggestMutedText: { fontSize: 12, color: '#6B7280' },
  suggestRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10 },
  suggestRowBorder: { borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  suggestAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#DBEAFE', alignItems: 'center', justifyContent: 'center' },
  suggestAvatarText: { fontSize: 11, fontWeight: '800', color: '#1D4ED8' },
  suggestNameLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  suggestUsername: { fontSize: 13, fontWeight: '700', color: '#111827', flexShrink: 1 },
  blockedTag: { backgroundColor: '#FEE2E2', paddingHorizontal: 6, paddingVertical: 1, borderRadius: 999 },
  blockedTagText: { fontSize: 10, fontWeight: '700', color: '#B91C1C' },
  suggestEmail: { fontSize: 11, color: '#9CA3AF', marginTop: 1 },
  phoneChip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#EFF6FF', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  phoneChipText: { fontSize: 12, fontWeight: '700', color: '#2563EB' },
  suggestFooterAction: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: '#F8FAFC' },
  suggestFooterText: { fontSize: 12, fontWeight: '700', color: '#2563EB' },
  noMatchBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: 12, flexWrap: 'wrap' },
  noMatchText: { fontSize: 12, color: '#6B7280', flexShrink: 1 },
  createInlineBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#2563EB', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  createInlineBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  savedAddrWrap: { gap: 6 },

  unlinkedWarnBox: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' },
  unlinkedWarnText: { flex: 1, fontSize: 12, fontWeight: '600', color: '#B91C1C' },
  unlinkedInfoBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap', paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12, backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A' },
  unlinkedInfoText: { flex: 1, fontSize: 12, color: '#92400E' },
  inlineLinkBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE' },
  inlineLinkBtnText: { fontSize: 11, fontWeight: '700', color: '#2563EB' },
  emptyHint: { fontSize: 12, color: '#9CA3AF' },

  selectBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 44, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, paddingHorizontal: 12 },
  selectText: { flex: 1, fontSize: 14, color: '#1F2937' },
  selectPlaceholderText: { color: '#9CA3AF' },

  pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pillOpt: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#D1D5DB' },
  pillOptActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  pillOptText: { fontSize: 12, fontWeight: '600', color: '#374151' },
  pillOptTextActive: { color: '#FFFFFF' },

  qtyAddRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stepperInput: { width: 48, textAlign: 'center', fontSize: 17, fontWeight: '800', color: '#111827', paddingVertical: 4 },
  addBtn: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, backgroundColor: '#2563EB' },
  addBtnText: { fontSize: 13, fontWeight: '700', color: '#fff' },

  selectedList: { gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  selectedRow: { padding: 12, gap: 10, borderRadius: 16, backgroundColor: '#F8FAFC' },
  itemTop: { flexDirection: 'row', gap: 12 },
  itemBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  itemThumb: { width: 48, height: 48, borderRadius: 14, backgroundColor: '#F1F5F9', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  thumbImg: { width: '100%', height: '100%' },
  itemName: { fontSize: 13, fontWeight: '600', color: '#1F2937' },
  itemMeta: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  stockWarning: { fontSize: 12, fontWeight: '700', color: '#B91C1C', marginTop: 2 },
  itemQtyControls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  qtySmBtn: { width: 38, height: 38, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' },
  qtyVal: { fontSize: 14, fontWeight: '700', color: '#111827', minWidth: 24, textAlign: 'center' },
  lineTotal: { fontSize: 17, fontWeight: '800', color: '#111827' },

  totalBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderRadius: 14, backgroundColor: '#EFF6FF', marginTop: 6 },
  totalLabel: { fontSize: 13, fontWeight: '600', color: '#374151' },
  totalVal: { fontSize: 20, fontWeight: '800', color: '#111827' },

  submitBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 50, borderRadius: 999, backgroundColor: '#2563EB', marginTop: 4 },
  submitText: { fontSize: 14, fontWeight: '700', color: '#fff' },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(17,24,39,0.45)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: '#fff', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '75%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#EEF2F7' },
  modalTitle: { fontSize: 15, fontWeight: '800', color: '#111827' },
  modalBody: { padding: 14, gap: 6 },
  pickerSearch: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 14, marginTop: 12, paddingHorizontal: 16, minHeight: 48, borderRadius: 999, backgroundColor: '#F1F5F9' },
  pickerSearchInput: { flex: 1, fontSize: 14, color: '#1F2937', paddingVertical: 0 },
  pickerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 16, backgroundColor: '#F8FAFC' },
  pickerRowActive: { backgroundColor: '#EFF6FF', borderWidth: 1, borderColor: '#BFDBFE' },
  pickerName: { fontSize: 14, fontWeight: '600', color: '#1F2937', flex: 1 },
  pickerCat: { fontSize: 11, color: '#9CA3AF', textTransform: 'capitalize' },
});