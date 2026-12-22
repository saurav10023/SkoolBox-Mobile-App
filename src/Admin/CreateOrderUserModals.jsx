import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  Share,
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
  KeyRound,
  Mail,
  Phone,
  Share2,
  ShieldAlert,
  Sparkles,
  User,
  UserPlus,
  X,
} from 'lucide-react-native';
import API, { getErrorMessage } from '@/api/axios';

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
        username: makeSuggestedUsername(initialData?.name),
        mobileNumber: '',
        email: '',
        password: '',
      });
      setShowPassword(true);
      setCreating(false);
      setError('');
      setCreatedResult(null);
    }
    wasVisibleRef.current = visible;
  }, [visible, initialData]);

  const isMobileValid = /^[0-9]{10}$/.test(form.mobileNumber);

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
      setCreatedResult({
        user: createdUser,
        plainPassword: form.password,
      });
      setPhase('created');
      onUserCreated?.(createdUser);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to create user'));
    } finally {
      setCreating(false);
    }
  };

  const handleShareCredentials = async () => {
    if (!createdResult?.user) {
      return;
    }
    const { user, plainPassword } = createdResult;
    const message =
      `Your Skool Box account is ready for your order:\n\n` +
      `User ID: ${user.username}\n` +
      `Mobile: ${user.mobileNumber}\n` +
      `Password: ${plainPassword}\n\n` +
      `Sign in with your User ID or Mobile number to view and track your order in your profile.`;
    try {
      await Share.share({
        title: 'Skool Box Login Details',
        message,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const activeUser = createdResult?.user;
  const displayUsername =
    activeUser?.username || form.username.trim().toLowerCase();
  const displayMobile = activeUser?.mobileNumber || form.mobileNumber.trim();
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

            <View
              style={[
                styles.dialogIconBox,
                phase === 'created' && styles.dialogIconBoxSuccess,
              ]}
            >
              {phase === 'created' ? (
                <CheckCircle2 size={24} color="#15803D" />
              ) : (
                <UserPlus size={24} color="#2563EB" />
              )}
            </View>

            <Text style={styles.dialogTitle}>
              {phase === 'created'
                ? 'User Created & Linked'
                : 'Create User for Order'}
            </Text>
            <Text style={styles.dialogSubtitle}>
              {phase === 'created'
                ? 'Share this User ID and password with the customer so they can view this order in their profile.'
                : 'Creating a new user account for this order. Set the User ID and password to share with the customer.'}
            </Text>

            {phase === 'form' ? (
              <View style={styles.formGap}>
                <View style={styles.fieldLabelRow}>
                  <User size={12} color="#4B5563" />
                  <Text style={styles.fieldLabel}>User ID (Username) *</Text>
                </View>
                <TextInput
                  value={form.username}
                  onChangeText={username => setForm(prev => ({ ...prev, username }))}
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="off"
                  importantForAutofill="no"
                  textContentType="none"
                  placeholder="e.g. rahul_sharma"
                  placeholderTextColor="#9CA3AF"
                  style={styles.input}
                />

                <View style={styles.fieldLabelRow}>
                  <Phone size={12} color="#4B5563" />
                  <Text style={styles.fieldLabel}>Mobile Number *</Text>
                </View>
                <TextInput
                  value={form.mobileNumber}
                  keyboardType="phone-pad"
                  maxLength={10}
                  autoComplete="off"
                  importantForAutofill="no"
                  textContentType="none"
                  placeholder="10-digit mobile number"
                  placeholderTextColor="#9CA3AF"
                  onChangeText={t =>
                    setForm(prev => ({ ...prev, mobileNumber: t.replace(/\D/g, '') }))
                  }
                  style={[
                    styles.input,
                    form.mobileNumber && !isMobileValid && styles.inputError,
                  ]}
                />

                <View style={styles.passHeaderRow}>
                  <View style={styles.fieldLabelRow}>
                    <KeyRound size={12} color="#4B5563" />
                    <Text style={styles.fieldLabel}>Password to Share *</Text>
                  </View>
                  <Pressable
                    onPress={() =>
                      setForm(prev => ({ ...prev, password: generateTempPassword() }))
                    }
                    style={styles.genBtn}
                  >
                    <Sparkles size={11} color="#2563EB" />
                    <Text style={styles.genBtnText}>Generate</Text>
                  </Pressable>
                </View>
                <View style={styles.passWrap}>
                  <TextInput
                    value={form.password}
                    onChangeText={password =>
                      setForm(prev => ({ ...prev, password }))
                    }
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="off"
                    importantForAutofill="no"
                    textContentType="none"
                    placeholder="Min. 6 characters"
                    placeholderTextColor="#9CA3AF"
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

                <View style={styles.fieldLabelRow}>
                  <Mail size={12} color="#4B5563" />
                  <Text style={styles.fieldLabel}>
                    Email <Text style={styles.optional}>(optional)</Text>
                  </Text>
                </View>
                <TextInput
                  value={form.email}
                  onChangeText={email => setForm(prev => ({ ...prev, email }))}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="off"
                  importantForAutofill="no"
                  textContentType="none"
                  placeholder="customer@example.com"
                  placeholderTextColor="#9CA3AF"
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
              <View style={styles.formGap}>
                <View style={styles.credBox}>
                  <View style={styles.credRow}>
                    <View style={styles.credLabelWrap}>
                      <User size={14} color="#64748B" />
                      <Text style={styles.credLabel}>User ID</Text>
                    </View>
                    <Text style={styles.credValue} selectable>
                      {displayUsername}
                    </Text>
                  </View>
                  <View style={styles.credDivider} />
                  <View style={styles.credRow}>
                    <View style={styles.credLabelWrap}>
                      <Phone size={14} color="#64748B" />
                      <Text style={styles.credLabel}>Mobile</Text>
                    </View>
                    <Text style={styles.credValue} selectable>
                      {displayMobile}
                    </Text>
                  </View>
                  <View style={styles.credDivider} />
                  <View style={styles.credRow}>
                    <View style={styles.credLabelWrap}>
                      <KeyRound size={14} color="#64748B" />
                      <Text style={styles.credLabel}>Password</Text>
                    </View>
                    <Text style={styles.credValue} selectable>
                      {displayPassword}
                    </Text>
                  </View>
                </View>

                <Pressable onPress={handleShareCredentials} style={styles.shareBtn}>
                  <Share2 size={16} color="#2563EB" />
                  <Text style={styles.shareBtnText}>Share ID & Password</Text>
                </Pressable>
                <Pressable onPress={handleClose} style={styles.proceedBtn}>
                  <Text style={styles.proceedBtnText}>Proceed to Order</Text>
                </Pressable>
              </View>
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
    borderRadius: 24,
    padding: 20,
    gap: 10,
    position: 'relative',
  },
  closeBtn: {
    position: 'absolute',
    right: 14,
    top: 14,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  dialogIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  dialogIconBoxSuccess: {
    backgroundColor: '#DCFCE7',
  },
  dialogTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    textAlign: 'center',
  },
  dialogSubtitle: {
    fontSize: 12,
    color: '#4B5563',
    textAlign: 'center',
    lineHeight: 18,
  },
  formGap: {
    gap: 8,
    marginTop: 4,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#374151',
  },
  optional: {
    fontWeight: '400',
    color: '#9CA3AF',
  },
  input: {
    minHeight: 46,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 9,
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
    marginTop: 2,
  },
  genBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  genBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
  },
  passWrap: {
    position: 'relative',
    justifyContent: 'center',
  },
  passInput: {
    paddingRight: 42,
  },
  eyeBtn: {
    position: 'absolute',
    right: 12,
    padding: 4,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 10,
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
    marginTop: 4,
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 46,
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
    minHeight: 46,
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
  credBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 8,
  },
  credRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  credLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  credLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  credValue: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
    flexShrink: 1,
    textAlign: 'right',
  },
  credDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  shareBtn: {
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  shareBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#2563EB',
  },
  proceedBtn: {
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  proceedBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
