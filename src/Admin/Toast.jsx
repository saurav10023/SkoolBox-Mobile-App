// src/admin/Toast.jsx
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AlertCircle, CheckCircle, X } from 'lucide-react-native';

export default function Toast({ msg, type = 'success', onClose }) {
  const isSuccess = type === 'success';
  const color = isSuccess ? '#15803D' : '#B91C1C';
  const Icon = isSuccess ? CheckCircle : AlertCircle;

  return (
    // Sits just above the bottom bar, so no safe-area offset is needed
    <View
      style={[styles.wrap, isSuccess ? styles.success : styles.error]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Icon size={18} color={color} />
      <Text style={[styles.text, { color }]}>{msg}</Text>
      <Pressable
        onPress={onClose}
        hitSlop={14}
        accessibilityRole="button"
        accessibilityLabel="Dismiss message"
      >
        <X size={16} color={color} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    bottom: 8,
    left: 16,
    right: 16,
    maxWidth: 528,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 999,
    borderWidth: 1,
    elevation: 3,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  success: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  error: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  text: { flex: 1, fontSize: 13, fontWeight: '600' },
});