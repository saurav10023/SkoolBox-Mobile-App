// src/screens/RegisterScreen.jsx  (port of web Register.jsx)
import React, { useEffect, useState } from 'react';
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
import { getAuth, signInWithPhoneNumber, signOut } from '@react-native-firebase/auth';
import { launchImageLibrary } from 'react-native-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  MapPin,
  Sparkles,
  User,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import { useAuth } from '@/context/AuthContext';

const logo = require('@/images/logo.webp');
const BLUE = '#2563EB';
const BLUE_DARK = '#1D4ED8';
const GREEN = '#16A34A';

const STEPS = ['Mobile', 'OTP', 'Details'];

const formatFirebaseError = (err, fallback) => {
  const code = err?.code || '';
  const msg = String(err?.message || '');
  if (msg.includes("No Firebase App '[DEFAULT]'") || code === 'app/no-app') {
    return 'Firebase is not configured yet. Add google-services.json to android/app/ and rebuild the app.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a few minutes and try again.';
  }
  if (code === 'auth/invalid-verification-code') {
    return 'Invalid OTP. Please check the code and try again.';
  }
  if (code === 'auth/code-expired') {
    return 'OTP expired. Please resend a new OTP.';
  }
  return getErrorMessage(err, fallback);
};

export default function RegisterScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { login, user } = useAuth();

  const [step, setStep] = useState('mobile');
  const [mobileNumber, setMobileNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [confirmationResult, setConfirmationResult] = useState(null);
  const [firebaseToken, setFirebaseToken] = useState('');
  const [formData, setFormData] = useState({ username: '', password: '' });
  const [address, setAddress] = useState({ street: '', city: '', state: '', pincode: '' });
  const [avatar, setAvatar] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isDuplicateError, setIsDuplicateError] = useState(false);

  const isMobileValid = /^[0-9]{10}$/.test(mobileNumber);
  const stepIndex = { mobile: 0, otp: 1, details: 2 }[step];

  useEffect(() => {
    if (user) {
      navigation.replace('Home');
    }
  }, [user, navigation]);

  const handleSendOTP = async () => {
    if (!isMobileValid) {
      setError('Enter a valid 10-digit mobile number');
      return;
    }
    setLoading(true);
    setError('');
    setIsDuplicateError(false);
    try {
      const confirmation = await signInWithPhoneNumber(getAuth(), `+91${mobileNumber}`);
      setConfirmationResult(confirmation);
      setStep('otp');
    } catch (err) {
      setError(formatFirebaseError(err, 'Failed to send OTP.'));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (otp.length !== 6) {
      setError('Enter the 6-digit OTP');
      return;
    }
    if (!confirmationResult) {
      setError('Please request a new OTP first.');
      setStep('mobile');
      return;
    }
    setLoading(true);
    setError('');
    setIsDuplicateError(false);
    try {
      const userCred = await confirmationResult.confirm(otp);
      const idToken = await userCred.user.getIdToken();
      setFirebaseToken(idToken);
      await API.post(
        '/api/v1/users/verify-mobile',
        {},
        { headers: { Authorization: `Bearer ${idToken}` } },
      );
      setStep('details');
    } catch (err) {
      const msg = err?.response?.data?.message || '';
      if (msg === 'Mobile number already registered') {
        setIsDuplicateError(true);
        setError('This mobile number is already registered.');
      } else {
        setError(formatFirebaseError(err, 'Invalid OTP. Try again.'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAvatarPress = async () => {
    try {
      const res = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        quality: 0.85,
      });
      if (res.didCancel) return;
      if (res.errorCode) {
        setError(res.errorMessage || 'Could not select image.');
        return;
      }
      const asset = res.assets?.[0];
      if (asset?.uri) {
        setAvatar({
          uri: asset.uri,
          type: asset.type || 'image/jpeg',
          name: asset.fileName || 'avatar.jpg',
        });
        setAvatarPreview(asset.uri);
        setError('');
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to open photo library.'));
    }
  };

  const handleRegister = async () => {
    if (!formData.username.trim()) {
      setError('Username is required');
      return;
    }
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (!firebaseToken) {
      setError('Session expired. Please verify your mobile number again.');
      setStep('mobile');
      return;
    }

    setLoading(true);
    setError('');
    setIsDuplicateError(false);
    try {
      const data = new FormData();
      data.append('username', formData.username.trim());
      data.append('password', formData.password);

      const hasAddress = Object.values(address).some(v => v.trim() !== '');
      if (hasAddress) {
        const cleanAddress = {};
        if (address.street.trim()) cleanAddress.street = address.street.trim();
        if (address.city.trim()) cleanAddress.city = address.city.trim();
        if (address.state.trim()) cleanAddress.state = address.state.trim();
        if (address.pincode.trim()) cleanAddress.pincode = address.pincode.trim();
        data.append('address', JSON.stringify(cleanAddress));
      }

      if (avatar?.uri) {
        data.append('avatar', {
          uri: avatar.uri,
          type: avatar.type || 'image/jpeg',
          name: avatar.name || 'avatar.jpg',
        });
      }

      const res = await API.post('/api/v1/users/register', data, {
        headers: {
          'Content-Type': 'multipart/form-data',
          Authorization: `Bearer ${firebaseToken}`,
        },
      });
      try {
        await signOut(getAuth());
      } catch {
        // non-blocking
      }
      await login(res.data.data);
      navigation.replace('Home');
    } catch (err) {
      const msg = err?.response?.data?.message || '';
      if (msg === 'Username already exists') {
        setError('Username already taken. Choose another.');
      } else if (msg === 'Mobile number already exists') {
        setIsDuplicateError(true);
        setError('This mobile number is already registered.');
      } else {
        setError(getErrorMessage(err, 'Registration failed.'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBackToMobile = () => {
    setStep('mobile');
    setOtp('');
    setConfirmationResult(null);
    setFirebaseToken('');
    setError('');
    setIsDuplicateError(false);
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex1}
      behavior="padding"
    >
      <View style={styles.page}>
        <View style={[styles.blob, styles.blob1]} />
        <View style={[styles.blob, styles.blob2]} />

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: 20 + insets.bottom },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            {/* Brand Header */}
            <Pressable onPress={() => navigation.navigate('Home')} style={styles.logoRow}>
              <View style={styles.logoChip}>
                <Image source={logo} style={styles.logoImg} resizeMode="contain" />
              </View>
              <View>
                <Text style={styles.brandName}>Skool Box</Text>
                <Text style={styles.brandSub}>STORE</Text>
              </View>
            </Pressable>

            <View style={styles.formStack}>
              <View style={styles.headerBlock}>
                <View style={styles.pill}>
                  <Sparkles size={12} color={BLUE} />
                  <Text style={styles.pillText}>New here? Welcome aboard</Text>
                </View>
                <Text style={styles.title}>Create account</Text>
                <Text style={styles.subtitle}>Verify your mobile number to get started</Text>
              </View>

              {/* Step Indicator */}
              <View style={styles.stepsRow}>
                {STEPS.map((label, i) => {
                  const done = i < stepIndex;
                  const active = i === stepIndex;
                  return (
                    <View key={label} style={styles.stepItem}>
                      <View
                        style={[
                          styles.stepCircle,
                          done
                            ? styles.stepCircleDone
                            : active
                              ? styles.stepCircleActive
                              : styles.stepCircleIdle,
                        ]}
                      >
                        <Text
                          style={[
                            styles.stepNum,
                            { color: done ? '#fff' : active ? BLUE : '#9CA3AF' },
                          ]}
                        >
                          {done ? '✓' : i + 1}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.stepLabel,
                          { color: active ? '#111827' : done ? BLUE : '#9CA3AF' },
                        ]}
                      >
                        {label}
                      </Text>
                      {i < 2 && (
                        <View
                          style={[
                            styles.stepLine,
                            { backgroundColor: done ? BLUE : '#E5E7EB' },
                          ]}
                        />
                      )}
                    </View>
                  );
                })}
              </View>

              {/* Error Alert */}
              {error ? (
                <View style={styles.errorAlert}>
                  <View style={styles.errorDot} />
                  <View style={styles.flex1}>
                    <Text style={styles.errorText}>{error}</Text>
                    {isDuplicateError && (
                      <Pressable onPress={() => navigation.navigate('Login')} hitSlop={6}>
                        <Text style={styles.duplicateLink}>Sign in here</Text>
                      </Pressable>
                    )}
                  </View>
                </View>
              ) : null}

              {/* Step 1: Mobile */}
              {step === 'mobile' && (
                <View style={styles.stepBody}>
                  <Text style={styles.label}>Mobile Number</Text>
                  <View style={styles.phoneInputWrap}>
                    <Text style={styles.prefix}>+91</Text>
                    <TextInput
                      style={styles.phoneInput}
                      value={mobileNumber}
                      onChangeText={val => {
                        setMobileNumber(val.replace(/\D/g, '').slice(0, 10));
                        setError('');
                        setIsDuplicateError(false);
                      }}
                      keyboardType="phone-pad"
                      maxLength={10}
                      placeholder="10-digit mobile number"
                      placeholderTextColor="#9CA3AF"
                      returnKeyType="done"
                      onSubmitEditing={handleSendOTP}
                    />
                  </View>
                  {mobileNumber.length > 0 && (
                    <Text style={[styles.hint, { color: isMobileValid ? GREEN : '#EF4444' }]}>
                      {isMobileValid
                        ? '✓ Valid number'
                        : `${10 - mobileNumber.length} digits remaining`}
                    </Text>
                  )}

                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryBtnFull,
                      (!isMobileValid || loading) && styles.btnDisabled,
                      pressed && styles.pressed,
                    ]}
                    onPress={handleSendOTP}
                    disabled={!isMobileValid || loading}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <>
                        <Text style={styles.primaryBtnText}>Send OTP</Text>
                        <ArrowRight size={16} color="#fff" />
                      </>
                    )}
                  </Pressable>
                </View>
              )}

              {/* Step 2: OTP */}
              {step === 'otp' && (
                <View style={styles.stepBody}>
                  <Text style={styles.otpHint}>
                    OTP sent to <Text style={styles.otpHintBold}>+91 {mobileNumber}</Text>
                  </Text>

                  <TextInput
                    style={styles.otpInput}
                    value={otp}
                    onChangeText={val => {
                      setOtp(val.replace(/\D/g, '').slice(0, 6));
                      setError('');
                    }}
                    keyboardType="number-pad"
                    maxLength={6}
                    placeholder="• • • • • •"
                    placeholderTextColor="#9CA3AF"
                    returnKeyType="done"
                    onSubmitEditing={handleVerifyOTP}
                  />

                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryBtnFull,
                      (otp.length !== 6 || loading) && styles.btnDisabled,
                      pressed && styles.pressed,
                    ]}
                    onPress={handleVerifyOTP}
                    disabled={otp.length !== 6 || loading}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <>
                        <Text style={styles.primaryBtnText}>Verify OTP</Text>
                        <ArrowRight size={16} color="#fff" />
                      </>
                    )}
                  </Pressable>

                  <View style={styles.otpActions}>
                    <Pressable onPress={handleBackToMobile} hitSlop={8}>
                      <Text style={styles.changeNum}>← Change number</Text>
                    </Pressable>
                    <Pressable onPress={handleSendOTP} disabled={loading} hitSlop={8}>
                      <Text style={styles.resendText}>Resend OTP</Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {/* Step 3: Details */}
              {step === 'details' && (
                <View style={styles.stepBody}>
                  <View style={styles.verifiedRow}>
                    <CheckCircle2 size={16} color={GREEN} />
                    <Text style={styles.verifiedNum}>+91 {mobileNumber}</Text>
                    <Text style={styles.verifiedTag}>Verified</Text>
                  </View>

                  {/* Avatar Row */}
                  <Pressable onPress={handleAvatarPress} style={styles.avatarRow}>
                    <View style={styles.avatarCircle}>
                      {avatarPreview ? (
                        <Image source={{ uri: avatarPreview }} style={styles.avatarImg} />
                      ) : (
                        <Camera size={20} color="#9CA3AF" />
                      )}
                    </View>
                    <View style={styles.flex1}>
                      <Text style={styles.avatarTitle}>Profile Photo</Text>
                      <Text style={styles.avatarSub}>Optional · JPG or PNG</Text>
                    </View>
                    <Text style={styles.avatarAction}>Choose</Text>
                  </Pressable>

                  {/* Username */}
                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>Username *</Text>
                    <View style={styles.inputWrap}>
                      <User size={16} color="#9CA3AF" />
                      <TextInput
                        style={styles.textInput}
                        value={formData.username}
                        onChangeText={val => {
                          setFormData(prev => ({ ...prev, username: val }));
                          setError('');
                        }}
                        autoCapitalize="none"
                        autoCorrect={false}
                        placeholder="Choose a username"
                        placeholderTextColor="#9CA3AF"
                        returnKeyType="next"
                      />
                    </View>
                  </View>

                  {/* Password */}
                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>Password *</Text>
                    <View style={styles.inputWrap}>
                      <Lock size={16} color="#9CA3AF" />
                      <TextInput
                        style={styles.textInput}
                        value={formData.password}
                        onChangeText={val => {
                          setFormData(prev => ({ ...prev, password: val }));
                          setError('');
                        }}
                        secureTextEntry={!showPassword}
                        autoCapitalize="none"
                        placeholder="Minimum 6 characters"
                        placeholderTextColor="#9CA3AF"
                        returnKeyType="next"
                      />
                      <Pressable onPress={() => setShowPassword(s => !s)} hitSlop={8}>
                        {showPassword ? (
                          <EyeOff size={16} color="#9CA3AF" />
                        ) : (
                          <Eye size={16} color="#9CA3AF" />
                        )}
                      </Pressable>
                    </View>
                  </View>

                  {/* Optional Delivery Address */}
                  <View style={styles.addressBox}>
                    <View style={styles.addressHeader}>
                      <MapPin size={13} color={BLUE} />
                      <Text style={styles.addressTitle}>Delivery Address</Text>
                      <Text style={styles.addressOpt}>(Optional)</Text>
                    </View>

                    <TextInput
                      style={styles.addrInput}
                      value={address.street}
                      onChangeText={val => setAddress(prev => ({ ...prev, street: val }))}
                      placeholder="Street / House No. / Locality"
                      placeholderTextColor="#9CA3AF"
                    />

                    <View style={styles.addrGrid}>
                      <TextInput
                        style={[styles.addrInput, styles.flex1]}
                        value={address.city}
                        onChangeText={val => setAddress(prev => ({ ...prev, city: val }))}
                        placeholder="City"
                        placeholderTextColor="#9CA3AF"
                      />
                      <TextInput
                        style={[styles.addrInput, styles.flex1]}
                        value={address.state}
                        onChangeText={val => setAddress(prev => ({ ...prev, state: val }))}
                        placeholder="State"
                        placeholderTextColor="#9CA3AF"
                      />
                    </View>

                    <TextInput
                      style={styles.addrInput}
                      value={address.pincode}
                      onChangeText={val =>
                        setAddress(prev => ({
                          ...prev,
                          pincode: val.replace(/\D/g, '').slice(0, 6),
                        }))
                      }
                      keyboardType="number-pad"
                      maxLength={6}
                      placeholder="Pincode (6 digits)"
                      placeholderTextColor="#9CA3AF"
                    />
                  </View>

                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryBtnFull,
                      loading && styles.btnDisabled,
                      pressed && styles.pressed,
                    ]}
                    onPress={handleRegister}
                    disabled={loading}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <>
                        <Text style={styles.primaryBtnText}>Create Account</Text>
                        <ArrowRight size={16} color="#fff" />
                      </>
                    )}
                  </Pressable>
                </View>
              )}

              {/* Footer link */}
              <View style={styles.footerRow}>
                <Text style={styles.footerText}>Already have an account? </Text>
                <Pressable onPress={() => navigation.navigate('Login')} hitSlop={8}>
                  <Text style={styles.footerLink}>Sign in</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  blob: { position: 'absolute', borderRadius: 999 },
  blob1: {
    width: 280,
    height: 280,
    top: -100,
    right: -80,
    backgroundColor: 'rgba(37,99,235,0.12)',
  },
  blob2: {
    width: 260,
    height: 260,
    bottom: -80,
    left: -80,
    backgroundColor: 'rgba(37,99,235,0.1)',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    borderRadius: 24,
    padding: 24,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: 1,
    borderColor: '#E5EDFB',
    shadowColor: BLUE,
    shadowOpacity: 0.14,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 4,
    gap: 20,
  },

  logoRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  logoChip: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    padding: 4,
  },
  logoImg: { width: '100%', height: '100%' },
  brandName: { fontSize: 16, fontWeight: '900', color: '#111827' },
  brandSub: { fontSize: 10, fontWeight: '500', color: BLUE, letterSpacing: 2 },

  formStack: { gap: 16 },
  headerBlock: { gap: 6 },
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  pillText: { fontSize: 12, fontWeight: '700', color: BLUE_DARK },
  title: { fontSize: 26, fontWeight: '900', color: '#111827' },
  subtitle: { fontSize: 13, color: '#6B7280' },

  stepsRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleDone: { backgroundColor: BLUE },
  stepCircleActive: {
    backgroundColor: '#EFF6FF',
    borderWidth: 2,
    borderColor: BLUE,
  },
  stepCircleIdle: { backgroundColor: '#F3F4F6' },
  stepNum: { fontSize: 11, fontWeight: '700' },
  stepLabel: { fontSize: 12, fontWeight: '600' },
  stepLine: { flex: 1, height: 1 },

  errorAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  errorDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#EF4444' },
  errorText: { fontSize: 13, fontWeight: '500', color: '#B91C1C' },
  duplicateLink: {
    marginTop: 4,
    fontSize: 12,
    fontWeight: '700',
    color: BLUE,
    textDecorationLine: 'underline',
  },

  stepBody: { gap: 12 },
  fieldGroup: { gap: 6 },
  label: { fontSize: 13, fontWeight: '700', color: '#374151' },

  phoneInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    backgroundColor: '#F8FAFF',
    overflow: 'hidden',
  },
  prefix: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
    backgroundColor: '#EFF6FF',
    borderRightWidth: 1,
    borderRightColor: '#DBEAFE',
  },
  phoneInput: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: '#1F2937',
  },
  hint: { fontSize: 12, marginLeft: 4 },

  otpHint: { fontSize: 13, color: '#6B7280' },
  otpHintBold: { fontWeight: '700', color: '#1F2937' },
  otpInput: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    backgroundColor: '#F8FAFF',
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 8,
    textAlign: 'center',
    color: '#1F2937',
  },
  otpActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  changeNum: { fontSize: 12, color: '#9CA3AF' },
  resendText: { fontSize: 12, fontWeight: '700', color: BLUE },

  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  verifiedNum: { fontSize: 13, fontWeight: '700', color: '#15803D' },
  verifiedTag: { marginLeft: 'auto', fontSize: 12, fontWeight: '600', color: GREEN },

  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    backgroundColor: '#F8FAFF',
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#BFDBFE',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarTitle: { fontSize: 13, fontWeight: '700', color: '#374151' },
  avatarSub: { fontSize: 11, color: '#9CA3AF' },
  avatarAction: { fontSize: 12, fontWeight: '700', color: BLUE, paddingHorizontal: 6 },

  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    backgroundColor: '#F8FAFF',
  },
  textInput: { flex: 1, paddingVertical: 11, fontSize: 14, color: '#1F2937' },

  addressBox: {
    gap: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(239,246,255,0.55)',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  addressHeader: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  addressTitle: { fontSize: 12, fontWeight: '700', color: '#374151' },
  addressOpt: { fontSize: 11, color: '#9CA3AF' },
  addrGrid: { flexDirection: 'row', gap: 8 },
  addrInput: {
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    backgroundColor: '#fff',
    fontSize: 13,
    color: '#1F2937',
  },

  primaryBtnFull: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: BLUE,
    width: '100%',
  },
  primaryBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },

  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 4,
  },
  footerText: { fontSize: 13, color: '#6B7280' },
  footerLink: { fontSize: 13, fontWeight: '700', color: BLUE },

  btnDisabled: { opacity: 0.5 },
  pressed: { opacity: 0.8 },
});
