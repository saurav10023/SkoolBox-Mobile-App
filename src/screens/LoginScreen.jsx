// src/screens/LoginScreen.jsx
// POST /api/v1/users/login with { loginId, password }.
// Restyled to the Skool Box mobile UI style guide.

import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check, Eye, EyeOff, Lock, ShieldCheck, Truck, User, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import API, { getErrorMessage } from '@/api/axios';
import { useAuth } from '@/context/AuthContext';
import storage from '@/utils/storage';
import Reveal from '@/components/Reveal';
import { AuthHero, C, ErrorBox, Field, LinkText, PrimaryButton } from '@/components/AuthKit';

export default function LoginScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { login } = useAuth();
  const passwordRef = useRef(null);

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberLogin, setRememberLogin] = useState(true);
  const [savedLoginId, setSavedLoginId] = useState(null);
  const [quickLoggingIn, setQuickLoggingIn] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isReady = loginId.trim().length > 0 && password.length > 0;

  useEffect(() => {
    let cancelled = false;
    storage.getSavedLoginHint().then(hint => {
      if (!cancelled && hint) setSavedLoginId(hint);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogin = async () => {
    if (!isReady || submitting || quickLoggingIn) return;
    const trimmedId = loginId.trim();
    setError('');
    setSubmitting(true);
    try {
      const res = await API.post(
        '/api/v1/users/login',
        { loginId: trimmedId, password },
        { _skipAuthRedirect: true },
      );
      await login(res.data.data); // { user, accessToken, refreshToken }

      if (rememberLogin) {
        await storage.saveLoginCredentials(trimmedId, password);
      } else {
        await storage.clearSavedLoginCredentials();
      }

      if (navigation.canGoBack()) navigation.goBack();
      else navigation.replace('Home');
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't log you in. Try again."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickLogin = async () => {
    if (submitting || quickLoggingIn) return;
    setError('');
    setQuickLoggingIn(true);
    try {
      const creds = await storage.getSavedLoginCredentials();
      if (!creds) {
        await storage.clearSavedLoginCredentials();
        setSavedLoginId(null);
        setError('Saved login could not be read. Please log in with your password.');
        return;
      }

      const res = await API.post(
        '/api/v1/users/login',
        { loginId: creds.loginId, password: creds.password },
        { _skipAuthRedirect: true },
      );
      await login(res.data.data);

      if (navigation.canGoBack()) navigation.goBack();
      else navigation.replace('Home');
    } catch (err) {
      const status = err?.response?.status;
      if (status === 401 || status === 409) {
        const prefillId = savedLoginId || '';
        await storage.clearSavedLoginCredentials();
        setSavedLoginId(null);
        if (prefillId) setLoginId(prefillId);
        setError('Your saved password is no longer valid. Please enter your password.');
      } else {
        setError(getErrorMessage(err, "Couldn't log you in. Try again."));
      }
    } finally {
      setQuickLoggingIn(false);
    }
  };

  const handleForgetSaved = async () => {
    await storage.clearSavedLoginCredentials();
    setSavedLoginId(null);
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
              before="Welcome "
              highlight="back"
              subtitle="Pick up where you left off."
              onBrandPress={() => navigation.navigate('Home')}
            />
          </Reveal>

          <Reveal delay={80}>
            <View style={styles.formCard}>
              <View style={styles.headerBlock}>
                <Text style={styles.title}>Log in</Text>
                <Text style={styles.subtitle}>Use your mobile number or username.</Text>
              </View>

              <ErrorBox message={error} />

              {!!savedLoginId && (
                <View style={styles.quickCard}>
                  <View style={styles.quickTop}>
                    <View style={styles.quickIcon}>
                      <User size={16} color={C.surface} strokeWidth={2} />
                    </View>
                    <View style={styles.flex1}>
                      <Text style={styles.quickLabel}>Saved account</Text>
                      <Text style={styles.quickId} numberOfLines={1}>
                        {savedLoginId}
                      </Text>
                    </View>
                    <Pressable
                      onPress={handleForgetSaved}
                      disabled={quickLoggingIn}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel="Remove saved account"
                      style={({ pressed }) => [styles.forgetBtn, pressed && styles.linkPressed]}
                    >
                      <X size={15} color={C.muted} strokeWidth={2} />
                    </Pressable>
                  </View>

                  <PrimaryButton
                    label={quickLoggingIn ? 'Logging in…' : 'Continue in one tap'}
                    onPress={handleQuickLogin}
                    disabled={submitting}
                    loading={quickLoggingIn}
                  />

                  <View style={styles.orRow}>
                    <View style={styles.orLine} />
                    <Text style={styles.orText}>or enter another account</Text>
                    <View style={styles.orLine} />
                  </View>
                </View>
              )}

              <Field
                label="Mobile number or username"
                icon={User}
                value={loginId}
                onChangeText={val => {
                  setLoginId(val);
                  if (error) setError('');
                }}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="username"
                textContentType="username"
                importantForAutofill="yes"
                placeholder="9876543210 or username"
                returnKeyType="next"
                blurOnSubmit={false}
                onSubmitEditing={() => passwordRef.current?.focus()}
              />

              <View style={styles.passwordBlock}>
                <View style={styles.labelRow}>
                  <Text style={styles.label}>Password</Text>
                  <LinkText onPress={() => navigation.navigate('ForgotPassword')}>
                    Forgot password?
                  </LinkText>
                </View>
                <Field
                  inputRef={passwordRef}
                  icon={Lock}
                  accessibilityLabel="Password"
                  value={password}
                  onChangeText={val => {
                    setPassword(val);
                    if (error) setError('');
                  }}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoComplete="password"
                  textContentType="password"
                  importantForAutofill="yes"
                  placeholder="Your password"
                  returnKeyType="done"
                  onSubmitEditing={handleLogin}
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
              </View>

              <Pressable
                onPress={() => setRememberLogin(r => !r)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: rememberLogin }}
                hitSlop={8}
                style={styles.rememberRow}
              >
                <View style={[styles.checkbox, rememberLogin && styles.checkboxChecked]}>
                  {rememberLogin && <Check size={12} color={C.surface} strokeWidth={2.5} />}
                </View>
                <Text style={styles.rememberText}>Save password securely for one-tap login</Text>
              </Pressable>

              <PrimaryButton
                label="Log in"
                onPress={handleLogin}
                disabled={!isReady || quickLoggingIn}
                loading={submitting}
              />
            </View>
          </Reveal>

          <View style={styles.perks}>
            <View style={styles.perk}>
              <ShieldCheck size={14} color={C.primary} strokeWidth={1.9} />
              <Text style={styles.perkText}>Secure payments</Text>
            </View>
            <View style={styles.perk}>
              <Truck size={14} color={C.primary} strokeWidth={1.9} />
              <Text style={styles.perkText}>Free delivery</Text>
            </View>
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>New here?</Text>
            <LinkText onPress={() => navigation.navigate('Register')}>Create an account</LinkText>
          </View>

          <View style={styles.legalRow}>
            <LinkText tone="muted" onPress={() => navigation.navigate('Legal', { tab: 'privacy' })}>
              Privacy Policy
            </LinkText>
            <Text style={styles.footerText}>·</Text>
            <LinkText tone="muted" onPress={() => navigation.navigate('Legal', { tab: 'terms' })}>
              Terms of Service
            </LinkText>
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
    gap: 16,
    padding: 16,
    borderRadius: 20,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  perks: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
  perk: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  perkText: { fontSize: 12, fontWeight: '600', color: C.textSecondary },

  headerBlock: { gap: 2 },
  title: { fontSize: 20, fontWeight: '800', color: C.text, letterSpacing: -0.3 },
  subtitle: { fontSize: 13, lineHeight: 18, color: C.muted },

  passwordBlock: { gap: 6 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 13, fontWeight: '600', color: C.textSecondary },

  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  footerText: { fontSize: 13, color: C.muted },
  legalRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },

  quickCard: {
    gap: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: C.primarySoft,
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  quickTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  quickIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: C.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: { fontSize: 11, fontWeight: '600', color: C.primary },
  quickId: { fontSize: 14, fontWeight: '800', color: C.text },
  forgetBtn: {
    width: 30,
    height: 30,
    borderRadius: 999,
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  orLine: { flex: 1, height: 1, backgroundColor: '#DBEAFE' },
  orText: { fontSize: 11, fontWeight: '600', color: C.muted },
  rememberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    alignSelf: 'flex-start',
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    backgroundColor: C.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: C.primary,
    borderColor: C.primary,
  },
  rememberText: { fontSize: 13, fontWeight: '500', color: C.textSecondary },
  linkPressed: { opacity: 0.6 },
});