// src/screens/LoginScreen.jsx
// POST /api/v1/users/login with { loginId, password }.
// Restyled to the Skool Box mobile UI style guide.

import React, { useRef, useState } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Eye, EyeOff, Lock, ShieldCheck, Truck, User } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import API, { getErrorMessage } from '@/api/axios';
import { useAuth } from '@/context/AuthContext';
import Reveal from '@/components/Reveal';
import { AuthHero, C, ErrorBox, Field, LinkText, PrimaryButton } from '@/components/AuthKit';

export default function LoginScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { login } = useAuth();
  const passwordRef = useRef(null);

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const isReady = loginId.trim().length > 0 && password.length > 0;

  const handleLogin = async () => {
    if (!isReady || submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const res = await API.post(
        '/api/v1/users/login',
        { loginId: loginId.trim(), password },
        { _skipAuthRedirect: true },
      );
      await login(res.data.data); // { user, accessToken, refreshToken }

      if (navigation.canGoBack()) navigation.goBack();
      else navigation.replace('Home');
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't log you in. Try again."));
    } finally {
      setSubmitting(false);
    }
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

              <PrimaryButton
                label="Log in"
                onPress={handleLogin}
                disabled={!isReady}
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
});