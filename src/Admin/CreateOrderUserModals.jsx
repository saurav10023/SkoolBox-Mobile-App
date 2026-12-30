import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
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
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldAlert,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';
import { UserCreatedView } from './ShareModals';

const makeSuggestedUsername = name => {
  const cleaned = String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9._-]/g, '');
  // Avoid suggesting a phone number if the admin typed digits in the search box
  return /[a-z]/.test(cleaned) ? cleaned : '';
};

const generateTempPassword = () =>
  `SB${Math.floor(100000 + Math.random() * 900000)}`;

const EMPTY_FORM = {
  username: '',
  mobileNumber: '',
  email: '',
  password: '',
};

// Shared props to stop autofill and autocorrect on every input
const INPUT_PROPS = {
  autoCapitalize: 'none',
  autoCorrect: false,
  autoComplete: 'off',
  importantForAutofill: 'no',
  textContentType: 'none',
  placeholderTextColor: '#9CA3AF',
};

export function CreateUserPromptModal({
  visible,
  initialData,
  onClose,
  onUserCreated,
}) {
  const insets = useSafeAreaInsets();
  const [phase, setPhase] = useState('form');
  const [form, setForm] = useState(EMPTY_FORM);
  const [showPassword, setShowPassword] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [createdResult, setCreatedResult] = useState(null);
  const wasVisibleRef = useRef(false);

  // Only initialize when the modal opens (false -> true) so linking the
  // created user in the parent never resets the modal back to the form phase.
  useEffect(() => {
    if (visible && !wasVisibleRef.current) {
      setPhase('form');
      setForm({
        ...EMPTY_FORM,
        username: makeSuggestedUsername(initialData?.name),
      });
      setShowPassword(true);
      setCreating(false);
      setError('');
      setCreatedResult(null);
    }
    wasVisibleRef.current = visible;
  }, [visible, initialData]);

  const isCreated = phase === 'created';
  const isMobileValid = /^[0-9]{10}$/.test(form.mobileNumber);
  const setField = (key, value) => setForm(prev => ({ ...prev, [key]: value }));

  const handleClose = () => {
    if (creating) return;
    Keyboard.dismiss();
    onClose?.(createdResult?.user || null);
  };

  const handleConfirmCreate = async () => {
    const cleanUsername = form.username.trim().toLowerCase();
    const cleanMobile = form.mobileNumber.trim();
    const cleanEmail = form.email.trim().toLowerCase();

    if (!cleanUsername || cleanUsername.length < 2) {
      setError('Enter a valid User ID (at least 2 characters)');
      return;
    }
    if (!/^[0-9]{10}$/.test(cleanMobile)) {
      setError('Enter a valid 10-digit mobile number');
      return;
    }
    if (!form.password || form.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Enter a valid email address');
      return;
    }

    Keyboard.dismiss();
    setCreating(true);
    setError('');
    try {
      const payload = {
        username: cleanUsername,
        mobileNumber: cleanMobile,
        password: form.password,
        role: 'user',
      };
      if (cleanEmail) {
        payload.email = cleanEmail;
      }
      const res = await API.post('/api/v1/users/admin/create-user', payload);
      const createdUser = res.data?.data;
      setCreatedResult({ user: createdUser, plainPassword: form.password });
      setPhase('created');
      onUserCreated?.(createdUser);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create user'));
    } finally {
      setCreating(false);
    }
  };

  const resolvedUser = createdResult?.user || {
    username: form.username.trim().toLowerCase(),
    mobileNumber: form.mobileNumber.trim(),
    role: 'user',
  };
  const displayPassword = createdResult?.plainPassword || form.password;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={[
          styles.backdrop,
          { paddingBottom: Math.max(insets.bottom, 16) },
        ]}
      >
        <ScrollView
          contentContainerStyle={styles.scrollCenter}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.dialogCard}>
            <Pressable
              onPress={handleClose}
              disabled={creating}
              hitSlop={10}
              accessibilityLabel="Close"
              style={styles.closeBtn}
            >
              <X size={16} color="#64748B" />
            </Pressable>

            {isCreated && (
              <View style={styles.successIconBox}>
                <CheckCircle2 size={24} color="#15803D" />
              </View>
            )}

            <Text style={styles.dialogTitle}>
              {isCreated ? 'User Created & Linked' : 'Create User'}
            </Text>
            <Text style={styles.dialogSubtitle}>
              {isCreated
                ? 'Share the User ID and password with the customer.'
                : 'For this order'}
            </Text>

            {!isCreated ? (
              <View style={styles.formGap}>
                <Text style={styles.fieldLabel}>User ID *</Text>
                <TextInput
                  {...INPUT_PROPS}
                  value={form.username}
                  onChangeText={v => setField('username', v)}
                  placeholder="e.g. rahul_sharma"
                  style={styles.input}
                />

                <Text style={styles.fieldLabel}>Mobile Number *</Text>
                <TextInput
                  {...INPUT_PROPS}
                  value={form.mobileNumber}
                  onChangeText={v => setField('mobileNumber', v.replace(/\D/g, ''))}
                  keyboardType="phone-pad"
                  maxLength={10}
                  placeholder="10-digit number"
                  style={[
                    styles.input,
                    form.mobileNumber && !isMobileValid && styles.inputError,
                  ]}
                />

                <View style={styles.passHeaderRow}>
                  <Text style={styles.fieldLabel}>Password *</Text>
                  <Pressable
                    onPress={() => setField('password', generateTempPassword())}
                    style={styles.genBtn}
                  >
                    <Sparkles size={11} color="#2563EB" />
                    <Text style={styles.genBtnText}>Generate</Text>
                  </Pressable>
                </View>
                <View style={styles.passWrap}>
                  <TextInput
                    {...INPUT_PROPS}
                    value={form.password}
                    onChangeText={v => setField('password', v)}
                    secureTextEntry={!showPassword}
                    placeholder="Min. 6 characters"
                    style={[styles.input, styles.passInput]}
                  />
                  <Pressable
                    onPress={() => setShowPassword(v => !v)}
                    hitSlop={8}
                    style={styles.eyeBtn}
                    accessibilityLabel="Toggle password visibility"
                  >
                    {showPassword ? (
                      <EyeOff size={17} color="#6B7280" />
                    ) : (
                      <Eye size={17} color="#6B7280" />
                    )}
                  </Pressable>
                </View>

                <Text style={styles.fieldLabel}>
                  Email <Text style={styles.optional}>(optional)</Text>
                </Text>
                <TextInput
                  {...INPUT_PROPS}
                  value={form.email}
                  onChangeText={v => setField('email', v)}
                  keyboardType="email-address"
                  placeholder="customer@example.com"
                  style={styles.input}
                />

                {!!error && (
                  <View style={styles.errorBanner}>
                    <ShieldAlert size={14} color="#B91C1C" />
                    <Text style={styles.errorBannerText}>{error}</Text>
                  </View>
                )}

                <View style={styles.dialogActions}>
                  <Pressable
                    onPress={handleClose}
                    disabled={creating}
                    style={[styles.secondaryBtn, creating && styles.disabled]}
                  >
                    <Text style={styles.secondaryBtnText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleConfirmCreate}
                    disabled={creating}
                    style={[styles.primaryBtn, creating && styles.disabled]}
                  >
                    {creating ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <UserPlus size={15} color="#FFFFFF" />
                    )}
                    <Text style={styles.primaryBtnText}>
                      {creating ? 'Creating...' : 'Create User'}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <UserCreatedView
                user={resolvedUser}
                plainPassword={displayPassword}
                forOrder
                onDone={handleClose}
                doneLabel="Proceed to Order"
              />
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  disabled: { opacity: 0.6 },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    paddingHorizontal: 18,
  },
  scrollCenter: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingVertical: 24,
  },
  dialogCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    gap: 6,
  },
  closeBtn: {
    position: 'absolute',
    right: 12,
    top: 12,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  successIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#DCFCE7',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  dialogTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#111827',
    textAlign: 'center',
    paddingHorizontal: 32,
  },
  dialogSubtitle: {
    fontSize: 12,
    color: '#6B7280',
    textAlign: 'center',
  },
  formGap: {
    gap: 5,
    marginTop: 4,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
    marginTop: 2,
  },
  optional: {
    fontWeight: '400',
    color: '#9CA3AF',
  },
  input: {
    minHeight: 42,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
    fontSize: 14,
    color: '#1F2937',
  },
  inputError: {
    borderColor: '#FCA5A5',
  },
  passHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  genBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  genBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
  },
  passWrap: {
    justifyContent: 'center',
  },
  passInput: {
    paddingRight: 42,
  },
  eyeBtn: {
    position: 'absolute',
    right: 10,
    padding: 4,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 8,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#B91C1C',
  },
  dialogActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#D1D5DB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#374151',
  },
  primaryBtn: {
    flex: 1.4,
    minHeight: 42,
    borderRadius: 999,
    backgroundColor: '#2563EB',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});