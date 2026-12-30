// src/screens/RegisterScreen.jsx
// Restyled to the Skool Box mobile UI style guide. Flow and API calls unchanged.
import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { getAuth, signInWithPhoneNumber, signOut } from '@react-native-firebase/auth';
import { launchImageLibrary } from 'react-native-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Lock,
  MapPin,
  Phone,
  User,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import { useAuth } from '@/context/AuthContext';
import storage from '@/utils/storage';
import Reveal from '@/components/Reveal';
import {
  AuthHero,
  C,
  ErrorBox,
  Field,
  LinkText,
  OtpBoxes,
  PrimaryButton,
  StepBar,
} from '@/components/AuthKit';

const STEPS = ['Mobile', 'OTP', 'Details'];
const STEP_COPY = {
  mobile: ['Create account', 'Verify your mobile number to get started.'],
  otp: ['Enter the code', 'We sent a 6-digit code by SMS.'],
  details: ['Set up your profile', 'Almost done. Pick a username and password.'],
};
const RESEND_SECONDS = 30;

const formatFirebaseError = (err, fallback) => {
  const code = err?.code || '';
  const msg = String(err?.message || '');
  if (msg.includes("No Firebase App '[DEFAULT]'") || code === 'app/no-app') {
    return 'Firebase is not configured yet. Add google-services.json to android/app/ and rebuild the app.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Wait a few minutes and try again.';
  }
  if (code === 'auth/invalid-verification-code') {
    return 'That code is incorrect. Check it and try again.';
  }
  if (code === 'auth/code-expired') {
    return 'That code has expired. Request a new one.';
  }
  return getErrorMessage(err, fallback);
};

export default function RegisterScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { login, user } = useAuth();
  const usernameRef = useRef(null);
  const passwordRef = useRef(null);

  const [step, setStep] = useState('mobile');
  const [mobileNumber, setMobileNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const [confirmationResult, setConfirmationResult] = useState(null);
  const [firebaseToken, setFirebaseToken] = useState('');
  const [formData, setFormData] = useState({ username: '', password: '' });
  const [address, setAddress] = useState({ street: '', city: '', state: '', pincode: '' });
  const [showAddress, setShowAddress] = useState(false);
  const [avatar, setAvatar] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isDuplicateError, setIsDuplicateError] = useState(false);

  const isMobileValid = /^[0-9]{10}$/.test(mobileNumber);
  const stepIndex = { mobile: 0, otp: 1, details: 2 }[step];
  const passwordOk = formData.password.length >= 6;
  const detailsReady = formData.username.trim().length > 0 && passwordOk;
  const [title, subtitle] = STEP_COPY[step];

  useEffect(() => {
    if (user) {
      navigation.replace('Home');
    }
  }, [user, navigation]);

  // Resend countdown
  useEffect(() => {
    if (step !== 'otp' || resendIn <= 0) return undefined;
    const t = setTimeout(() => setResendIn(s => s - 1), 1000);
    return () => clearTimeout(t);
  }, [step, resendIn]);

  // Verify as soon as the sixth digit is entered
  useEffect(() => {
    if (step === 'otp' && otp.length === 6 && !loading) handleVerifyOTP();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otp]);

  const handleSendOTP = async () => {
    if (!isMobileValid) {
      setError('Enter a valid 10-digit mobile number.');
      return;
    }
    setLoading(true);
    setError('');
    setIsDuplicateError(false);
    try {
      const confirmation = await signInWithPhoneNumber(getAuth(), `+91${mobileNumber}`);
      setConfirmationResult(confirmation);
      setOtp('');
      setResendIn(RESEND_SECONDS);
      setStep('otp');
    } catch (err) {
      setError(formatFirebaseError(err, "Couldn't send the code. Try again."));
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (otp.length !== 6) {
      setError('Enter the 6-digit code.');
      return;
    }
    if (!confirmationResult) {
      setError('Request a new code first.');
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
        setError(formatFirebaseError(err, "That code didn't work. Try again."));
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
        setError(res.errorMessage || "Couldn't select that image.");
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
      setError(getErrorMessage(err, "Couldn't open your photo library."));
    }
  };

  const handleRegister = async () => {
    if (!formData.username.trim()) {
      setError('Username is required.');
      return;
    }
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (!firebaseToken) {
      setError('Your session expired. Verify your mobile number again.');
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

      // Backend /register returns the user without tokens; log in immediately if tokens aren't included.
      let authData = res.data?.data;
      if (!authData?.accessToken || !authData?.refreshToken || !authData?.user) {
        const loginRes = await API.post(
          '/api/v1/users/login',
          { loginId: formData.username.trim(), password: formData.password },
          { _skipAuthRedirect: true },
        );
        authData = loginRes.data?.data;
      }

      await login(authData);
      await storage.saveLoginCredentials(formData.username.trim(), formData.password);

      // Save optional delivery address via /addresses so its schema matches { name, phone, fullAddress, isDefault }.
      const addressParts = [
        address.street.trim(),
        address.city.trim(),
        address.state.trim(),
        address.pincode.trim(),
      ].filter(Boolean);
      if (addressParts.length > 0) {
        try {
          await API.post('/api/v1/users/addresses', {
            name: formData.username.trim(),
            phone: mobileNumber,
            fullAddress: addressParts.join(', '),
            isDefault: true,
          });
        } catch {
          // non-blocking: user is already registered and logged in
        }
      }

      navigation.replace('Home');
    } catch (err) {
      const msg = err?.response?.data?.message || '';
      if (msg === 'Username already exists') {
        setError('That username is taken. Choose another.');
      } else if (msg === 'Mobile number already exists') {
        setIsDuplicateError(true);
        setError('This mobile number is already registered.');
      } else {
        setError(getErrorMessage(err, "Couldn't create your account. Try again."));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleBackToMobile = () => {
    setStep('mobile');
    setOtp('');
    setResendIn(0);
    setConfirmationResult(null);
    setFirebaseToken('');
    setError('');
    setIsDuplicateError(false);
  };

  return (
    <KeyboardAvoidingView style={styles.flex1} behavior="padding">
      <View style={styles.page}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingTop: 12 + insets.top, paddingBottom: 24 + insets.bottom },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Reveal>
            <AuthHero
              before="Everything for school, in "
              highlight="one box"
              subtitle="Create an account to start shopping."
              onBrandPress={() => navigation.navigate('Home')}
            />
          </Reveal>

          <View style={styles.formCard}>
            <View style={styles.headerBlock}>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.subtitle}>{subtitle}</Text>
            </View>

            <StepBar index={stepIndex} labels={STEPS} />

            <ErrorBox message={error}>
              {isDuplicateError && (
                <View style={{ marginTop: 4, alignSelf: 'flex-start' }}>
                  <LinkText onPress={() => navigation.navigate('Login')}>Log in instead</LinkText>
                </View>
              )}
            </ErrorBox>

            {/* ── Step 1: mobile ── */}
            {step === 'mobile' && (
              <View style={styles.stepBody}>
                <Field
                  label="Mobile number"
                  icon={Phone}
                  prefix="+91"
                  value={mobileNumber}
                  onChangeText={val => {
                    setMobileNumber(val.replace(/\D/g, '').slice(0, 10));
                    setError('');
                    setIsDuplicateError(false);
                  }}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                  maxLength={10}
                  placeholder="10-digit number"
                  returnKeyType="done"
                  onSubmitEditing={handleSendOTP}
                  helper={
                    mobileNumber.length === 0
                      ? undefined
                      : isMobileValid
                        ? 'Looks good'
                        : `${10 - mobileNumber.length} digits to go`
                  }
                  helperTone={isMobileValid ? 'success' : undefined}
                />

                <PrimaryButton
                  label="Send code"
                  onPress={handleSendOTP}
                  disabled={!isMobileValid}
                  loading={loading}
                />
              </View>
            )}

            {/* ── Step 2: OTP ── */}
            {step === 'otp' && (
              <View style={styles.stepBody}>
                <Text style={styles.otpHint}>
                  Sent to <Text style={styles.otpHintBold}>+91 {mobileNumber}</Text>
                </Text>

                <OtpBoxes value={otp} onChange={val => { setOtp(val); setError(''); }} hasError={!!error} />

                <PrimaryButton
                  label="Verify code"
                  onPress={handleVerifyOTP}
                  disabled={otp.length !== 6}
                  loading={loading}
                />

                <View style={styles.otpActions}>
                  <Pressable
                    onPress={handleBackToMobile}
                    accessibilityRole="button"
                    hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
                    style={({ pressed }) => [styles.changeRow, pressed && styles.linkPressed]}
                  >
                    <ArrowLeft size={14} color={C.textSecondary} strokeWidth={1.9} />
                    <Text style={styles.changeNum}>Change number</Text>
                  </Pressable>

                  <LinkText onPress={handleSendOTP} disabled={loading || resendIn > 0}>
                    {resendIn > 0 ? `Resend in ${resendIn}s` : 'Resend code'}
                  </LinkText>
                </View>
              </View>
            )}

            {/* ── Step 3: details ── */}
            {step === 'details' && (
              <View style={styles.stepBody}>
                <View style={styles.verifiedRow}>
                  <CheckCircle2 size={16} color={C.success} strokeWidth={1.9} />
                  <Text style={styles.verifiedNum}>+91 {mobileNumber}</Text>
                  <Text style={styles.verifiedTag}>Verified</Text>
                </View>

                <Pressable
                  onPress={handleAvatarPress}
                  accessibilityRole="button"
                  accessibilityLabel="Choose a profile photo"
                  style={({ pressed }) => [styles.avatarRow, pressed && styles.pressed]}
                >
                  <View style={styles.avatarCircle}>
                    {avatarPreview ? (
                      <Image source={{ uri: avatarPreview }} style={styles.avatarImg} />
                    ) : (
                      <Camera size={20} color={C.faint} strokeWidth={1.9} />
                    )}
                  </View>
                  <View style={styles.flex1}>
                    <Text style={styles.avatarTitle}>Profile photo</Text>
                    <Text style={styles.avatarSub}>Optional. JPG or PNG.</Text>
                  </View>
                  <Text style={styles.avatarAction}>{avatarPreview ? 'Change' : 'Choose'}</Text>
                </Pressable>

                <Field
                  label="Username"
                  icon={User}
                  inputRef={usernameRef}
                  value={formData.username}
                  onChangeText={val => {
                    setFormData(prev => ({ ...prev, username: val }));
                    setError('');
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="username-new"
                  textContentType="username"
                  importantForAutofill="yes"
                  placeholder="Choose a username"
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => passwordRef.current?.focus()}
                />

                <Field
                  label="Password"
                  icon={Lock}
                  inputRef={passwordRef}
                  value={formData.password}
                  onChangeText={val => {
                    setFormData(prev => ({ ...prev, password: val }));
                    setError('');
                  }}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoComplete="password-new"
                  textContentType="newPassword"
                  importantForAutofill="yes"
                  placeholder="At least 6 characters"
                  returnKeyType={showAddress ? 'next' : 'done'}
                  onSubmitEditing={() => {
                    if (!showAddress && detailsReady) handleRegister();
                  }}
                  helper={
                    formData.password.length === 0
                      ? undefined
                      : passwordOk
                        ? 'Strong enough'
                        : `${6 - formData.password.length} more characters`
                  }
                  helperTone={passwordOk ? 'success' : undefined}
                  right={
                    <Pressable
                      onPress={() => setShowPassword(s => !s)}
                      hitSlop={12}
                      accessibilityRole="button"
                      accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <EyeOff size={18} color={C.muted} strokeWidth={1.9} />
                      ) : (
                        <Eye size={18} color={C.muted} strokeWidth={1.9} />
                      )}
                    </Pressable>
                  }
                />

                {/* Optional address, collapsed by default */}
                <View style={styles.addressCard}>
                  <Pressable
                    onPress={() => setShowAddress(s => !s)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: showAddress }}
                    style={({ pressed }) => [styles.addressToggle, pressed && styles.linkPressed]}
                  >
                    <View style={styles.addressIcon}>
                      <MapPin size={15} color={C.primary} strokeWidth={1.9} />
                    </View>
                    <View style={styles.flex1}>
                      <Text style={styles.addressTitle}>Delivery address</Text>
                      <Text style={styles.addressSub}>Optional. Add it now to check out faster.</Text>
                    </View>
                    {showAddress ? (
                      <ChevronUp size={18} color={C.faint} strokeWidth={1.9} />
                    ) : (
                      <ChevronDown size={18} color={C.faint} strokeWidth={1.9} />
                    )}
                  </Pressable>

                  {showAddress && (
                    <View style={styles.addressFields}>
                      <Field
                        placeholder="Street, house no., locality"
                        value={address.street}
                        onChangeText={val => setAddress(prev => ({ ...prev, street: val }))}
                      />
                      <View style={styles.addrGrid}>
                        <View style={styles.flex1}>
                          <Field
                            placeholder="City"
                            value={address.city}
                            onChangeText={val => setAddress(prev => ({ ...prev, city: val }))}
                          />
                        </View>
                        <View style={styles.flex1}>
                          <Field
                            placeholder="State"
                            value={address.state}
                            onChangeText={val => setAddress(prev => ({ ...prev, state: val }))}
                          />
                        </View>
                      </View>
                      <Field
                        placeholder="Pincode"
                        value={address.pincode}
                        onChangeText={val =>
                          setAddress(prev => ({
                            ...prev,
                            pincode: val.replace(/\D/g, '').slice(0, 6),
                          }))
                        }
                        keyboardType="number-pad"
                        maxLength={6}
                      />
                    </View>
                  )}
                </View>

                <PrimaryButton
                  label="Create account"
                  onPress={handleRegister}
                  disabled={!detailsReady}
                  loading={loading}
                />

                <Text style={styles.consentText}>
                  By creating an account, you agree to our{' '}
                  <Text
                    onPress={() => navigation.navigate('Legal', { tab: 'terms' })}
                    style={styles.consentLink}
                  >
                    Terms of Service
                  </Text>{' '}
                  and{' '}
                  <Text
                    onPress={() => navigation.navigate('Legal', { tab: 'privacy' })}
                    style={styles.consentLink}
                  >
                    Privacy Policy
                  </Text>
                  .
                </Text>
              </View>
            )}
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Already have an account?</Text>
            <LinkText onPress={() => navigation.navigate('Login')}>Log in</LinkText>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  page: { flex: 1, backgroundColor: C.background },
  scrollContent: { flexGrow: 1, paddingHorizontal: 16, gap: 16 },
  formCard: {
    gap: 20,
    padding: 16,
    borderRadius: 20,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },

  headerBlock: { gap: 2 },
  title: { fontSize: 20, fontWeight: '800', color: C.text, letterSpacing: -0.3 },
  subtitle: { fontSize: 13, lineHeight: 18, color: C.muted },

  stepBody: { gap: 16 },

  /* OTP */
  otpHint: { fontSize: 13, color: C.muted },
  otpHintBold: { fontWeight: '700', color: C.textStrong },
  otpActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  changeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  changeNum: { fontSize: 13, fontWeight: '700', color: C.textSecondary },

  /* Verified chip */
  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: C.successSoft,
  },
  verifiedNum: { fontSize: 13, fontWeight: '700', color: C.success },
  verifiedTag: { marginLeft: 'auto', fontSize: 11, fontWeight: '700', color: C.success },

  /* Avatar */
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface,
  },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: C.fill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImg: { width: '100%', height: '100%' },
  avatarTitle: { fontSize: 13, fontWeight: '600', color: C.textStrong },
  avatarSub: { fontSize: 12, color: C.muted, marginTop: 1 },
  avatarAction: { fontSize: 13, fontWeight: '700', color: C.primary, paddingHorizontal: 6 },

  /* Address */
  addressCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.surface,
    overflow: 'hidden',
  },
  addressToggle: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
  },
  addressIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: C.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addressTitle: { fontSize: 14, fontWeight: '600', color: C.textStrong },
  addressSub: { fontSize: 12, color: C.muted, marginTop: 1 },
  addressFields: {
    gap: 12,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  addrGrid: { flexDirection: 'row', gap: 8 },

  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  footerText: { fontSize: 13, color: C.muted },
  consentText: { fontSize: 11, lineHeight: 16, color: C.muted, textAlign: 'center' },
  consentLink: { color: C.primary, fontWeight: '700' },

  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  linkPressed: { opacity: 0.6 },
});