// src/admin/Toast.jsx
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, CheckCircle, X } from 'lucide-react-native';

export default function Toast({ msg, type = 'success', onClose }) {
  const insets = useSafeAreaInsets();
  const isSuccess = type === 'success';
  return (
    <View
      style={[
        styles.wrap,
        { bottom: Math.max(insets.bottom, 12) + 12 },
        isSuccess ? styles.success : styles.error,
      ]}
    >
      {isSuccess ? (
        <CheckCircle size={16} color="#15803D" />
      ) : (
        <AlertCircle size={16} color="#B91C1C" />
      )}
      <Text style={[styles.text, { color: isSuccess ? '#15803D' : '#B91C1C' }]}>
        {msg}
      </Text>
      <Pressable onPress={onClose} hitSlop={8}>
        <X size={14} color={isSuccess ? '#15803D' : '#B91C1C'} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    bottom: 24,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  success: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  error: { backgroundColor: '#FEF2F2', borderColor: '#FECACA' },
  text: { flex: 1, fontSize: 13, fontWeight: '600' },
});
