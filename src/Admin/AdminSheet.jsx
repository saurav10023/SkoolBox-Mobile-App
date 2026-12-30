// src/admin/AdminSheet.jsx
// Shared modal shell: bottom sheet on phones, centred dialog on tablets and wide screens.
import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import { COLORS } from './productUtils';

export default function AdminSheet({
  title,
  subtitle,
  onClose,
  headerRight,
  footer,
  scroll = true,
  children,
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isWide = width >= 600 && height >= 500;

  return (
    <Modal
      visible
      transparent
      animationType={isWide ? 'fade' : 'slide'}
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={[
          styles.backdrop,
          isWide && styles.backdropWide,
          { paddingTop: insets.top + 12, paddingLeft: insets.left, paddingRight: insets.right },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
        <View style={[styles.sheet, isWide && styles.sheetWide]}>
          {!isWide && <View style={styles.handle} />}
          <View style={styles.header}>
            <View style={styles.flex1}>
              <Text style={styles.title} numberOfLines={2}>{title}</Text>
              {!!subtitle && <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>}
            </View>
            {headerRight}
            <Pressable
              onPress={onClose}
              style={styles.iconBtn}
              hitSlop={4}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <X size={18} color={COLORS.body} />
            </Pressable>
          </View>

          {scroll ? (
            <ScrollView
              style={styles.shrink}
              contentContainerStyle={styles.body}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          ) : (
            <View style={styles.shrink}>{children}</View>
          )}

          {footer ? (
            <View
              style={[styles.footer, { paddingBottom: isWide ? 14 : Math.max(insets.bottom, 14) }]}
            >
              {footer}
            </View>
          ) : (
            <View style={{ height: isWide ? 8 : insets.bottom }} />
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export const sheetStyles = StyleSheet.create({
  primaryBtn: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, backgroundColor: COLORS.primary },
  primaryText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  secondaryBtn: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 999, backgroundColor: COLORS.chip },
  secondaryText: { fontSize: 14, fontWeight: '700', color: COLORS.body },
  disabled: { opacity: 0.5 },
});

const styles = StyleSheet.create({
  flex1: { flex: 1 },
  shrink: { flexShrink: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,23,42,0.45)' },
  backdropWide: { justifyContent: 'center', alignItems: 'center', paddingBottom: 12 },
  sheet: { width: '100%', maxHeight: '100%', backgroundColor: COLORS.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  sheetWide: { maxWidth: 560, borderRadius: 24 },
  handle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1', alignSelf: 'center', marginTop: 10 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.border },
  title: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3, color: COLORS.text },
  subtitle: { fontSize: 12, color: COLORS.muted, marginTop: 2 },
  iconBtn: { width: 40, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.chip },
  body: { padding: 16, gap: 12 },
  footer: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: COLORS.border },
});