// src/screens/ForgotPasswordScreen.jsx  (port of web ForgotPassword.jsx)
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  MessageCircle,
} from 'lucide-react-native';
import { getAuth, signInWithPhoneNumber, signOut } from '@react-native-firebase/auth';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import API, { getErrorMessage } from '@/api/axios';

const logo = require('@/images/logo.webp');
const SUPPORT_WHATSAPP = '917004335880';
const BLUE = '#2563EB';
const BLUE_DARK = '#1D4ED8';
const GREEN = '#16A34A';

const STEPS = ['Mobile', 'OTP', 'Reset'];

const WhatsAppHelp = ({ context = 'default', onPress }) => {
  const title =
    context === 'not-found'
      ? 'Number not registered?'
      : context === 'otp-issue'
        ? 'Not receiving OTP?'
        : 'Need help?';
  const body =
    context === 'not-found'
      ? 'Contact support if you think this number should have an account.'
      : context === 'otp-issue'
        ? "Contact our support team and we'll help you reset your password manually."
        : 'Our support team can help you reset your password via WhatsApp.';

  return (
    <View style={styles.waBanner}>
      <View style={styles.waIconChip}>
        <MessageCircle size={16} color="#fff" />
      </View>
      <View style={styles.flex1}>
        <Text style={styles.waTitle}>{title}</Text>
        <Text style={styles.waBody}>{body}</Text>
      </View>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.waChatBtn, pressed && styles.pressed]}
      >
        <MessageCircle size={12} color="#fff" />
        <Text style={styles.waChatText}>Chat</Text>
      </Pressable>
    </View>
  );
};

const formatFirebaseError = (err, fallback) => {
  const code = err?.code || '';
  const msg = String(err?.message || '');
  if (msg.includes("No Firebase App '[DEFAULT]'") || code === 'app/no-app') {
    return 'Firebase is not configured yet. Add google-services.json to android/app/ and rebuild the app.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a few minutes or contact support on WhatsApp.';
  }
  if (code === 'auth/invalid-verification-code') {
    return 'Invalid OTP. Please check the code and try again.';
  }
  if (code === 'auth/code-expired') {
    return 'OTP expired. Please resend a new OTP.';
  }
  return getErrorMessage(err, fallback);
};

export default function ForgotPasswordScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState('mobile');
  const [mobileNumber, setMobileNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [confirmationResult, setConfirmationResult] = useState(null);
  const [firebaseToken, setFirebaseToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isMobileValid = /^[0-9]{10}$/.test(mobileNumber);
  const stepIndex = { mobile: 0, otp: 1, reset: 2, done: 3 }[step];

  const openWhatsApp = async () => {
    const message = encodeURIComponent(
      `Hello, I need help resetting my password for my account registered with mobile number: +91 ${mobileNumber || '________'}. Please assist me.`,
    );
    try {
      await Linking.openURL(`https://wa.me/${SUPPORT_WHATSAPP}?text=${message}`);
    } catch {
      setError('Could not open WhatsApp.');
    }
  };

  const handleSendOTP = async () => {
    if (!isMobileValid) {
      setError('Enter a valid 10-digit mobile number');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const confirmation = await signInWithPhoneNumber(getAuth(), `+91${mobileNumber}`);
      setConfirmationResult(confirmation);
      setStep('otp');
    } catch (err) {
      setError(formatFirebaseError(err, 'Failed to send OTP. Contact support on WhatsApp below.'));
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
    try {
      const userCred = await confirmationResult.confirm(otp);
      const idToken = await userCred.user.getIdToken();
      setFirebaseToken(idToken);
      await API.post(
        '/api/v1/users/request-password-reset',
        {},
        { headers: { Authorization: `Bearer ${idToken}` } },
      );
      setStep('reset');
    } catch (err) {
      const message = err?.response?.data?.message || '';
      if (message === 'User not found') {
        setError('No account found with this mobile number.');
      } else {
        setError(formatFirebaseError(err, 'Invalid OTP. Try again.'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPass) {
      setError('Passwords do not match');
      return;
    }
    if (!firebaseToken) {
      setError('Session expired. Please verify your mobile number again.');
      setStep('mobile');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await API.post(
        '/api/v1/users/reset-password',
        { newPassword },
        { headers: { Authorization: `Bearer ${firebaseToken}` } },
      );
      setFirebaseToken('');
      setConfirmationResult(null);
      try {
        await signOut(getAuth());
      } catch {
        // non-blocking
      }
      setStep('done');
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to reset password. Try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    setOtp('');
    setError('');
    await handleSendOTP();
  };

  return (
    <KeyboardAvoidingView
      style={styles.page}
      behavior="padding"
    >
      <View style={[styles.blob, styles.blob1]} pointerEvents="none" />
      <View style={[styles.blob, styles.blob2]} pointerEvents="none" />

      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: 20 + insets.bottom },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          {/* Mobile logo */}
          <View style={styles.logoRow}>
            <View style={styles.logoChip}>
              <Image source={logo} style={styles.logoImg} resizeMode="contain" />
            </View>
            <View>
              <Text style={styles.brandName}>Skool Box</Text>
              <Text style={styles.brandSub}>STORE</Text>
            </View>
          </View>

          {step === 'done' ? (
            <View style={styles.doneBox}>
              <View style={styles.doneIcon}>
                <CheckCircle2 size={32} color="#fff" />
              </View>
              <Text style={styles.doneTitle}>Password Reset!</Text>
              <Text style={styles.doneSub}>
                You can now log in with your new password.
              </Text>
              <Pressable
                onPress={() => navigation.navigate('Login')}
                style={({ pressed }) => [styles.primaryBtnFull, pressed && styles.pressed]}
              >
                <Text style={styles.primaryBtnText}>Go to Login</Text>
                <ArrowRight size={15} color="#fff" />
              </Pressable>
            </View>
          ) : (
            <View style={styles.formStack}>
              <View style={styles.headerBlock}>
                <View style={styles.pill}>
                  <View style={styles.pillDot} />
                  <Text style={styles.pillText}>Reset password</Text>
                </View>
                <Text style={styles.title}>Reset Password</Text>
                <Text style={styles.subtitle}>
                  {step === 'mobile' && 'Enter the mobile number linked to your account'}
                  {step === 'otp' && `OTP sent to +91 ${mobileNumber}`}
                  {step === 'reset' && 'Choose a strong new password'}
                </Text>
              </View>

              {/* Step indicator */}
              <View style={styles.stepsRow}>
                {STEPS.map((s, i) => (
                  <View key={s} style={styles.stepItem}>
                    <View
                      style={[
                        styles.stepCircle,
                        i < stepIndex
                          ? styles.stepCircleDone
                          : i === stepIndex
                            ? styles.stepCircleActive
                            : styles.stepCircleIdle,
                      ]}
                    >
                      <Text
                        style={[
                          styles.stepNum,
                          i < stepIndex
                            ? { color: '#fff' }
                            : i === stepIndex
                              ? { color: BLUE_DARK }
                              : { color: '#9CA3AF' },
                        ]}
                      >
                        {i < stepIndex ? '✓' : i + 1}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.stepLabel,
                        { color: i === stepIndex ? BLUE : '#9CA3AF' },
                      ]}
                    >
                      {s}
                    </Text>
                    {i < STEPS.length - 1 && (
                      <View
                        style={[
                          styles.stepLine,
                          { backgroundColor: i < stepIndex ? BLUE : '#E5E7EB' },
                        ]}
                      />
                    )}
                  </View>
                ))}
              </View>

              {!!error && (
                <View style={styles.errorAlert}>
                  <View style={styles.errorDot} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              {/* Step 1: Mobile */}
              {step === 'mobile' && (
                <View style={styles.stepBody}>
                  <Text style={styles.label}>Mobile Number</Text>
                  <View style={styles.phoneInputWrap}>
                    <Text style={styles.prefix}>+91</Text>
                    <TextInput
                      keyboardType="phone-pad"
                      maxLength={10}
                      placeholder="10-digit mobile number"
                      placeholderTextColor="#9CA3AF"
                      value={mobileNumber}
                      onChangeText={t => setMobileNumber(t.replace(/\D/g, ''))}
                      onSubmitEditing={handleSendOTP}
                      style={styles.phoneInput}
                    />
                  </View>
                  {!!mobileNumber && (
                    <Text
                      style={[
                        styles.hint,
                        { color: isMobileValid ? GREEN : '#9CA3AF' },
                      ]}
                    >
                      {mobileNumber.length}/10 digits {isMobileValid ? '✓' : ''}
                    </Text>
                  )}

                  <Pressable
                    onPress={handleSendOTP}
                    disabled={loading || !isMobileValid}
                    style={({ pressed }) => [
                      styles.primaryBtnFull,
                      (loading || !isMobileValid) && styles.disabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <>
                        <Text style={styles.primaryBtnText}>Send OTP</Text>
                        <ArrowRight size={15} color="#fff" />
                      </>
                    )}
                  </Pressable>

                  <WhatsAppHelp
                    context={error && error.includes('account') ? 'not-found' : 'default'}
                    onPress={openWhatsApp}
                  />

                  <View style={styles.footerRow}>
                    <Text style={styles.muted}>Remember your password? </Text>
                    <Pressable onPress={() => navigation.navigate('Login')}>
                      <Text style={styles.link}>Sign in</Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {/* Step 2: OTP */}
              {step === 'otp' && (
                <View style={styles.stepBody}>
                  <Text style={styles.label}>Enter OTP</Text>
                  <TextInput
                    keyboardType="number-pad"
                    maxLength={6}
                    placeholder="• • • • • •"
                    placeholderTextColor="#9CA3AF"
                    value={otp}
                    onChangeText={t => setOtp(t.replace(/\D/g, ''))}
                    onSubmitEditing={handleVerifyOTP}
                    style={styles.otpInput}
                  />
                  <Text style={styles.otpHint}>
                    OTP sent to +91 {mobileNumber} — expires in 10 minutes
                  </Text>

                  <Pressable
                    onPress={handleVerifyOTP}
                    disabled={loading || otp.length !== 6}
                    style={({ pressed }) => [
                      styles.primaryBtnFull,
                      (loading || otp.length !== 6) && styles.disabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <>
                        <Text style={styles.primaryBtnText}>Verify OTP</Text>
                        <ArrowRight size={15} color="#fff" />
                      </>
                    )}
                  </Pressable>

                  <View style={styles.otpActions}>
                    <Pressable
                      onPress={() => {
                        setStep('mobile');
                        setOtp('');
                        setError('');
                      }}
                    >
                      <Text style={styles.changeNum}>← Change number</Text>
                    </Pressable>
                    <Pressable onPress={handleResendOTP} disabled={loading}>
                      <Text style={styles.link}>Resend OTP</Text>
                    </Pressable>
                  </View>

                  {!!error && <WhatsAppHelp context="otp-issue" onPress={openWhatsApp} />}
                </View>
              )}

              {/* Step 3: Reset Password */}
              {step === 'reset' && (
                <View style={styles.stepBody}>
                  <View style={styles.verifiedRow}>
                    <CheckCircle2 size={15} color={GREEN} />
                    <Text style={styles.verifiedNum}>+91 {mobileNumber}</Text>
                    <Text style={styles.verifiedTag}>Verified</Text>
                  </View>

                  <Text style={styles.label}>New Password</Text>
                  <View style={styles.passWrap}>
                    <Lock size={16} color="#9CA3AF" />
                    <TextInput
                      secureTextEntry={!showPass}
                      placeholder="Min. 6 characters"
                      placeholderTextColor="#9CA3AF"
                      value={newPassword}
                      onChangeText={setNewPassword}
                      autoCapitalize="none"
                      style={styles.passInput}
                    />
                    <Pressable onPress={() => setShowPass(s => !s)} hitSlop={8}>
                      {showPass ? (
                        <EyeOff size={16} color="#9CA3AF" />
                      ) : (
                        <Eye size={16} color="#9CA3AF" />
                      )}
                    </Pressable>
                  </View>

                  <Text style={styles.label}>Confirm Password</Text>
                  <View
                    style={[
                      styles.passWrap,
                      confirmPass && confirmPass !== newPassword && styles.passWrapError,
                    ]}
                  >
                    <Lock size={16} color="#9CA3AF" />
                    <TextInput
                      secureTextEntry={!showConfirm}
                      placeholder="Re-enter new password"
                      placeholderTextColor="#9CA3AF"
                      value={confirmPass}
                      onChangeText={setConfirmPass}
                      autoCapitalize="none"
                      style={styles.passInput}
                    />
                    <Pressable onPress={() => setShowConfirm(s => !s)} hitSlop={8}>
                      {showConfirm ? (
                        <EyeOff size={16} color="#9CA3AF" />
                      ) : (
                        <Eye size={16} color="#9CA3AF" />
                      )}
                    </Pressable>
                  </View>

                  {!!confirmPass && confirmPass !== newPassword && (
                    <Text style={[styles.hint, { color: '#EF4444' }]}>
                      Passwords do not match
                    </Text>
                  )}
                  {!!confirmPass && confirmPass === newPassword && (
                    <Text style={[styles.hint, { color: GREEN }]}>
                      ✓ Passwords match
                    </Text>
                  )}

                  <Pressable
                    onPress={handleResetPassword}
                    disabled={loading}
                    style={({ pressed }) => [
                      styles.primaryBtnFull,
                      loading && styles.disabled,
                      pressed && styles.pressed,
                    ]}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <>
                        <Text style={styles.primaryBtnText}>Reset Password</Text>
                        <ArrowRight size={15} color="#fff" />
                      </>
                    )}
                  </Pressable>
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>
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
  pillDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: BLUE },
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
  errorText: { flex: 1, fontSize: 13, fontWeight: '500', color: '#B91C1C' },

  stepBody: { gap: 12 },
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
  otpHint: { fontSize: 12, color: '#9CA3AF', textAlign: 'center' },
  otpActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  changeNum: { fontSize: 12, color: '#9CA3AF' },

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
  verifiedTag: { marginLeft: 'auto', fontSize: 12, color: GREEN },

  passWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    backgroundColor: '#F8FAFF',
  },
  passWrapError: { borderColor: '#FCA5A5' },
  passInput: { flex: 1, paddingVertical: 11, fontSize: 14, color: '#1F2937' },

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

  waBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  waIconChip: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GREEN,
  },
  waTitle: { fontSize: 12, fontWeight: '700', color: '#166534' },
  waBody: { fontSize: 11, color: GREEN, marginTop: 2, lineHeight: 16 },
  waChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9,
    backgroundColor: GREEN,
  },
  waChatText: { fontSize: 12, fontWeight: '700', color: '#fff' },

  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 4 },
  muted: { fontSize: 13, color: '#6B7280' },
  link: { fontSize: 13, fontWeight: '700', color: BLUE },

  doneBox: { alignItems: 'center', paddingVertical: 20, gap: 12 },
  doneIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GREEN,
  },
  doneTitle: { fontSize: 22, fontWeight: '900', color: '#111827' },
  doneSub: { fontSize: 13, color: '#6B7280', textAlign: 'center', marginBottom: 6 },

  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  disabled: { opacity: 0.5 },
});
