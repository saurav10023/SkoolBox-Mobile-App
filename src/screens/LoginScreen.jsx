// src/screens/LoginScreen.jsx
// Port of pages/Login.jsx. POST /api/v1/users/login with { loginId, password }.

import React, { useState } from 'react';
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
import { ArrowRight, Eye, EyeOff, Lock, Sparkles, User } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import API, { getErrorMessage } from '@/api/axios';
import { useAuth } from '@/context/AuthContext';

const logo = require('@/images/logo.webp');
const BLUE = '#2563EB';
const BLUE_DARK = '#1D4ED8';

export default function LoginScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { login } = useAuth();
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const canSubmit = loginId.trim().length > 0 && password.length > 0 && !submitting;

  const handleLogin = async () => {
    if (!canSubmit) return;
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
      setError(getErrorMessage(err, 'Login failed. Please try again.'));
    } finally {
      setSubmitting(false);
    }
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
                  <Text style={styles.pillText}>Member sign in</Text>
                </View>
                <Text style={styles.title}>Welcome back</Text>
                <Text style={styles.subtitle}>Log in with your mobile number or username</Text>
              </View>

              {/* Error Alert */}
              {error ? (
                <View style={styles.errorAlert}>
                  <View style={styles.errorDot} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              {/* Login ID */}
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Mobile number or username</Text>
                <View style={styles.inputWrap}>
                  <User size={16} color="#9CA3AF" />
                  <TextInput
                    style={styles.textInput}
                    value={loginId}
                    onChangeText={val => {
                      setLoginId(val);
                      if (error) setError('');
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    textContentType="username"
                    placeholder="e.g. 9876543210 or username"
                    placeholderTextColor="#9CA3AF"
                    returnKeyType="next"
                  />
                </View>
              </View>

              {/* Password */}
              <View style={styles.fieldGroup}>
                <View style={styles.labelRow}>
                  <Text style={styles.label}>Password</Text>
                  <Pressable onPress={() => navigation.navigate('ForgotPassword')} hitSlop={8}>
                    <Text style={styles.forgotLink}>Forgot password?</Text>
                  </Pressable>
                </View>
                <View style={styles.inputWrap}>
                  <Lock size={16} color="#9CA3AF" />
                  <TextInput
                    style={styles.textInput}
                    value={password}
                    onChangeText={val => {
                      setPassword(val);
                      if (error) setError('');
                    }}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    textContentType="password"
                    placeholder="Your password"
                    placeholderTextColor="#9CA3AF"
                    returnKeyType="done"
                    onSubmitEditing={handleLogin}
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

              {/* Submit Button */}
              <Pressable
                style={({ pressed }) => [
                  styles.primaryBtnFull,
                  !canSubmit && styles.btnDisabled,
                  pressed && styles.pressed,
                ]}
                onPress={handleLogin}
                disabled={!canSubmit}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <>
                    <Text style={styles.primaryBtnText}>Log in</Text>
                    <ArrowRight size={16} color="#fff" />
                  </>
                )}
              </Pressable>

              {/* Footer link */}
              <View style={styles.footerRow}>
                <Text style={styles.footerText}>New here? </Text>
                <Pressable onPress={() => navigation.navigate('Register')} hitSlop={8}>
                  <Text style={styles.footerLink}>Create an account</Text>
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

  fieldGroup: { gap: 6 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 13, fontWeight: '700', color: '#374151' },
  forgotLink: { fontSize: 12, fontWeight: '700', color: BLUE },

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
