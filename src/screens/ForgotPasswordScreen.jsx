// src/screens/ForgotPasswordScreen.jsx
// Restyled to the Skool Box mobile UI style guide. Flow and API calls unchanged.
import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  MessageCircle,
  Phone,
} from 'lucide-react-native';
import { getAuth, signInWithPhoneNumber, signOut } from '@react-native-firebase/auth';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import API, { getErrorMessage } from '@/api/axios';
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

const SUPPORT_WHATSAPP = '917004335880';
const STEPS = ['Mobile', 'OTP', 'Reset'];
const STEP_COPY = {
  mobile: ['Find your account', 'Enter the mobile number linked to your account.'],
  otp: ['Enter the code', 'We sent a 6-digit code by SMS.'],
  reset: ['Choose a new password', 'Pick something you will remember.'],
};
const RESEND_SECONDS = 30;

const WhatsAppHelp = ({ context = 'default', onPress }) => {
  const title =
    context === 'not-found'
      ? 'Number not registered?'
      : context === 'otp-issue'
        ? 'Not getting the code?'
        : 'Need help?';
  const body =
    context === 'not-found'
      ? 'Contact support if this number should have an account.'
      : context === 'otp-issue'
        ? "Message our support team and we'll reset your password for you."
        : 'Our support team can reset your password on WhatsApp.';

  return (
    <View style={styles.waBanner}>
      <View style={styles.waIcon}>
        <MessageCircle size={16} color={C.surface} strokeWidth={1.9} />
      </View>
      <View style={styles.flex1}>
        <Text style={styles.waTitle}>{title}</Text>
        <Text style={styles.waBody}>{body}</Text>
      </View>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Chat with support on WhatsApp"
        hitSlop={6}
        style={({ pressed }) => [styles.waChatBtn, pressed && styles.pressed]}
      >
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
    return 'Too many attempts. Wait a few minutes or contact support on WhatsApp.';
  }
  if (code === 'auth/invalid-verification-code') {
    return 'That code is incorrect. Check it and try again.';
  }
  if (code === 'auth/code-expired') {
    return 'That code has expired. Request a new one.';
  }
  return getErrorMessage(err, fallback);
};

export default function ForgotPasswordScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const confirmRef = useRef(null);

  const [step, setStep] = useState('mobile');
  const [mobileNumber, setMobileNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [resendIn, setResendIn] = useState(0);
  const [confirmationResult, setConfirmationResult] = useState(null);
  const [firebaseToken, setFirebaseToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const isMobileValid = /^[0-9]{10}$/.test(mobileNumber);
  const stepIndex = { mobile: 0, otp: 1, reset: 2 }[step] ?? 2;
  const passwordOk = newPassword.length >= 6;
  const passwordsMatch = confirmPass.length > 0 && confirmPass === newPassword;
  const resetReady = passwordOk && passwordsMatch;
  const [title, subtitle] = STEP_COPY[step] || [];

  const eyeToggle = (visible, toggle, label) => (
    <Pressable
      onPress={toggle}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel={visible ? `Hide ${label}` : `Show ${label}`}
    >
      {visible ? (
        <EyeOff size={18} color={C.muted} strokeWidth={1.9} />
      ) : (
        <Eye size={18} color={C.muted} strokeWidth={1.9} />
      )}
    </Pressable>
  );

  const openWhatsApp = async () => {
    const message = encodeURIComponent(
      `Hello, I need help resetting my password for my account registered with mobile number: +91 ${mobileNumber || '________'}. Please assist me.`,
    );
    try {
      await Linking.openURL(`https://wa.me/${SUPPORT_WHATSAPP}?text=${message}`);
    } catch {
      setError("Couldn't open WhatsApp.");
    }
  };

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
    try {
      const confirmation = await signInWithPhoneNumber(getAuth(), `+91${mobileNumber}`);
      setConfirmationResult(confirmation);
      setOtp('');
      setResendIn(RESEND_SECONDS);
      setStep('otp');
    } catch (err) {
      setError(formatFirebaseError(err, "Couldn't send the code. Contact support on WhatsApp."));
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
        setError(formatFirebaseError(err, "That code didn't work. Try again."));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPass) {
      setError("Passwords don't match.");
      return;
    }
    if (!firebaseToken) {
      setError('Your session expired. Verify your mobile number again.');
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
      const savedHint = await storage.getSavedLoginHint();
      if (savedHint === mobileNumber) {
        await storage.saveLoginCredentials(mobileNumber, newPassword);
      }
      setFirebaseToken('');
      setConfirmationResult(null);
      try {
        await signOut(getAuth());
      } catch {
        // non-blocking
      }
      setStep('done');
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't reset your password. Try again."));
    } finally {
      setLoading(false);
    }
  };

  const handleBackToMobile = () => {
    setStep('mobile');
    setOtp('');
    setResendIn(0);
    setError('');
  };

  return (
    <KeyboardAvoidingView style={styles.page} behavior="padding">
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
            before="Reset your "
            highlight="password"
            subtitle="We'll verify your number first."
            onBrandPress={() => navigation.navigate('Home')}
          />
        </Reveal>

        {step === 'done' ? (
          <Reveal>
            <View style={styles.doneCard}>
              <View style={styles.doneIcon}>
                <CheckCircle2 size={28} color={C.success} strokeWidth={1.9} />
              </View>
              <Text style={styles.title}>Password reset</Text>
              <Text style={styles.doneSub}>You can now log in with your new password.</Text>
              <PrimaryButton label="Go to login" onPress={() => navigation.navigate('Login')} />
            </View>
          </Reveal>
        ) : (
          <View style={styles.formCard}>
            <View style={styles.headerBlock}>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.subtitle}>{subtitle}</Text>
            </View>

            <StepBar index={stepIndex} labels={STEPS} />

            <ErrorBox message={error} />

            {/* ── Step 1: mobile ── */}
            {step === 'mobile' && (
              <View style={styles.stepBody}>
                <Field
                  label="Mobile number"
                  icon={Phone}
                  prefix="+91"
                  value={mobileNumber}
                  onChangeText={t => {
                    setMobileNumber(t.replace(/\D/g, '').slice(0, 10));
                    setError('');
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

                <WhatsAppHelp
                  context={error && error.includes('account') ? 'not-found' : 'default'}
                  onPress={openWhatsApp}
                />
              </View>
            )}

            {/* ── Step 2: OTP ── */}
            {step === 'otp' && (
              <View style={styles.stepBody}>
                <Text style={styles.otpHint}>
                  Sent to <Text style={styles.otpHintBold}>+91 {mobileNumber}</Text>. It expires in
                  10 minutes.
                </Text>

                <OtpBoxes
                  value={otp}
                  onChange={val => {
                    setOtp(val);
                    setError('');
                  }}
                  hasError={!!error}
                />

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

                {!!error && <WhatsAppHelp context="otp-issue" onPress={openWhatsApp} />}
              </View>
            )}

            {/* ── Step 3: reset ── */}
            {step === 'reset' && (
              <View style={styles.stepBody}>
                <View style={styles.verifiedRow}>
                  <CheckCircle2 size={16} color={C.success} strokeWidth={1.9} />
                  <Text style={styles.verifiedNum}>+91 {mobileNumber}</Text>
                  <Text style={styles.verifiedTag}>Verified</Text>
                </View>

                <Field
                  label="New password"
                  icon={Lock}
                  value={newPassword}
                  onChangeText={val => {
                    setNewPassword(val);
                    setError('');
                  }}
                  secureTextEntry={!showPass}
                  autoCapitalize="none"
                  autoComplete="password-new"
                  textContentType="newPassword"
                  importantForAutofill="yes"
                  placeholder="At least 6 characters"
                  returnKeyType="next"
                  blurOnSubmit={false}
                  onSubmitEditing={() => confirmRef.current?.focus()}
                  helper={
                    newPassword.length === 0
                      ? undefined
                      : passwordOk
                        ? 'Strong enough'
                        : `${6 - newPassword.length} more characters`
                  }
                  helperTone={passwordOk ? 'success' : undefined}
                  right={eyeToggle(showPass, () => setShowPass(s => !s), 'password')}
                />

                <Field
                  label="Confirm password"
                  icon={Lock}
                  inputRef={confirmRef}
                  value={confirmPass}
                  onChangeText={val => {
                    setConfirmPass(val);
                    setError('');
                  }}
                  secureTextEntry={!showConfirm}
                  autoCapitalize="none"
                  autoComplete="password-new"
                  textContentType="newPassword"
                  importantForAutofill="yes"
                  placeholder="Re-enter new password"
                  returnKeyType="done"
                  onSubmitEditing={() => resetReady && handleResetPassword()}
                  error={
                    confirmPass.length > 0 && confirmPass !== newPassword
                      ? "Passwords don't match"
                      : undefined
                  }
                  helper={passwordsMatch ? 'Passwords match' : undefined}
                  helperTone={passwordsMatch ? 'success' : undefined}
                  right={eyeToggle(showConfirm, () => setShowConfirm(s => !s), 'confirmation')}
                />

                <PrimaryButton
                  label="Reset password"
                  onPress={handleResetPassword}
                  disabled={!resetReady}
                  loading={loading}
                />
              </View>
            )}
          </View>
        )}

        {step !== 'done' && (
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Remembered it?</Text>
            <LinkText onPress={() => navigation.navigate('Login')}>Log in</LinkText>
          </View>
        )}
      </ScrollView>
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

  otpHint: { fontSize: 13, color: C.muted },
  otpHintBold: { fontWeight: '700', color: C.textStrong },
  otpActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  changeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  changeNum: { fontSize: 13, fontWeight: '700', color: C.textSecondary },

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

  waBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 16,
    backgroundColor: C.successSoft,
  },
  waIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.success,
  },
  waTitle: { fontSize: 13, fontWeight: '700', color: C.success },
  waBody: { fontSize: 12, lineHeight: 16, color: C.textSecondary, marginTop: 1 },
  waChatBtn: {
    minHeight: 34,
    paddingHorizontal: 14,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.success,
  },
  waChatText: { fontSize: 12, fontWeight: '700', color: C.surface },

  doneCard: {
    alignItems: 'center',
    gap: 10,
    padding: 24,
    borderRadius: 20,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  doneIcon: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.successSoft,
    marginBottom: 4,
  },
  doneSub: { fontSize: 13, color: C.muted, textAlign: 'center', marginBottom: 8 },

  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  footerText: { fontSize: 13, color: C.muted },

  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  linkPressed: { opacity: 0.6 },
});