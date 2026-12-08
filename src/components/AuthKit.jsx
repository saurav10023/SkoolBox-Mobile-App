// src/components/AuthKit.jsx
// Shared pieces for Login and Register, built from the Skool Box style guide.
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AlertCircle, ArrowRight, BookOpen, Check, Pencil, Shirt } from 'lucide-react-native';

const logo = require('@/images/logo.webp');

export const C = {
  primary: '#2563EB',
  primarySoft: '#EFF6FF',
  accent: '#FBBF24',
  text: '#111827',
  textStrong: '#1F2937',
  textSecondary: '#374151',
  muted: '#6B7280',
  faint: '#9CA3AF',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  fill: '#F1F5F9',
  border: '#EEF2F7',
  success: '#15803D',
  successSoft: '#F0FDF4',
  dangerSoft: '#FEF2F2',
  error: '#DC2626',
  disabledFill: '#F3F4F6',
};

/**
 * Hero banner for auth screens (guide: min height 200, radius 20, padding 18,
 * content bottom-left). Pass `image` to use a photo with the dark scrim;
 * without it the banner is solid brand blue.
 */
export function AuthHero({ before, highlight, after = '', subtitle, image, onBrandPress }) {
  const content = (
    <View style={styles.heroInner}>
      <View style={styles.heroTop}>
        <Pressable
          onPress={onBrandPress}
          accessibilityRole="button"
          accessibilityLabel="Go to home"
          style={({ pressed }) => [styles.brandRow, pressed && styles.linkPressed]}
        >
          <View style={[styles.logoChip, { borderColor: 'transparent' }]}>
            <Image source={logo} style={styles.logoImg} resizeMode="contain" />
          </View>
          <Text style={[styles.brandName, { color: C.surface }]}>Skool Box</Text>
        </Pressable>

        <View style={styles.heroChips} accessibilityElementsHidden importantForAccessibility="no">
          {[BookOpen, Pencil, Shirt].map((Icon, i) => (
            <View key={i} style={styles.heroChip}>
              <Icon size={16} color={C.surface} strokeWidth={1.9} />
            </View>
          ))}
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <Text style={styles.heroTitle}>
          {before}
          <Text style={styles.heroHighlight}>{highlight}</Text>
          {after}
        </Text>
        <Text style={styles.heroSub}>{subtitle}</Text>
      </View>
    </View>
  );

  if (image) {
    return (
      <ImageBackground source={image} style={styles.hero} imageStyle={{ borderRadius: 20 }}>
        <View style={styles.heroScrim} />
        {content}
      </ImageBackground>
    );
  }
  return <View style={[styles.hero, { backgroundColor: C.primary }]}>{content}</View>;
}

/** Logo chip + brand name. */
export function BrandHeader({ onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Go to home"
      style={({ pressed }) => [styles.brandRow, pressed && styles.linkPressed]}
    >
      <View style={styles.logoChip}>
        <Image source={logo} style={styles.logoImg} resizeMode="contain" />
      </View>
      <Text style={styles.brandName}>Skool Box</Text>
    </Pressable>
  );
}

/** Labelled input with a focus ring, optional icon, prefix, right slot and inline message. */
export function Field({
  label,
  icon: Icon,
  prefix,
  right,
  error,
  helper,
  helperTone,
  inputRef,
  style,
  onFocus,
  onBlur,
  ...rest
}) {
  const [focused, setFocused] = useState(false);
  const iconColor = error ? C.error : focused ? C.primary : C.faint;
  const message = error || helper;

  return (
    <View style={styles.fieldGroup}>
      {!!label && <Text style={styles.label}>{label}</Text>}
      <View
        style={[
          styles.inputWrap,
          focused && styles.inputFocused,
          !!error && styles.inputError,
        ]}
      >
        {!!Icon && <Icon size={16} color={iconColor} strokeWidth={1.9} />}
        {!!prefix && <Text style={styles.prefix}>{prefix}</Text>}
        <TextInput
          ref={inputRef}
          style={[styles.input, style]}
          placeholderTextColor={C.faint}
          selectionColor={C.primary}
          accessibilityLabel={label || rest.placeholder}
          onFocus={e => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={e => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
        />
        {right}
      </View>
      {!!message && (
        <Text
          style={[
            styles.helper,
            !!error && { color: C.error },
            !error && helperTone === 'success' && { color: C.success },
          ]}
        >
          {message}
        </Text>
      )}
    </View>
  );
}

/** Full-width blue pill. Greys out until the form is valid. */
export function PrimaryButton({ label, onPress, disabled, loading, arrow = true }) {
  const off = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled, busy: !!loading }}
      style={({ pressed }) => [
        styles.primaryBtn,
        disabled && !loading && styles.primaryBtnOff,
        pressed && !off && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={disabled ? C.faint : C.surface} />
      ) : (
        <>
          <Text style={[styles.primaryBtnText, disabled && styles.primaryBtnTextOff]}>
            {label}
          </Text>
          {arrow && (
            <ArrowRight
              size={16}
              color={disabled ? C.faint : C.surface}
              strokeWidth={1.9}
            />
          )}
        </>
      )}
    </Pressable>
  );
}

/** Segmented progress bar with step labels. */
export function StepBar({ index, labels }) {
  return (
    <View style={styles.stepBar} accessibilityLabel={`Step ${index + 1} of ${labels.length}`}>
      {labels.map((label, i) => {
        const done = i < index;
        const active = i === index;
        return (
          <View key={label} style={styles.stepCol}>
            <View style={[styles.stepTrack, (done || active) && styles.stepTrackOn]} />
            <View style={styles.stepLabelRow}>
              {done && <Check size={11} color={C.primary} strokeWidth={2.4} />}
              <Text
                style={[
                  styles.stepLabel,
                  active && styles.stepLabelActive,
                  done && styles.stepLabelDone,
                ]}
              >
                {label}
              </Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Six-box OTP input (one hidden field underneath, so SMS autofill works). */
export function OtpBoxes({ value, onChange, hasError }) {
  const ref = useRef(null);
  const [focused, setFocused] = useState(false);
  const activeIndex = Math.min(value.length, 5);

  return (
    <Pressable
      onPress={() => ref.current?.focus()}
      accessibilityLabel="6-digit code"
      style={styles.otpRow}
    >
      {Array.from({ length: 6 }).map((_, i) => {
        const active = focused && i === activeIndex;
        return (
          <View
            key={i}
            style={[
              styles.otpBox,
              !!value[i] && styles.otpBoxFilled,
              active && styles.otpBoxActive,
              hasError && styles.otpBoxError,
            ]}
          >
            <Text style={styles.otpChar}>{value[i] || ''}</Text>
          </View>
        );
      })}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={val => onChange(val.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        maxLength={6}
        autoFocus
        autoComplete="sms-otp"
        textContentType="oneTimeCode"
        caretHidden
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={styles.otpHidden}
      />
    </Pressable>
  );
}

/** Soft red message box. Children render under the message (for example a link). */
export function ErrorBox({ message, children }) {
  if (!message) return null;
  return (
    <View style={styles.errorBox} accessibilityRole="alert">
      <AlertCircle size={16} color={C.error} strokeWidth={1.9} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        <Text style={styles.errorText}>{message}</Text>
        {children}
      </View>
    </View>
  );
}

/** Small blue text link with a bigger tap area. */
export function LinkText({ children, onPress, disabled, tone = 'primary', style }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="link"
      hitSlop={{ top: 12, bottom: 12, left: 8, right: 8 }}
      style={({ pressed }) => [pressed && styles.linkPressed]}
    >
      <Text
        style={[
          styles.link,
          tone === 'muted' && { color: C.textSecondary },
          disabled && { color: C.faint },
          style,
        ]}
      >
        {children}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stepBar: { flexDirection: 'row', gap: 8 },
  stepCol: { flex: 1, gap: 6 },
  stepTrack: { height: 4, borderRadius: 2, backgroundColor: C.border },
  stepTrackOn: { backgroundColor: C.primary },
  stepLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  stepLabel: { fontSize: 12, fontWeight: '600', color: C.faint },
  stepLabelActive: { color: C.text },
  stepLabelDone: { color: C.primary },

  otpRow: { flexDirection: 'row', gap: 8 },
  otpBox: {
    flex: 1,
    height: 56,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  otpBoxFilled: { borderColor: C.textSecondary },
  otpBoxActive: { borderColor: C.primary, borderWidth: 1.5, backgroundColor: C.surface },
  otpBoxError: { borderColor: C.error, backgroundColor: C.dangerSoft },
  otpChar: { fontSize: 22, fontWeight: '800', color: C.text },
  otpHidden: { position: 'absolute', width: '100%', height: '100%', opacity: 0 },
  hero: { minHeight: 208, borderRadius: 20, overflow: 'hidden' },
  heroScrim: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(15,23,42,0.55)' },
  heroInner: { flex: 1, minHeight: 208, padding: 18, justifyContent: 'space-between', gap: 24 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroChips: { flexDirection: 'row', gap: 6 },
  heroChip: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { fontSize: 26, lineHeight: 31, fontWeight: '800', color: C.surface, letterSpacing: -0.4 },
  heroHighlight: { color: C.accent },
  heroSub: { fontSize: 13, lineHeight: 18, color: 'rgba(255,255,255,0.85)' },

  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'flex-start' },
  logoChip: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    padding: 4,
  },
  logoImg: { width: '100%', height: '100%' },
  brandName: { fontSize: 17, fontWeight: '800', color: C.text, letterSpacing: -0.3 },

  fieldGroup: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600', color: C.textSecondary },
  inputWrap: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.background,
  },
  inputFocused: { borderColor: C.primary, borderWidth: 1.5, backgroundColor: C.surface },
  inputError: { borderColor: C.error, backgroundColor: C.dangerSoft },
  prefix: {
    fontSize: 14,
    fontWeight: '600',
    color: C.muted,
    paddingRight: 10,
    borderRightWidth: 1,
    borderRightColor: C.border,
  },
  input: { flex: 1, paddingVertical: 12, fontSize: 14, color: C.textStrong },
  helper: { fontSize: 12, color: C.muted, marginLeft: 2 },

  primaryBtn: {
    minHeight: 48,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: C.primary,
  },
  primaryBtnOff: { backgroundColor: C.disabledFill },
  primaryBtnText: { fontSize: 14, fontWeight: '700', color: C.surface },
  primaryBtnTextOff: { color: C.faint },

  errorBox: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: C.dangerSoft,
  },
  errorText: { fontSize: 13, color: C.error },

  link: { fontSize: 13, fontWeight: '700', color: C.primary },
  pressed: { opacity: 0.85, transform: [{ scale: 0.97 }] },
  linkPressed: { opacity: 0.6 },
});