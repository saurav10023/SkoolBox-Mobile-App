// src/components/SplashLoader.jsx
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import useReduceMotion from '@/hooks/useReduceMotion';

const logo = require('@/images/logo.webp');

const TRACK_W = 148;
const BAR_W = 56;

export default function SplashLoader() {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();

  const slide = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (reduceMotion) {
      slide.setValue(0.35);
      pulse.setValue(1);
      return undefined;
    }

    const barLoop = Animated.loop(
      Animated.timing(slide, {
        toValue: 1,
        duration: 1100,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1.06,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );

    barLoop.start();
    pulseLoop.start();

    return () => {
      barLoop.stop();
      pulseLoop.stop();
    };
  }, [reduceMotion, slide, pulse]);

  const translateX = slide.interpolate({
    inputRange: [0, 1],
    outputRange: [-BAR_W, TRACK_W],
  });

  return (
    <View
      style={[
        styles.page,
        { paddingTop: insets.top, paddingBottom: Math.max(insets.bottom, 20) },
      ]}
      accessible
      accessibilityLabel="Loading Skool Box"
    >
      <View style={styles.center}>
        <Animated.View style={[styles.halo, { transform: [{ scale: pulse }] }]}>
          <View style={styles.logoCard}>
            <Image source={logo} style={styles.logo} resizeMode="contain" />
          </View>
        </Animated.View>

        <View style={styles.brandBlock}>
          <Text style={styles.brandTitle}>Skool Box</Text>
          <Text style={styles.brandSub}>Gumla · School Essentials</Text>
        </View>

        <View style={styles.track}>
          <Animated.View style={[styles.bar, { transform: [{ translateX }] }]} />
        </View>
      </View>

      <Text style={styles.footerText}>Getting your store ready…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  halo: {
    width: 112,
    height: 112,
    borderRadius: 34,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoCard: {
    width: 84,
    height: 84,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EEF2F7',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  logo: {
    width: 58,
    height: 58,
    borderRadius: 14,
  },
  brandBlock: {
    alignItems: 'center',
    gap: 3,
  },
  brandTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#111827',
    letterSpacing: -0.4,
  },
  brandSub: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
  },
  track: {
    width: TRACK_W,
    height: 4,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
    marginTop: 4,
  },
  bar: {
    width: BAR_W,
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#2563EB',
  },
  footerText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#9CA3AF',
  },
});
