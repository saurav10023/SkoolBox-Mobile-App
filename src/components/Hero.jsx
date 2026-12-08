// src/components/Hero.jsx  (port of Hero.jsx)
// `onSectionPress(id)` replaces document.getElementById(id).scrollIntoView():
// the Home screen owns the ScrollView, so it decides how to scroll to a section.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import {
  ArrowRight,
  Backpack,
  Footprints,
  PenLine,
  Shirt,
  ShieldCheck,
  ShoppingBag,
  Star,
} from 'lucide-react-native';
import Reveal from '@/components/Reveal';
import useReduceMotion from '@/hooks/useReduceMotion';

const hero = require('@/images/hero.webp');

const categories = [
  { label: 'Uniforms', Icon: Shirt, id: 'uniform' },
  { label: 'Bags', Icon: Backpack, id: 'bags' },
  { label: 'Stationery', Icon: PenLine, id: 'stationery' },
  { label: 'Socks', Icon: Footprints, id: 'socks' },
];

const waveIcons = [
  { Icon: Shirt, id: 'uniform', label: 'Uniforms', to: 'section' },
  { Icon: Backpack, id: 'bags', label: 'Bags', to: 'section' },
  { Icon: PenLine, id: 'stationery', label: 'Stationery', to: 'section' },
  { Icon: Footprints, id: 'socks', label: 'Socks', to: 'section' },
  { Icon: ShoppingBag, id: 'shop', label: 'Shop all', to: 'products' },
];

const BLUE = '#2563EB';

/* Bobbing badge (the web's waveLift keyframes) */
const WaveBadge = ({ Icon, label, index, onPress, reduce }) => {
  const y = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(y, { toValue: -11, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(y, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    );
    const t = setTimeout(() => loop.start(), index * 180);
    return () => {
      clearTimeout(t);
      loop.stop();
    };
  }, [reduce, index, y]);

  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <Animated.View style={{ alignItems: 'center', transform: [{ translateY: y }] }}>
        <View style={styles.waveBadge}>
          <Icon size={19} color="#1D4ED8" strokeWidth={2.1} />
        </View>
        <View style={styles.waveShadow} />
      </Animated.View>
    </Pressable>
  );
};

/* Infinite category rail (the web's marquee) */
const CategoryRail = ({ onPress, reduce }) => {
  const x = useRef(new Animated.Value(0)).current;
  const [copyW, setCopyW] = useState(0);

  useEffect(() => {
    if (reduce || copyW <= 0) return;
    x.setValue(0);
    const loop = Animated.loop(
      Animated.timing(x, { toValue: -copyW, duration: 26000, easing: Easing.linear, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [reduce, copyW, x]);

  // two categories-sets per copy so one copy is wider than a phone screen
  const copy = [...categories, ...categories];

  const renderCopy = (key, measure) => (
    <View
      key={key}
      style={styles.railCopy}
      onLayout={measure ? e => setCopyW(e.nativeEvent.layout.width) : undefined}
    >
      {copy.map(({ label, Icon, id }, i) => (
        <View key={`${label}-${i}`} style={styles.railItemWrap}>
          <Pressable onPress={() => onPress(id)} style={styles.railItem}>
            <View style={styles.railChip}>
              <Icon size={15} color="#fff" strokeWidth={2.25} />
            </View>
            <Text style={styles.railLabel}>{label}</Text>
          </Pressable>
          <View style={styles.railDivider} />
        </View>
      ))}
    </View>
  );

  return (
    <View style={styles.rail}>
      <View style={{ overflow: 'hidden' }}>
        <Animated.View style={{ flexDirection: 'row', transform: [{ translateX: x }] }}>
          {renderCopy('a', true)}
          {renderCopy('b')}
        </Animated.View>
      </View>
    </View>
  );
};

export default function Hero({ onSectionPress }) {
  const navigation = useNavigation();
  const reduce = useReduceMotion();

  const goShop = () => navigation.navigate('Catalog');

  let r = 0; // sequential stagger, like the web's i * 90ms

  return (
    <View style={styles.root}>
      {/* soft brand blobs */}
      <View style={[styles.blob, styles.blobBlue]} pointerEvents="none" />
      <View style={[styles.blob, styles.blobAmber]} pointerEvents="none" />

      <View style={styles.content}>
        {/* Wave strip */}
        <Reveal delay={r++ * 90}>
          <View style={styles.waveRow}>
            {waveIcons.map(({ Icon, id, label, to }, i) => (
              <WaveBadge
                key={id}
                Icon={Icon}
                label={label}
                index={i}
                reduce={reduce}
                onPress={() => (to === 'products' ? goShop() : onSectionPress(id))}
              />
            ))}
          </View>
        </Reveal>

        {/* Location pill */}
        <Reveal delay={r++ * 90} style={{ alignItems: 'center' }}>
          <View style={styles.pill}>
            <View style={styles.dot} />
            <Text style={styles.pillText}>Now serving Gumla district</Text>
          </View>
        </Reveal>

        {/* Heading with highlighter underline */}
        <Reveal delay={r++ * 90}>
          <Text style={styles.h1}>Everything your child needs</Text>
          <View style={styles.hlWrap}>
            <View style={styles.hlBar} />
            <Text style={styles.h1}>for school</Text>
          </View>
        </Reveal>

        <Reveal delay={r++ * 90}>
          <Text style={styles.sub}>
            Uniforms, bags, stationery and more — sourced, checked and delivered with care, so
            parents don't have to run around town.
          </Text>
        </Reveal>

        <Reveal delay={r++ * 90}>
          <View style={styles.trust}>
            <ShieldCheck size={16} color="#3B82F6" />
            <Text style={styles.trustText}>Quality-checked essentials, packed for the full school year</Text>
          </View>
        </Reveal>

        {/* CTAs */}
        <Reveal delay={r++ * 90}>
          <View style={styles.ctaRow}>
            <Pressable onPress={goShop} style={({ pressed }) => [styles.btnPrimary, pressed && styles.pressed]}>
              <ShoppingBag size={17} color="#fff" />
              <Text style={styles.btnPrimaryText}>Shop now</Text>
            </Pressable>
            <Pressable
              onPress={() => onSectionPress('uniform')}
              style={({ pressed }) => [styles.btnSecondary, pressed && styles.pressed]}
            >
              <Text style={styles.btnSecondaryText}>Explore</Text>
              <ArrowRight size={15} color="#374151" />
            </Pressable>
          </View>
        </Reveal>

        {/* Photo */}
        <Reveal delay={r++ * 90}>
          <View style={styles.photoWrap}>
            <View style={styles.ring}>
              <View style={styles.photoClip}>
                <Image source={hero} style={styles.photo} resizeMode="cover" accessibilityLabel="School essentials" />
                <View style={styles.photoTint} pointerEvents="none" />
                <View style={styles.strip}>
                  <View style={styles.stripLeft}>
                    <View style={styles.chip}>
                      <ShieldCheck size={15} color="#1D4ED8" />
                    </View>
                    <View>
                      <Text style={styles.stripTitle}>New stock</Text>
                      <Text style={styles.stripSub}>Just arrived</Text>
                    </View>
                  </View>
                  <View style={styles.stars}>
                    {[1, 2, 3, 4, 5].map(i => (
                      <Star key={i} size={11} color="#FBBF24" fill="#FBBF24" />
                    ))}
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.floatCard}>
              <View style={styles.chip}>
                <ShoppingBag size={14} color="#1D4ED8" />
              </View>
              <Text style={styles.floatText}>{'Trusted by\nlocal parents'}</Text>
            </View>
          </View>
        </Reveal>
      </View>

      <CategoryRail onPress={onSectionPress} reduce={reduce} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#fff', overflow: 'hidden' },
  blob: { position: 'absolute', borderRadius: 999 },
  blobBlue: { top: -120, right: -80, width: 300, height: 300, backgroundColor: 'rgba(37,99,235,0.12)' },
  blobAmber: { bottom: 40, left: -90, width: 260, height: 260, backgroundColor: 'rgba(245,158,11,0.10)' },
  content: { paddingHorizontal: 20, paddingTop: 32, paddingBottom: 44, gap: 20 },

  waveRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 12 },
  waveBadge: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(219,234,254,0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    shadowColor: BLUE,
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  waveShadow: { width: 26, height: 5, marginTop: 6, borderRadius: 999, backgroundColor: 'rgba(37,99,235,0.2)' },

  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 1,
    borderColor: 'rgba(219,234,254,1)',
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: BLUE },
  pillText: { color: '#1D4ED8', fontSize: 12, fontWeight: '700' },

  h1: { fontSize: 36, fontWeight: '900', color: '#111827', lineHeight: 40, textAlign: 'center', letterSpacing: -0.5 },
  hlWrap: { alignSelf: 'center' },
  hlBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 2,
    height: 9,
    borderRadius: 999,
    backgroundColor: '#FBBF24',
  },

  sub: { fontSize: 15, color: '#6B7280', lineHeight: 23, textAlign: 'center', maxWidth: 360, alignSelf: 'center' },
  trust: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  trustText: { fontSize: 13, color: '#6B7280', flexShrink: 1 },

  ctaRow: { flexDirection: 'row', justifyContent: 'center', gap: 12, flexWrap: 'wrap' },
  btnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: BLUE,
    shadowColor: BLUE,
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  btnPrimaryText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  btnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.8)',
    borderWidth: 2,
    borderColor: '#E5E7EB',
  },
  btnSecondaryText: { color: '#374151', fontSize: 14, fontWeight: '700' },
  pressed: { transform: [{ scale: 0.96 }] },

  photoWrap: { marginTop: 12, marginBottom: 20 },
  ring: {
    padding: 3,
    borderRadius: 28,
    backgroundColor: 'rgba(147,197,253,0.75)',
    shadowColor: BLUE,
    shadowOpacity: 0.3,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 16 },
    elevation: 6,
  },
  photoClip: { borderRadius: 26, overflow: 'hidden' },
  photo: { width: '100%', height: 280 },
  photoTint: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(23,37,84,0.12)',
  },
  strip: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(15,23,42,0.45)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  stripLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stripTitle: { color: '#fff', fontSize: 12, fontWeight: '900' },
  stripSub: { color: 'rgba(239,246,255,0.85)', fontSize: 10 },
  stars: { flexDirection: 'row', gap: 3 },
  chip: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(219,234,254,0.95)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.8)',
  },
  floatCard: {
    position: 'absolute',
    bottom: -20,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.9)',
    shadowColor: BLUE,
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  floatText: { fontSize: 11, fontWeight: '700', color: '#374151', lineHeight: 14 },

  rail: { backgroundColor: '#1D4ED8', paddingVertical: 12 },
  railCopy: { flexDirection: 'row', alignItems: 'stretch' },
  railItemWrap: { flexDirection: 'row', alignItems: 'stretch' },
  railItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 28 },
  railChip: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  railLabel: { color: '#EFF6FF', fontSize: 13, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase' },
  railDivider: { width: StyleSheet.hairlineWidth, marginVertical: 8, backgroundColor: 'rgba(255,255,255,0.25)' },
});
