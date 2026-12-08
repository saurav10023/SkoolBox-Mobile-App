// src/components/CommingSoon.jsx
// Temporary placeholder. Replace each one as you port the real screen.
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export const ComingSoon = ({ title }) => (
  <View style={styles.box}>
    <Text style={styles.title}>{title}</Text>
    <Text style={styles.sub}>Not ported yet</Text>
  </View>
);

const styles = StyleSheet.create({
  box: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  title: { fontSize: 20, fontWeight: '700', color: '#111827' },
  sub: { marginTop: 4, color: '#6b7280' },
});
