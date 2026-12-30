// src/screens/ProfileScreen.jsx
// Port of web Profile.jsx to React Native
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Image,
  InteractionManager,
  KeyboardAvoidingView,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Truck,
  User,
  X,
  XCircle,
} from 'lucide-react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import API, { getErrorMessage } from '@/api/axios';
import { useAdmin } from '@/context/AdminContext';
import { useAppAlert } from '@/context/AlertContext';
import { useAuth } from '@/context/AuthContext';
import storage from '@/utils/storage';
import { promptDeleteAccountViaWhatsApp } from '@/utils/legal';
import Footer from '@/components/Footer';
import Pulse from '@/components/Pulse';
import WhatsAppIcon from '@/components/WhatsappIcon';

const BLUE = '#2563EB';
const PURPLE = '#7E22CE';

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
  refund_completed: { bg: '#CCFBF1', text: '#0F766E', label: 'Refund Completed' },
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
  const { totalBadgeCount, refreshAdminBadges } = useAdmin();
  const { showAlert } = useAppAlert();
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
  const [refreshing, setRefreshing] = useState(false);
  const ordersLoadedRef = useRef(false);
  const addressesLoadedRef = useRef(false);
  const userId = user?._id;
  const isAdmin = user?.role === 'admin';
  const adminBadgeCount = isAdmin ? totalBadgeCount : 0;

  // Clear cached orders/addresses whenever the signed-in account changes
  useEffect(() => {
    ordersLoadedRef.current = false;
    addressesLoadedRef.current = false;
    setOrders([]);
    setAddresses([]);
    setOrdersError('');
  }, [userId]);

  const loadProfileLists = useCallback(
    async ({ silent = false, isCancelled } = {}) => {
      if (!userId) return;

      if (isAdmin) {
        refreshAdminBadges();
      }

      if (!silent && !ordersLoadedRef.current) setLoadingOrders(true);
      setOrdersError('');

      if (!silent && !addressesLoadedRef.current) setAddressLoading(true);

      await Promise.all([
        API.get('/api/v1/orders/my-orders')
          .then(res => {
            if (isCancelled?.()) return;
            const raw = res.data?.data;
            const list = Array.isArray(raw) ? raw : raw?.orders || [];
            setOrders(list);
            ordersLoadedRef.current = true;
          })
          .catch(err => {
            if (!isCancelled?.()) {
              setOrdersError(getErrorMessage(err, 'Failed to fetch orders'));
            }
          })
          .finally(() => {
            if (!isCancelled?.()) setLoadingOrders(false);
          }),
        API.get('/api/v1/users/addresses')
          .then(res => {
            if (isCancelled?.()) return;
            setAddresses(res.data?.data || []);
            addressesLoadedRef.current = true;
          })
          .catch(err => {
            console.warn('Failed to fetch addresses', err);
          })
          .finally(() => {
            if (!isCancelled?.()) setAddressLoading(false);
          }),
      ]);
    },
    [userId, isAdmin, refreshAdminBadges],
  );

  const handleRefresh = useCallback(async () => {
    if (!userId || refreshing) return;
    setRefreshing(true);
    try {
      await loadProfileLists({ silent: true });
    } finally {
      setRefreshing(false);
    }
  }, [userId, refreshing, loadProfileLists]);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return undefined;
      let cancelled = false;
      const task = InteractionManager.runAfterInteractions(() => {
        if (!cancelled) {
          loadProfileLists({ isCancelled: () => cancelled });
        }
      });

      const appSub = AppState.addEventListener('change', nextState => {
        if (nextState === 'active' && !cancelled) {
          loadProfileLists({ silent: true, isCancelled: () => cancelled });
        }
      });

      return () => {
        cancelled = true;
        task.cancel();
        appSub.remove();
      };
    }, [userId, loadProfileLists]),
  );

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
      const savedHint = await storage.getSavedLoginHint();
      if (
        savedHint &&
        (savedHint.toLowerCase() === user?.username?.toLowerCase() ||
          savedHint === user?.mobileNumber)
      ) {
        await storage.saveLoginCredentials(savedHint, passwordData.newPassword);
      }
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
        <View style={styles.guestCard}>
          <ShoppingBag size={36} color={BLUE} />
          <Text style={styles.guestText}>Please log in to view your profile.</Text>
          <Pressable
            onPress={() => navigation.navigate('Login')}
            style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}
          >
            <Text style={styles.primaryBtnText}>Go to Login</Text>
          </Pressable>
          <View style={styles.guestLegalRow}>
            <Pressable onPress={() => navigation.navigate('Legal', { tab: 'privacy' })} hitSlop={8}>
              <Text style={styles.guestLegalLink}>Privacy Policy</Text>
            </Pressable>
            <Text style={styles.guestLegalDot}>·</Text>
            <Pressable onPress={() => navigation.navigate('Legal', { tab: 'terms' })} hitSlop={8}>
              <Text style={styles.guestLegalLink}>Terms of Service</Text>
            </Pressable>
          </View>
          <Pressable
            onPress={() => promptDeleteAccountViaWhatsApp({ user: null, showAlert })}
            accessibilityRole="button"
            accessibilityLabel="Delete account request via WhatsApp"
            style={({ pressed }) => [styles.deleteAccountBtn, pressed && styles.pressed]}
          >
            <WhatsAppIcon size={16} color="#B91C1C" />
            <Text style={styles.deleteAccountBtnText}>Delete Account Request via WhatsApp</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      <KeyboardAvoidingView behavior="padding" style={styles.flex1}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.scrollOuter}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[BLUE]}
              tintColor={BLUE}
            />
          }
        >
        <View style={styles.scrollContent}>
        {/* ── Profile Card ── */}
          <View style={styles.glassCard}>
            <View style={styles.cardBody}>
              <View style={styles.identity}>
                <View>
                  <View style={[styles.avatarBox, user.role === 'admin' && styles.avatarAdmin]}>
                    {avatarLoading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : user.avatar ? (
                      <Image source={{ uri: user.avatar }} style={styles.avatarImg} />
                    ) : (
                      <Text style={styles.initial}>{(user.username || 'U').charAt(0).toUpperCase()}</Text>
                    )}
                  </View>
                  <Pressable
                    onPress={handleAvatarPress}
                    disabled={avatarLoading}
                    hitSlop={10}
                    style={[styles.cameraBtn, avatarLoading && styles.disabled]}
                    accessibilityLabel="Update avatar"
                  >
                    <Camera size={13} color="#374151" />
                  </Pressable>
                </View>
                <View style={styles.flex1}>
                  <Text style={styles.username} numberOfLines={1}>{user.username}</Text>
                  <Text style={styles.subText} numberOfLines={1}>
                    {user.role === 'admin' ? 'Admin account' : 'My account'}
                  </Text>
                </View>
                {!isEditing && (
                  <Pressable
                    onPress={handleEditStart}
                    style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                  >
                    <Pencil size={13} color={BLUE} />
                    <Text style={styles.secondaryBtnText}>Edit</Text>
                  </Pressable>
                )}
              </View>

              {isAdmin && (
                <Pressable
                  onPress={() => navigation.navigate('Admin')}
                  accessibilityRole="button"
                  accessibilityLabel={
                    adminBadgeCount > 0
                      ? `Admin dashboard, ${adminBadgeCount} pending`
                      : 'Admin dashboard'
                  }
                  style={({ pressed }) => [styles.adminRow, pressed && styles.pressed]}
                >
                  <ShieldCheck size={18} color={PURPLE} />
                  <Text style={styles.adminText}>Admin dashboard</Text>
                  {adminBadgeCount > 0 && (
                    <View style={styles.adminBadge}>
                      <Text style={styles.adminBadgeText} maxFontSizeMultiplier={1} numberOfLines={1}>
                        {adminBadgeCount > 99 ? '99+' : adminBadgeCount}
                      </Text>
                    </View>
                  )}
                  <ChevronRight size={16} color={PURPLE} />
                </Pressable>
              )}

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

              {isEditing && (
                <View style={styles.editActions}>
                  <Pressable
                    onPress={handleEditCancel}
                    style={({ pressed }) => [styles.cancelBtn, pressed && styles.pressed]}
                  >
                    <X size={15} color="#374151" />
                    <Text style={styles.cancelText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleEditSave}
                    disabled={editLoading}
                    style={({ pressed }) => [
                      styles.primaryBtn,
                      styles.flex1,
                      editLoading && styles.disabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    {editLoading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Check size={15} color="#fff" />
                    )}
                    <Text style={styles.primaryBtnText}>{editLoading ? 'Saving...' : 'Save'}</Text>
                  </Pressable>
                </View>
              )}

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
                        autoComplete="password"
                        textContentType="password"
                        importantForAutofill="yes"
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
                        autoComplete="password-new"
                        textContentType="newPassword"
                        importantForAutofill="yes"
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

        {/* ── Saved Addresses ── */}
          <View style={styles.glassCard}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Saved addresses</Text>

              {addresses.length < 5 && (
                <Pressable
                  onPress={() => {
                    setShowAddForm(s => !s);
                    setAddressError('');
                    setNewAddress(EMPTY_ADDRESS);
                  }}
                  style={({ pressed }) => [styles.secondaryBtn, pressed && styles.pressed]}
                >
                  <Plus size={13} color={BLUE} />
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
                  <MapPin size={28} color="#9CA3AF" />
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
                                <Text style={styles.defaultPillText}>Default</Text>
                              </View>
                            )}
                          </View>
                          <Text style={styles.addressPhone}>{addr.phone}</Text>
                          <Text style={styles.addressFull}>{addr.fullAddress}</Text>
                        </View>
                      </View>

                      <Pressable
                        onPress={() =>
                          showAlert({
                            title: 'Delete address?',
                            message: addr.name
                              ? `Remove "${addr.name}" from your saved addresses?`
                              : 'Remove this saved address?',
                            tone: 'danger',
                            icon: Trash2,
                            confirmLabel: 'Delete',
                            cancelLabel: 'Cancel',
                            onConfirm: () => handleDeleteAddress(addr._id),
                          })
                        }
                        disabled={deletingId === addr._id}
                        hitSlop={8}
                        style={styles.deleteBtn}
                        accessibilityLabel="Delete address"
                      >
                        {deletingId === addr._id ? (
                          <ActivityIndicator size="small" color="#EF4444" />
                        ) : (
                          <Trash2 size={16} color="#9CA3AF" />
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

        {/* ── My Orders ── */}
          <View style={styles.glassCard}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>My orders</Text>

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
                  <ShoppingBag size={28} color="#9CA3AF" />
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
                            {order.createdByAdmin && (
                              <View style={[styles.statusBadge, styles.adminOriginBadge]}>
                                <ShieldCheck size={11} color={BLUE} />
                                <Text style={[styles.statusText, styles.adminOriginText]}>
                                  Created by Admin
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
                          <ChevronRight size={16} color="#9CA3AF" />
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          </View>

        {/* ── Legal & Account Deletion ── */}
          <View style={styles.glassCard}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Legal & account</Text>
            </View>
            <View style={styles.sectionBody}>
              <Pressable
                onPress={() => navigation.navigate('Legal', { tab: 'privacy' })}
                accessibilityRole="button"
                style={({ pressed }) => [styles.legalRow, pressed && styles.pressed]}
              >
                <View style={styles.iconChipSm}>
                  <ShieldCheck size={14} color={BLUE} />
                </View>
                <Text style={styles.legalRowText}>Privacy Policy</Text>
                <ChevronRight size={16} color="#9CA3AF" />
              </Pressable>

              <Pressable
                onPress={() => navigation.navigate('Legal', { tab: 'terms' })}
                accessibilityRole="button"
                style={({ pressed }) => [styles.legalRow, pressed && styles.pressed]}
              >
                <View style={styles.iconChipSm}>
                  <FileText size={14} color={BLUE} />
                </View>
                <Text style={styles.legalRowText}>Terms of Service</Text>
                <ChevronRight size={16} color="#9CA3AF" />
              </Pressable>

              <Pressable
                onPress={() => promptDeleteAccountViaWhatsApp({ user, showAlert })}
                accessibilityRole="button"
                accessibilityLabel="Delete account request via WhatsApp"
                style={({ pressed }) => [styles.deleteAccountBtn, pressed && styles.pressed]}
              >
                <WhatsAppIcon size={16} color="#B91C1C" />
                <Text style={styles.deleteAccountBtnText}>
                  Delete Account Request via WhatsApp
                </Text>
              </Pressable>
            </View>
          </View>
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

const row = { flexDirection: 'row', alignItems: 'center' };
const button = { ...row, justifyContent: 'center', gap: 6, minHeight: 44, paddingHorizontal: 20, borderRadius: 999 };
const box = { borderRadius: 12, backgroundColor: '#F8FAFC' };

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  scrollOuter: { flexGrow: 1 },
  scrollContent: { flex: 1, padding: 16, gap: 12 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.55 },

  guestWrap: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  guestCard: { alignItems: 'center', gap: 14, width: '100%', maxWidth: 360 },
  guestText: { fontSize: 14, color: '#6B7280', textAlign: 'center' },
  guestLegalRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4 },
  guestLegalLink: { fontSize: 12, fontWeight: '600', color: BLUE },
  guestLegalDot: { fontSize: 12, color: '#9CA3AF' },

  glassCard: { borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#EEF2F7' },
  cardBody: { padding: 16, gap: 12 },

  identity: { ...row, gap: 12 },
  avatarBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: BLUE,
    borderWidth: 2,
    borderColor: BLUE,
  },
  avatarAdmin: { backgroundColor: PURPLE, borderColor: PURPLE },
  avatarImg: { width: '100%', height: '100%' },
  initial: { fontSize: 24, fontWeight: '700', color: '#FFFFFF' },
  cameraBtn: {
    position: 'absolute',
    right: -4,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EEF2F7',
  },
  username: { fontSize: 20, fontWeight: '800', color: '#111827', letterSpacing: -0.3, textTransform: 'capitalize' },
  subText: { marginTop: 2, fontSize: 12, color: '#6B7280' },
  adminRow: { ...row, gap: 10, minHeight: 46, paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#FAF5FF' },
  adminText: { flex: 1, fontSize: 14, fontWeight: '600', color: PURPLE },
  adminBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DC2626',
  },
  adminBadgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },

  feedbackTile: { ...row, ...box, gap: 8, padding: 12 },
  feedbackText: { flex: 1, fontSize: 13, fontWeight: '500' },

  infoGrid: { gap: 8 },
  tile: { ...box, padding: 12 },
  tileHeader: { ...row, gap: 8, marginBottom: 4 },
  tileLabel: { fontSize: 12, color: '#6B7280' },
  tileValue: { fontSize: 14, fontWeight: '600', color: '#111827' },
  iconChipSm: { width: 16, alignItems: 'center' },
  iconChipLg: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EFF6FF' },

  input: {
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    fontSize: 14,
    color: '#111827',
  },
  inputError: { borderColor: '#DC2626' },
  textArea: { minHeight: 80 },
  hintText: { fontSize: 12, marginTop: 4 },

  editActions: { flexDirection: 'row', gap: 10 },
  cancelBtn: { ...button, backgroundColor: '#F1F5F9' },
  cancelText: { fontSize: 14, fontWeight: '700', color: '#374151' },

  passwordToggleWrap: {},
  passwordToggleBtn: { ...row, gap: 10, minHeight: 44, paddingHorizontal: 4 },
  passwordToggleText: { fontSize: 14, fontWeight: '600', color: '#374151' },
  formTile: { marginTop: 4, gap: 10 },
  formTitleRow: { ...row, gap: 6 },
  formTitle: { fontSize: 13, fontWeight: '700', color: '#111827' },
  passwordField: { justifyContent: 'center' },
  passwordInput: { paddingRight: 40 },
  eyeBtn: { position: 'absolute', right: 12 },

  inlineError: { ...row, gap: 8, padding: 12, borderRadius: 12, backgroundColor: '#FEF2F2' },
  inlineErrorText: { flex: 1, fontSize: 13, color: '#DC2626' },

  primaryBtn: { ...button, backgroundColor: BLUE },
  primaryBtnSm: { ...button, backgroundColor: BLUE },
  primaryBtnFull: { ...button, backgroundColor: BLUE },
  primaryBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  secondaryBtn: { ...row, gap: 6, minHeight: 36, paddingHorizontal: 14, borderRadius: 999, backgroundColor: '#EFF6FF' },
  secondaryBtnText: { fontSize: 13, fontWeight: '700', color: BLUE },

  sectionHeader: { ...row, justifyContent: 'space-between', gap: 12, paddingHorizontal: 16, paddingTop: 14 },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: '#111827', letterSpacing: -0.3 },
  sectionBody: { padding: 16, paddingTop: 12, gap: 12 },

  checkboxRow: { ...row, gap: 8, minHeight: 36, alignSelf: 'flex-start' },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#D1D5DB',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: BLUE, borderColor: BLUE },
  checkboxLabel: { fontSize: 13, color: '#374151' },

  listGap: { gap: 8 },
  skeletonRow: { height: 72, borderRadius: 12 },
  emptyBox: { alignItems: 'center', paddingVertical: 20, gap: 8 },
  emptyTitle: { fontSize: 13, color: '#6B7280' },
  emptyAction: { fontSize: 13, fontWeight: '700', color: BLUE },

  addressCard: { ...box, flexDirection: 'row', gap: 10, padding: 12, borderWidth: 1, borderColor: 'transparent' },
  addressCardDefault: { borderColor: '#BFDBFE', backgroundColor: '#EFF6FF' },
  addressLeft: { flex: 1, flexDirection: 'row', gap: 10 },
  addressNameRow: { ...row, flexWrap: 'wrap', gap: 8 },
  addressName: { fontSize: 14, fontWeight: '700', color: '#111827' },
  defaultPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: BLUE },
  defaultPillText: { fontSize: 10, fontWeight: '700', color: '#FFFFFF' },
  addressPhone: { marginTop: 2, fontSize: 12, color: '#6B7280' },
  addressFull: { marginTop: 4, fontSize: 12, lineHeight: 18, color: '#374151' },
  deleteBtn: { padding: 6 },
  limitNote: { fontSize: 12, textAlign: 'center', color: '#6B7280' },

  orderCount: { fontSize: 12, color: '#6B7280' },
  orderCard: { ...box, ...row, gap: 12, padding: 12 },
  orderPressed: { backgroundColor: '#EFF6FF' },
  orderTopRow: { ...row, flexWrap: 'wrap', gap: 6 },
  orderNum: { fontSize: 14, fontWeight: '700', color: '#111827' },
  statusBadge: { ...row, gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  statusText: { fontSize: 11, fontWeight: '700' },
  adminOriginBadge: { backgroundColor: '#EFF6FF' },
  adminOriginText: { color: BLUE },
  orderMetaRow: { ...row, flexWrap: 'wrap', gap: 6, marginTop: 6 },
  orderMeta: { fontSize: 12, color: '#6B7280' },
  orderRight: { ...row, gap: 6 },
  orderTotal: { fontSize: 14, fontWeight: '800', color: '#111827' },

  legalRow: {
    ...box,
    ...row,
    gap: 10,
    minHeight: 46,
    paddingHorizontal: 12,
  },
  legalRowText: { flex: 1, fontSize: 14, fontWeight: '600', color: '#111827' },
  deleteAccountBtn: {
    ...button,
    gap: 8,
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  deleteAccountBtnText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#B91C1C',
    textAlign: 'center',
  },
});