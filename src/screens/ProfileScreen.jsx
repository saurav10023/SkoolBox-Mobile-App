// src/screens/ProfileScreen.jsx
// Port of web Profile.jsx to React Native
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Package,
  Pencil,
  Phone,
  Plus,
  ShoppingBag,
  Star,
  Trash2,
  Truck,
  User,
  X,
  XCircle,
} from 'lucide-react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import API, { getErrorMessage } from '@/api/axios';
import { useAuth } from '@/context/AuthContext';
import Footer from '@/components/Footer';
import Pulse from '@/components/Pulse';
import Reveal from '@/components/Reveal';

const BLUE = '#2563EB';
const BLUE_DARK = '#1D4ED8';

const STATUS_STYLES = {
  placed: { bg: '#DBEAFE', text: '#1D4ED8', Icon: Clock, label: 'Placed' },
  processing: { bg: '#FEF9C3', text: '#A16207', Icon: AlertCircle, label: 'Processing' },
  shipped: { bg: '#F3E8FF', text: '#7E22CE', Icon: Truck, label: 'Shipped' },
  delivered: { bg: '#DCFCE7', text: '#15803D', Icon: CheckCircle, label: 'Delivered' },
  cancelled: { bg: '#FEE2E2', text: '#B91C1C', Icon: XCircle, label: 'Cancelled' },
};

const PAYMENT_STATUS = {
  pending: { bg: '#FEF9C3', text: '#CA8A04', label: 'Payment Pending' },
  paid: { bg: '#DCFCE7', text: '#16A34A', label: 'Paid' },
  failed: { bg: '#FEE2E2', text: '#DC2626', label: 'Payment Failed' },
  refund_initiated: { bg: '#FFEDD5', text: '#EA580C', label: 'Refund Initiated' },
};

const EMPTY_ADDRESS = { name: '', phone: '', fullAddress: '', isDefault: false };

const formatOrderDate = dateStr => {
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return new Date(dateStr).toDateString();
  }
};

export default function ProfileScreen() {
  const navigation = useNavigation();
  const { user, setUser } = useAuth();
  const scrollRef = useRef(null);

  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [ordersError, setOrdersError] = useState('');

  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState({ username: '', email: '', mobileNumber: '' });
  const [editLoading, setEditLoading] = useState(false);
  const [editError, setEditError] = useState('');
  const [editSuccess, setEditSuccess] = useState('');

  const [avatarLoading, setAvatarLoading] = useState(false);

  const [showPasswordSection, setShowPasswordSection] = useState(false);
  const [passwordData, setPasswordData] = useState({ oldPassword: '', newPassword: '' });
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');

  // Address state
  const [addresses, setAddresses] = useState([]);
  const [addressLoading, setAddressLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newAddress, setNewAddress] = useState(EMPTY_ADDRESS);
  const [addingAddress, setAddingAddress] = useState(false);
  const [addressError, setAddressError] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setLoadingOrders(true);
    setOrdersError('');
    (async () => {
      try {
        const res = await API.get('/api/v1/orders/my-orders');
        if (!cancelled) setOrders(res.data.data || []);
      } catch (err) {
        if (!cancelled) setOrdersError(getErrorMessage(err, 'Failed to fetch orders'));
      } finally {
        if (!cancelled) setLoadingOrders(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    setAddressLoading(true);
    (async () => {
      try {
        const res = await API.get('/api/v1/users/addresses');
        if (!cancelled) setAddresses(res.data.data || []);
      } catch (err) {
        console.warn('Failed to fetch addresses', err);
      } finally {
        if (!cancelled) setAddressLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleEditStart = () => {
    setEditData({
      username: user.username || '',
      email: user.email || '',
      mobileNumber: user.mobileNumber || '',
    });
    setEditError('');
    setEditSuccess('');
    setIsEditing(true);
  };

  const handleEditCancel = () => {
    setIsEditing(false);
    setEditError('');
    setEditSuccess('');
  };

  const handleMobileChange = text => {
    const val = text.replace(/\D/g, '');
    if (val.length <= 10) setEditData(prev => ({ ...prev, mobileNumber: val }));
  };

  const isMobileValid =
    editData.mobileNumber.length === 10 && /^[0-9]{10}$/.test(editData.mobileNumber);

  const handleEditSave = async () => {
    if (!isMobileValid) {
      setEditError('Please enter a valid 10-digit mobile number');
      return;
    }
    setEditLoading(true);
    setEditError('');
    setEditSuccess('');
    try {
      const res = await API.patch('/api/v1/users/update-account', {
        username: editData.username,
        email: editData.email,
        mobileNumber: editData.mobileNumber,
      });
      setUser(res.data.data);
      setEditSuccess('Profile updated successfully');
      setIsEditing(false);
    } catch (err) {
      const message = err?.response?.data?.message || '';
      if (message === 'Mobile number or email already in use') {
        setEditError('This mobile number or email is already linked to another account.');
      } else {
        setEditError(getErrorMessage(err, 'Update failed. Please try again.'));
      }
    } finally {
      setEditLoading(false);
    }
  };

  const handleAvatarPress = async () => {
    if (avatarLoading) return;
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        quality: 0.85,
      });
      if (result.didCancel) return;
      if (result.errorCode) {
        setEditError(result.errorMessage || 'Could not select image.');
        return;
      }
      const asset = result.assets?.[0];
      if (!asset?.uri) return;

      setAvatarLoading(true);
      setEditError('');
      setEditSuccess('');

      const formData = new FormData();
      formData.append('avatar', {
        uri: asset.uri,
        type: asset.type || 'image/jpeg',
        name: asset.fileName || 'avatar.jpg',
      });

      const res = await API.patch('/api/v1/users/update-avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.data) {
        setUser(res.data.data);
      }
      setEditSuccess('Avatar updated successfully!');
    } catch (err) {
      setEditError(getErrorMessage(err, 'Avatar upload failed. Please try again.'));
    } finally {
      setAvatarLoading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!passwordData.oldPassword || !passwordData.newPassword) {
      setPasswordError('Both fields are required');
      return;
    }
    if (passwordData.newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters');
      return;
    }
    if (passwordData.oldPassword === passwordData.newPassword) {
      setPasswordError('New password cannot be same as old password');
      return;
    }
    setPasswordLoading(true);
    setPasswordError('');
    setPasswordSuccess('');
    try {
      await API.post('/api/v1/users/change-password', {
        oldPassword: passwordData.oldPassword,
        newPassword: passwordData.newPassword,
      });
      setPasswordSuccess('Password changed successfully');
      setPasswordData({ oldPassword: '', newPassword: '' });
      setShowPasswordSection(false);
    } catch (err) {
      const message = err?.response?.data?.message || '';
      if (message === 'Invalid old password') {
        setPasswordError('Your current password is incorrect.');
      } else {
        setPasswordError(getErrorMessage(err, 'Failed to change password.'));
      }
    } finally {
      setPasswordLoading(false);
    }
  };

  const handleAddAddress = async () => {
    if (!newAddress.name || !newAddress.phone || !newAddress.fullAddress) {
      setAddressError('Name, phone and address are required');
      return;
    }
    if (!/^[0-9]{10}$/.test(newAddress.phone)) {
      setAddressError('Enter a valid 10-digit phone number');
      return;
    }
    setAddingAddress(true);
    setAddressError('');
    try {
      const res = await API.post('/api/v1/users/addresses', newAddress);
      setAddresses(res.data.data || []);
      setNewAddress(EMPTY_ADDRESS);
      setShowAddForm(false);
    } catch (err) {
      setAddressError(getErrorMessage(err, 'Failed to add address'));
    } finally {
      setAddingAddress(false);
    }
  };

  const handleDeleteAddress = async addressId => {
    setDeletingId(addressId);
    try {
      const res = await API.delete(`/api/v1/users/addresses/${addressId}`);
      setAddresses(res.data.data || []);
    } catch (err) {
      console.warn('Failed to delete address', err);
    } finally {
      setDeletingId(null);
    }
  };

  if (!user) {
    return (
      <View style={[styles.page, styles.guestWrap]}>
        <View style={[styles.blob, styles.blob1]} pointerEvents="none" />
        <View style={[styles.blob, styles.blob2]} pointerEvents="none" />
        <View style={styles.guestCard}>
          <ShoppingBag size={40} color="#60A5FA" />
          <Text style={styles.guestText}>Please log in to view your profile.</Text>
          <Pressable
            onPress={() => navigation.navigate('Login')}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.primaryBtnText}>Go to Login</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <View style={[styles.blob, styles.blob1]} pointerEvents="none" />
      <View style={[styles.blob, styles.blob2]} pointerEvents="none" />

      <KeyboardAvoidingView behavior="padding" style={styles.flex1}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollOuter}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
        <View style={styles.scrollContent}>
        {/* ── Profile Card ── */}
        <Reveal>
          <View style={styles.glassCard}>
            <View style={styles.banner} />

            <View style={styles.cardBody}>
              {/* Avatar + Edit Button */}
              <View style={styles.avatarRow}>
                <View style={styles.avatarWrap}>
                  <View style={styles.avatarBox}>
                    {avatarLoading ? (
                      <ActivityIndicator size="small" color={BLUE} />
                    ) : user.avatar ? (
                      <Image source={{ uri: user.avatar }} style={styles.avatarImg} />
                    ) : (
                      <User size={32} color="#93C5FD" />
                    )}
                  </View>
                  <Pressable
                    onPress={handleAvatarPress}
                    disabled={avatarLoading}
                    style={[styles.cameraBtn, avatarLoading && styles.disabled]}
                    accessibilityLabel="Update avatar"
                  >
                    <Camera size={12} color="#fff" />
                  </Pressable>
                </View>

                {!isEditing ? (
                  <Pressable
                    onPress={handleEditStart}
                    style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                  >
                    <Pencil size={13} color={BLUE_DARK} />
                    <Text style={styles.secondaryBtnText}>Edit Profile</Text>
                  </Pressable>
                ) : (
                  <View style={styles.editActions}>
                    <Pressable
                      onPress={handleEditCancel}
                      style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                    >
                      <X size={13} color="#4B5563" />
                      <Text style={[styles.secondaryBtnText, { color: '#4B5563' }]}>Cancel</Text>
                    </Pressable>
                    <Pressable
                      onPress={handleEditSave}
                      disabled={editLoading}
                      style={({ pressed }) => [
                        styles.primaryBtnSm,
                        editLoading && styles.disabled,
                        pressed && styles.pressed,
                      ]}
                    >
                      {editLoading ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Check size={13} color="#fff" />
                      )}
                      <Text style={styles.primaryBtnText}>
                        {editLoading ? 'Saving...' : 'Save'}
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>

              {/* Eyebrow + Name + Role */}
              <View style={styles.identityBlock}>
                <View style={styles.pill}>
                  <View style={styles.pillDot} />
                  <Text style={styles.pillText}>Account</Text>
                </View>
                <View style={styles.nameRow}>
                  <Text style={styles.username}>{user.username}</Text>
                  {user.role === 'admin' && (
                    <Pressable
                      onPress={() => navigation.navigate('Admin')}
                      style={styles.adminBadge}
                    >
                      <Text style={styles.adminBadgeText}>Admin Dashboard →</Text>
                    </Pressable>
                  )}
                </View>
              </View>

              {/* Feedback messages */}
              {!!editError && (
                <View style={styles.feedbackTile}>
                  <AlertCircle size={15} color="#B91C1C" />
                  <Text style={[styles.feedbackText, { color: '#B91C1C' }]}>{editError}</Text>
                </View>
              )}
              {!!editSuccess && (
                <View style={styles.feedbackTile}>
                  <CheckCircle size={15} color="#15803D" />
                  <Text style={[styles.feedbackText, { color: '#15803D' }]}>{editSuccess}</Text>
                </View>
              )}
              {!!passwordSuccess && (
                <View style={styles.feedbackTile}>
                  <CheckCircle size={15} color="#15803D" />
                  <Text style={[styles.feedbackText, { color: '#15803D' }]}>{passwordSuccess}</Text>
                </View>
              )}

              {/* Info Grid */}
              <View style={styles.infoGrid}>
                {/* Mobile */}
                <View style={styles.tile}>
                  <View style={styles.tileHeader}>
                    <View style={styles.iconChipSm}>
                      <Phone size={12} color={BLUE} />
                    </View>
                    <Text style={styles.tileLabel}>Mobile</Text>
                  </View>
                  {isEditing ? (
                    <View>
                      <TextInput
                        value={editData.mobileNumber}
                        onChangeText={handleMobileChange}
                        keyboardType="phone-pad"
                        maxLength={10}
                        style={[
                          styles.input,
                          editData.mobileNumber && !isMobileValid && styles.inputError,
                        ]}
                      />
                      {!!editData.mobileNumber && (
                        <Text
                          style={[
                            styles.hintText,
                            { color: isMobileValid ? '#16A34A' : '#9CA3AF' },
                          ]}
                        >
                          {editData.mobileNumber.length}/10 {isMobileValid ? '✓' : ''}
                        </Text>
                      )}
                    </View>
                  ) : (
                    <Text style={styles.tileValue}>{user.mobileNumber || 'Not set'}</Text>
                  )}
                </View>

                {/* Email */}
                <View style={styles.tile}>
                  <View style={styles.tileHeader}>
                    <View style={styles.iconChipSm}>
                      <Mail size={12} color={BLUE} />
                    </View>
                    <Text style={styles.tileLabel}>Email</Text>
                  </View>
                  {isEditing ? (
                    <TextInput
                      value={editData.email}
                      onChangeText={email => setEditData(prev => ({ ...prev, email }))}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      style={styles.input}
                    />
                  ) : (
                    <Text style={styles.tileValue} numberOfLines={1}>
                      {user.email || 'Not set'}
                    </Text>
                  )}
                </View>

                {/* Username — only in edit mode */}
                {isEditing && (
                  <View style={styles.tile}>
                    <View style={styles.tileHeader}>
                      <View style={styles.iconChipSm}>
                        <User size={12} color={BLUE} />
                      </View>
                      <Text style={styles.tileLabel}>Username</Text>
                    </View>
                    <TextInput
                      value={editData.username}
                      onChangeText={username => setEditData(prev => ({ ...prev, username }))}
                      autoCapitalize="none"
                      style={styles.input}
                    />
                  </View>
                )}
              </View>

              {/* Change Password */}
              <View style={styles.passwordToggleWrap}>
                <Pressable
                  onPress={() => {
                    setShowPasswordSection(s => !s);
                    setPasswordError('');
                    setPasswordSuccess('');
                    setPasswordData({ oldPassword: '', newPassword: '' });
                  }}
                  style={({ pressed }) => [styles.passwordToggleBtn, pressed && styles.pressed]}
                >
                  <Lock size={13} color="#4B5563" />
                  <Text style={styles.passwordToggleText}>
                    {showPasswordSection ? 'Cancel Password Change' : 'Change Password'}
                  </Text>
                </Pressable>

                {showPasswordSection && (
                  <View style={[styles.tile, styles.formTile]}>
                    <View style={styles.formTitleRow}>
                      <Lock size={13} color={BLUE} />
                      <Text style={styles.formTitle}>Change Password</Text>
                    </View>

                    {!!passwordError && (
                      <View style={styles.inlineError}>
                        <AlertCircle size={13} color="#DC2626" />
                        <Text style={styles.inlineErrorText}>{passwordError}</Text>
                      </View>
                    )}

                    <View style={styles.passwordField}>
                      <TextInput
                        secureTextEntry={!showOld}
                        placeholder="Current password"
                        placeholderTextColor="#9CA3AF"
                        value={passwordData.oldPassword}
                        onChangeText={oldPassword =>
                          setPasswordData(prev => ({ ...prev, oldPassword }))
                        }
                        autoCapitalize="none"
                        style={[styles.input, styles.passwordInput]}
                      />
                      <Pressable
                        onPress={() => setShowOld(s => !s)}
                        style={styles.eyeBtn}
                        hitSlop={8}
                      >
                        {showOld ? (
                          <EyeOff size={15} color="#9CA3AF" />
                        ) : (
                          <Eye size={15} color="#9CA3AF" />
                        )}
                      </Pressable>
                    </View>

                    <View style={styles.passwordField}>
                      <TextInput
                        secureTextEntry={!showNew}
                        placeholder="New password (min. 6 characters)"
                        placeholderTextColor="#9CA3AF"
                        value={passwordData.newPassword}
                        onChangeText={newPassword =>
                          setPasswordData(prev => ({ ...prev, newPassword }))
                        }
                        autoCapitalize="none"
                        style={[styles.input, styles.passwordInput]}
                      />
                      <Pressable
                        onPress={() => setShowNew(s => !s)}
                        style={styles.eyeBtn}
                        hitSlop={8}
                      >
                        {showNew ? (
                          <EyeOff size={15} color="#9CA3AF" />
                        ) : (
                          <Eye size={15} color="#9CA3AF" />
                        )}
                      </Pressable>
                    </View>

                    {!!passwordData.newPassword && (
                      <Text
                        style={[
                          styles.hintText,
                          {
                            color: passwordData.newPassword.length >= 6 ? '#16A34A' : '#9CA3AF',
                          },
                        ]}
                      >
                        {passwordData.newPassword.length >= 6
                          ? 'Strong enough ✓'
                          : `${passwordData.newPassword.length}/6 minimum`}
                      </Text>
                    )}

                    <Pressable
                      onPress={handleChangePassword}
                      disabled={passwordLoading || passwordData.newPassword.length < 6}
                      style={({ pressed }) => [
                        styles.primaryBtnFull,
                        (passwordLoading || passwordData.newPassword.length < 6) && styles.disabled,
                        pressed && styles.pressed,
                      ]}
                    >
                      {passwordLoading ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Check size={14} color="#fff" />
                      )}
                      <Text style={styles.primaryBtnText}>
                        {passwordLoading ? 'Updating...' : 'Update Password'}
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>
            </View>
          </View>
        </Reveal>

        {/* ── Saved Addresses ── */}
        <Reveal delay={100}>
          <View style={styles.glassCard}>
            <View style={styles.sectionHeader}>
              <View>
                <View style={[styles.pill, { marginBottom: 8 }]}>
                  <View style={styles.pillDot} />
                  <Text style={styles.pillText}>Addresses</Text>
                </View>
                <View style={styles.sectionTitleRow}>
                  <View style={styles.iconChipMd}>
                    <MapPin size={14} color={BLUE} />
                  </View>
                  <Text style={styles.sectionTitle}>Saved Addresses</Text>
                </View>
              </View>

              {addresses.length < 5 && (
                <Pressable
                  onPress={() => {
                    setShowAddForm(s => !s);
                    setAddressError('');
                    setNewAddress(EMPTY_ADDRESS);
                  }}
                  style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                >
                  <Plus size={13} color={BLUE_DARK} />
                  <Text style={styles.secondaryBtnText}>{showAddForm ? 'Cancel' : 'Add New'}</Text>
                </Pressable>
              )}
            </View>

            <View style={styles.sectionBody}>
              {/* Add Address Form */}
              {showAddForm && (
                <View style={[styles.tile, styles.formTile]}>
                  <View style={styles.formTitleRow}>
                    <MapPin size={13} color={BLUE} />
                    <Text style={styles.formTitle}>New Address</Text>
                  </View>

                  {!!addressError && (
                    <View style={styles.inlineError}>
                      <AlertCircle size={13} color="#DC2626" />
                      <Text style={styles.inlineErrorText}>{addressError}</Text>
                    </View>
                  )}

                  <TextInput
                    placeholder="Full name"
                    placeholderTextColor="#9CA3AF"
                    value={newAddress.name}
                    onChangeText={name => setNewAddress(prev => ({ ...prev, name }))}
                    style={styles.input}
                  />

                  <TextInput
                    placeholder="Phone number"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="phone-pad"
                    maxLength={10}
                    value={newAddress.phone}
                    onChangeText={text =>
                      setNewAddress(prev => ({ ...prev, phone: text.replace(/\D/g, '') }))
                    }
                    style={styles.input}
                  />

                  <TextInput
                    placeholder="House / Flat no., Street, Area, City, State, Pincode"
                    placeholderTextColor="#9CA3AF"
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                    value={newAddress.fullAddress}
                    onChangeText={fullAddress => setNewAddress(prev => ({ ...prev, fullAddress }))}
                    style={[styles.input, styles.textArea]}
                  />

                  <Pressable
                    onPress={() =>
                      setNewAddress(prev => ({ ...prev, isDefault: !prev.isDefault }))
                    }
                    style={styles.checkboxRow}
                  >
                    <View style={[styles.checkbox, newAddress.isDefault && styles.checkboxChecked]}>
                      {newAddress.isDefault && <Check size={11} color="#fff" />}
                    </View>
                    <Text style={styles.checkboxLabel}>Set as default address</Text>
                  </Pressable>

                  <Pressable
                    onPress={handleAddAddress}
                    disabled={addingAddress}
                    style={({ pressed }) => [
                      styles.primaryBtnFull,
                      addingAddress && styles.disabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    {addingAddress ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Check size={14} color="#fff" />
                    )}
                    <Text style={styles.primaryBtnText}>
                      {addingAddress ? 'Saving...' : 'Save Address'}
                    </Text>
                  </Pressable>
                </View>
              )}

              {/* Address List */}
              {addressLoading ? (
                <View style={styles.listGap}>
                  {[1, 2].map(i => (
                    <Pulse key={i} style={styles.skeletonRow} />
                  ))}
                </View>
              ) : addresses.length === 0 && !showAddForm ? (
                <View style={styles.emptyBox}>
                  <MapPin size={32} color="#BFDBFE" />
                  <Text style={styles.emptyTitle}>No saved addresses</Text>
                  <Pressable onPress={() => setShowAddForm(true)}>
                    <Text style={styles.emptyAction}>Add your first address</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.listGap}>
                  {addresses.map(addr => (
                    <View
                      key={addr._id}
                      style={[styles.addressCard, addr.isDefault && styles.addressCardDefault]}
                    >
                      <View style={styles.addressLeft}>
                        <View style={styles.iconChipLg}>
                          <MapPin size={15} color={BLUE} />
                        </View>
                        <View style={styles.flex1}>
                          <View style={styles.addressNameRow}>
                            <Text style={styles.addressName}>{addr.name}</Text>
                            {addr.isDefault && (
                              <View style={styles.defaultPill}>
                                <Star size={10} color={BLUE_DARK} fill={BLUE_DARK} />
                                <Text style={styles.defaultPillText}>Default</Text>
                              </View>
                            )}
                          </View>
                          <Text style={styles.addressPhone}>{addr.phone}</Text>
                          <Text style={styles.addressFull}>{addr.fullAddress}</Text>
                        </View>
                      </View>

                      <Pressable
                        onPress={() => handleDeleteAddress(addr._id)}
                        disabled={deletingId === addr._id}
                        hitSlop={8}
                        style={styles.deleteBtn}
                        accessibilityLabel="Delete address"
                      >
                        {deletingId === addr._id ? (
                          <ActivityIndicator size="small" color="#EF4444" />
                        ) : (
                          <Trash2 size={14} color="#D1D5DB" />
                        )}
                      </Pressable>
                    </View>
                  ))}

                  {addresses.length >= 5 && (
                    <Text style={styles.limitNote}>Maximum 5 addresses reached</Text>
                  )}
                </View>
              )}
            </View>
          </View>
        </Reveal>

        {/* ── My Orders ── */}
        <Reveal delay={200}>
          <View style={styles.glassCard}>
            <View style={styles.sectionHeader}>
              <View>
                <View style={[styles.pill, { marginBottom: 8 }]}>
                  <View style={styles.pillDot} />
                  <Text style={styles.pillText}>Orders</Text>
                </View>
                <View style={styles.sectionTitleRow}>
                  <View style={styles.iconChipMd}>
                    <Package size={14} color={BLUE} />
                  </View>
                  <Text style={styles.sectionTitle}>My Orders</Text>
                </View>
              </View>

              {orders.length > 0 && (
                <Text style={styles.orderCount}>
                  {orders.length} order{orders.length > 1 ? 's' : ''}
                </Text>
              )}
            </View>

            <View style={styles.sectionBody}>
              {loadingOrders ? (
                <View style={styles.listGap}>
                  {[1, 2].map(i => (
                    <Pulse key={i} style={styles.skeletonRow} />
                  ))}
                </View>
              ) : ordersError ? (
                <View style={styles.inlineError}>
                  <AlertCircle size={16} color="#DC2626" />
                  <Text style={styles.inlineErrorText}>{ordersError}</Text>
                </View>
              ) : orders.length === 0 ? (
                <View style={styles.emptyBox}>
                  <ShoppingBag size={36} color="#BFDBFE" />
                  <Text style={styles.emptyTitle}>No orders yet</Text>
                  <Pressable
                    onPress={() => navigation.navigate('Home')}
                    style={({ pressed }) => [styles.primaryBtnSm, pressed && styles.pressed]}
                  >
                    <Text style={styles.primaryBtnText}>Start Shopping</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.listGap}>
                  {orders.map(order => {
                    const status = STATUS_STYLES[order.orderStatus] || STATUS_STYLES.placed;
                    const StatusIcon = status.Icon;
                    const payment = PAYMENT_STATUS[order.paymentStatus];
                    const showPaymentBadge =
                      order.paymentMethod === 'online' && order.paymentStatus !== 'paid';

                    return (
                      <Pressable
                        key={order._id}
                        onPress={() => navigation.navigate('OrderDetail', { id: order._id })}
                        style={({ pressed }) => [styles.orderCard, pressed && styles.orderPressed]}
                      >
                        <View style={styles.flex1}>
                          <View style={styles.orderTopRow}>
                            <Text style={styles.orderNum}>
                              Order #{order.orderNumber || order._id.slice(-6).toUpperCase()}
                            </Text>
                            <View style={[styles.statusBadge, { backgroundColor: status.bg }]}>
                              <StatusIcon size={12} color={status.text} />
                              <Text style={[styles.statusText, { color: status.text }]}>
                                {status.label}
                              </Text>
                            </View>
                            {showPaymentBadge && payment && (
                              <View style={[styles.statusBadge, { backgroundColor: payment.bg }]}>
                                <Text style={[styles.statusText, { color: payment.text }]}>
                                  {payment.label}
                                </Text>
                              </View>
                            )}
                          </View>

                          <View style={styles.orderMetaRow}>
                            <Text style={styles.orderMeta}>{formatOrderDate(order.createdAt)}</Text>
                            <Text style={styles.orderMeta}>·</Text>
                            <Text style={styles.orderMeta}>
                              {order.orderItems?.length || 0} item
                              {(order.orderItems?.length || 0) > 1 ? 's' : ''}
                            </Text>
                            <Text style={styles.orderMeta}>·</Text>
                            <Text style={styles.orderMeta}>
                              {order.paymentMethod === 'cod' ? 'COD' : 'Online'}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.orderRight}>
                          <Text style={styles.orderTotal}>₹{order.totalAmount}</Text>
                          <ChevronRight size={16} color="#93C5FD" />
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          </View>
        </Reveal>
        </View>

        <Footer
          variant="compact"
          onBackToTop={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
        />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  page: { flex: 1, backgroundColor: '#EFF6FF' },
  blob: { position: 'absolute', borderRadius: 999 },
  blob1: {
    width: 320,
    height: 320,
    top: -120,
    left: -100,
    backgroundColor: 'rgba(37,99,235,0.14)',
  },
  blob2: {
    width: 300,
    height: 300,
    bottom: -100,
    right: -90,
    backgroundColor: 'rgba(59,130,246,0.12)',
  },
  scrollOuter: { flexGrow: 1 },
  scrollContent: { flex: 1, padding: 16, paddingBottom: 24, gap: 16 },

  /* guest state */
  guestWrap: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  guestCard: {
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 32,
    paddingVertical: 36,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    shadowColor: BLUE,
    shadowOpacity: 0.16,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  guestText: { fontSize: 15, fontWeight: '500', color: '#4B5563', textAlign: 'center' },

  /* glass card */
  glassCard: {
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.84)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.95)',
    overflow: 'hidden',
    shadowColor: BLUE,
    shadowOpacity: 0.14,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
  },
  banner: { height: 88, backgroundColor: BLUE },
  cardBody: { paddingHorizontal: 18, paddingBottom: 20 },

  avatarRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: -40,
    marginBottom: 16,
  },
  avatarWrap: { position: 'relative' },
  avatarBox: {
    width: 80,
    height: 80,
    borderRadius: 20,
    borderWidth: 4,
    borderColor: 'rgba(255,255,255,0.95)',
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  cameraBtn: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: BLUE,
    borderWidth: 2,
    borderColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },

  editActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  identityBlock: { marginBottom: 16 },

  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    marginBottom: 10,
  },
  pillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: BLUE },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    color: BLUE_DARK,
  },

  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  username: {
    fontSize: 21,
    fontWeight: '800',
    color: '#111827',
    textTransform: 'capitalize',
  },
  adminBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#F3E8FF',
    borderWidth: 1,
    borderColor: '#E9D5FF',
  },
  adminBadgeText: { fontSize: 11, fontWeight: '700', color: '#7E22CE' },

  feedbackTile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    marginBottom: 12,
  },
  feedbackText: { fontSize: 13, fontWeight: '500', flex: 1 },

  infoGrid: { gap: 10 },
  tile: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: 'rgba(248,250,255,0.85)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  tileHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  tileLabel: { fontSize: 12, fontWeight: '600', color: '#6B7280' },
  tileValue: { fontSize: 14, fontWeight: '700', color: '#1F2937' },

  iconChipSm: {
    width: 24,
    height: 24,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(37,99,235,0.12)',
  },
  iconChipMd: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(37,99,235,0.12)',
  },
  iconChipLg: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(37,99,235,0.12)',
  },

  input: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  inputError: { borderColor: '#FCA5A5' },
  textArea: { minHeight: 76, fontWeight: '500' },
  hintText: { fontSize: 12, marginTop: 4, marginLeft: 2 },

  /* password */
  passwordToggleWrap: { marginTop: 14 },
  passwordToggleBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  passwordToggleText: { fontSize: 12, fontWeight: '700', color: '#4B5563' },
  formTile: { marginTop: 10, gap: 10 },
  formTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  formTitle: { fontSize: 12, fontWeight: '700', color: '#374151' },
  passwordField: { position: 'relative', justifyContent: 'center' },
  passwordInput: { paddingRight: 38, fontWeight: '500' },
  eyeBtn: { position: 'absolute', right: 12 },

  inlineError: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  inlineErrorText: { fontSize: 12, color: '#DC2626', flex: 1 },

  /* buttons */
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: BLUE,
  },
  primaryBtnSm: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: BLUE,
  },
  primaryBtnFull: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: BLUE,
  },
  primaryBtnText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  secondaryBtnText: { fontSize: 12, fontWeight: '700', color: BLUE_DARK },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.55 },

  /* sections */
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#EEF2F8',
  },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#111827' },
  sectionBody: { padding: 16, gap: 12 },

  /* checkbox */
  checkboxRow: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: '#93C5FD',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: BLUE, borderColor: BLUE },
  checkboxLabel: { fontSize: 12, fontWeight: '600', color: '#4B5563' },

  /* lists & skeletons */
  listGap: { gap: 10 },
  skeletonRow: { height: 76, borderRadius: 14 },
  emptyBox: { alignItems: 'center', paddingVertical: 28, gap: 8 },
  emptyTitle: { fontSize: 14, fontWeight: '500', color: '#9CA3AF' },
  emptyAction: { fontSize: 12, fontWeight: '700', color: BLUE_DARK },

  /* addresses */
  addressCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(248,250,255,0.85)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  addressCardDefault: { backgroundColor: 'rgba(239,246,255,0.9)', borderColor: '#BFDBFE' },
  addressLeft: { flex: 1, flexDirection: 'row', gap: 10 },
  addressNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  addressName: { fontSize: 14, fontWeight: '700', color: '#1F2937' },
  defaultPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: '#DBEAFE',
  },
  defaultPillText: { fontSize: 10, fontWeight: '700', color: BLUE_DARK },
  addressPhone: { fontSize: 12, color: '#6B7280', marginTop: 2 },
  addressFull: { fontSize: 12, color: '#4B5563', marginTop: 4, lineHeight: 18 },
  deleteBtn: { padding: 6, borderRadius: 8 },
  limitNote: { fontSize: 12, textAlign: 'center', color: '#9CA3AF', marginTop: 2 },

  /* orders */
  orderCount: { fontSize: 12, fontWeight: '600', color: '#9CA3AF' },
  orderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: 'rgba(248,250,255,0.85)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
  },
  orderPressed: { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' },
  orderTopRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  orderNum: { fontSize: 14, fontWeight: '700', color: '#1F2937' },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  statusText: { fontSize: 11, fontWeight: '700' },
  orderMetaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, flexWrap: 'wrap' },
  orderMeta: { fontSize: 12, color: '#9CA3AF' },
  orderRight: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  orderTotal: { fontSize: 14, fontWeight: '900', color: '#111827' },
});
