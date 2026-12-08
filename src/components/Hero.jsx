// src/components/Hero.jsx
// Compact mobile hero: location, banner with CTA, category shortcuts.
import React from 'react';
import { ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  ArrowRight,
  Backpack,
  Footprints,
  LayoutGrid,
  MapPin,
  PenLine,
  Shirt,
  ShieldCheck,
} from 'lucide-react-native';
import Reveal from '@/components/Reveal';

const hero = require('@/images/hero.webp');

const COLORS = {
  primary: '#2563EB',
  primarySoft: '#EFF6FF',
  text: '#111827',
  muted: '#6B7280',
  white: '#FFFFFF',
  accent: '#FBBF24',
};

const shortcuts = [
  { id: 'uniform', label: 'Uniforms', Icon: Shirt },
  { id: 'bags', label: 'Bags', Icon: Backpack },
  { id: 'stationery', label: 'Stationery', Icon: PenLine },
  { id: 'socks', label: 'Socks', Icon: Footprints },
  { id: 'shop', label: 'All', Icon: LayoutGrid },
];

export default function Hero({ onSectionPress }) {
  const navigation = useNavigation();
  const goShop = () => navigation.navigate('Catalog');

  return (
    <View style={styles.root}>
      <Reveal>
        <View style={styles.location}>
          <MapPin size={14} color={COLORS.primary} />
          <Text style={styles.locationText}>Now serving Gumla district</Text>
        </View>
      </Reveal>

      <Reveal delay={80}>
        <ImageBackground source={hero} style={styles.banner} imageStyle={styles.bannerImage}>
          <View style={styles.overlay}>
            <Text style={styles.title}>
              Everything for{'\n'}
              <Text style={styles.titleAccent}>school days</Text>
            </Text>
            <Text style={styles.subtitle}>Uniforms, bags and stationery, delivered.</Text>
            <Pressable
              onPress={goShop}
              accessibilityRole="button"
              style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            >
              <Text style={styles.buttonText}>Shop now</Text>
              <ArrowRight size={16} color={COLORS.text} />
            </Pressable>
          </View>
        </ImageBackground>
      </Reveal>

      <Reveal delay={160}>
        <View style={styles.shortcuts}>
          {shortcuts.map(({ id, label, Icon }) => (
            <Pressable
              key={id}
              onPress={() => (id === 'shop' ? goShop() : onSectionPress(id))}
              accessibilityRole="button"
              accessibilityLabel={label}
              style={({ pressed }) => [styles.shortcut, pressed && styles.pressed]}
            >
              <View style={styles.iconBox}>
                <Icon size={22} color={COLORS.primary} strokeWidth={1.9} />
              </View>
              <Text style={styles.shortcutLabel} numberOfLines={1}>
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
      </Reveal>

      <Reveal delay={240}>
        <View style={styles.trust}>
          <ShieldCheck size={14} color={COLORS.muted} />
          <Text style={styles.trustText}>Quality-checked school essentials</Text>
        </View>
      </Reveal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: COLORS.white, paddingHorizontal: 16, paddingVertical: 12, gap: 14 },

  location: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  locationText: { fontSize: 12, fontWeight: '600', color: COLORS.muted },

  banner: { minHeight: 200 },
  bannerImage: { borderRadius: 20 },
  overlay: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    alignItems: 'flex-start',
    padding: 18,
    borderRadius: 20,
    backgroundColor: 'rgba(15,23,42,0.55)',
  },
  title: { fontSize: 26, lineHeight: 31, fontWeight: '800', color: COLORS.white, letterSpacing: -0.4 },
  titleAccent: { color: COLORS.accent },
  subtitle: { marginTop: 4, fontSize: 13, color: 'rgba(255,255,255,0.9)' },
  button: {
    marginTop: 14,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    borderRadius: 999,
    backgroundColor: COLORS.white,
  },
  buttonText: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },

  shortcuts: { flexDirection: 'row' },
  shortcut: { flex: 1, alignItems: 'center', gap: 6 },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primarySoft,
  },
  shortcutLabel: { fontSize: 11, fontWeight: '600', color: COLORS.text },

  trust: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  trustText: { fontSize: 12, color: COLORS.muted },
});