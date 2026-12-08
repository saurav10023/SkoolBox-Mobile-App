// src/components/AppAlertModal.jsx
import React from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react-native';

const TONES = {
  danger: {
    iconBg: '#FEF2F2',
    iconColor: '#DC2626',
    btnBg: '#DC2626',
    DefaultIcon: AlertCircle,
  },
  warning: {
    iconBg: '#FEF3C7',
    iconColor: '#B45309',
    btnBg: '#2563EB',
    DefaultIcon: AlertTriangle,
  },
  info: {
    iconBg: '#EFF6FF',
    iconColor: '#2563EB',
    btnBg: '#2563EB',
    DefaultIcon: Info,
  },
  success: {
    iconBg: '#F0FDF4',
    iconColor: '#15803D',
    btnBg: '#2563EB',
    DefaultIcon: CheckCircle2,
  },
};

export default function AppAlertModal({
  visible,
  title,
  message,
  tone = 'info',
  icon,
  confirmLabel = 'OK',
  cancelLabel,
  loading = false,
  onConfirm,
  onCancel,
}) {
  const insets = useSafeAreaInsets();
  const palette = TONES[tone] || TONES.info;
  const Icon = icon || palette.DefaultIcon;
  const hasCancel = !!cancelLabel;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => {
        if (!loading) onCancel?.();
      }}
    >
      <View style={[styles.backdrop, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <Pressable
          style={styles.backdropTouch}
          onPress={() => {
            if (!loading) onCancel?.();
          }}
          accessibilityLabel="Dismiss dialog"
        />
        <View style={styles.card} accessibilityViewIsModal accessibilityRole="alert">
          <View style={[styles.iconCircle, { backgroundColor: palette.iconBg }]}>
            <Icon size={24} color={palette.iconColor} strokeWidth={2} />
          </View>

          {!!title && <Text style={styles.title}>{title}</Text>}
          {!!message && <Text style={styles.message}>{message}</Text>}

          <View style={styles.actions}>
            {hasCancel && (
              <Pressable
                onPress={onCancel}
                disabled={loading}
                accessibilityRole="button"
                style={({ pressed }) => [
                  styles.btn,
                  styles.cancelBtn,
                  loading && styles.dim,
                  pressed && !loading && styles.pressed,
                ]}
              >
                <Text style={styles.cancelText}>{cancelLabel}</Text>
              </Pressable>
            )}

            <Pressable
              onPress={onConfirm}
              disabled={loading}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.btn,
                { backgroundColor: palette.btnBg },
                loading && styles.dim,
                pressed && !loading && styles.pressed,
              ]}
            >
              {loading && <ActivityIndicator size="small" color="#FFFFFF" />}
              <Text style={styles.confirmText}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  backdropTouch: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    alignItems: 'center',
    padding: 22,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EEF2F7',
    elevation: 8,
    shadowColor: '#0F172A',
    shadowOpacity: 0.12,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#111827',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  message: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
    color: '#6B7280',
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    alignSelf: 'stretch',
    marginTop: 20,
  },
  btn: {
    flex: 1,
    minHeight: 46,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  cancelBtn: {
    backgroundColor: '#F1F5F9',
  },
  cancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#374151',
  },
  confirmText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.97 }],
  },
  dim: {
    opacity: 0.6,
  },
});
