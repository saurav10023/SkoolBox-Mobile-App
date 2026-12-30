// src/screens/HomeScreen.jsx
// The Navbar is the stack header (see RootNavigator).
// Home reports its scroll position via NavbarContext's native Animated.Value (no re-renders on scroll).

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { InteractionManager, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRoute } from '@react-navigation/native';
import { useNavbarState } from '@/context/NavbarContext';
import Hero from '@/components/Hero';
import UniformSection from '@/components/UniformSection';
import BagSection from '@/components/BagSection';
import SocksSection from '@/components/SocksSection';
import Footer from '@/components/Footer';

export default function HomeScreen() {
  const route = useRoute();
  const { setScrolled, registerSectionHandler } = useNavbarState();

  const scrollRef = useRef(null);
  const uniformRef = useRef(null);
  const socksRef = useRef(null);
  const bagRef = useRef(null);
  const positions = useRef({});
  const offsetY = useRef(0);
  const mountedRef = useRef(true);
  const refreshingRef = useRef(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleRefresh = useCallback(async () => {
    if (refreshingRef.current) return;
    refreshingRef.current = true;
    setRefreshing(true);
    try {
      await Promise.allSettled([
        uniformRef.current?.refetch?.(),
        socksRef.current?.refetch?.(),
        bagRef.current?.refetch?.(),
      ]);
    } finally {
      refreshingRef.current = false;
      if (mountedRef.current) setRefreshing(false);
    }
  }, []);

  const scrollToSection = useCallback(id => {
    const key = id === 'stationery' ? 'socks' : id; // until Stationery is ported
    const y = positions.current[key];
    if (typeof y !== 'number') return;
    scrollRef.current?.scrollTo({ x: 0, y: Math.max(0, y), animated: true });
  }, []);

  const scrollToTop = useCallback(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, []);

  // Keep the latest function in a ref so the focus effect doesn't re-register on every change
  const scrollFnRef = useRef(scrollToSection);
  scrollFnRef.current = scrollToSection;

  // Register with the navbar only while Home is focused; reset divider when leaving
  useFocusEffect(
    useCallback(() => {
      registerSectionHandler(id => scrollFnRef.current(id));
      setScrolled(offsetY.current > 12);
      return () => {
        registerSectionHandler(null);
        setScrolled(false);
      };
    }, [registerSectionHandler, setScrolled]),
  );

  // Another screen's navbar sends { scrollTo: 'stationery' } when it navigates here
  useEffect(() => {
    const id = route.params?.scrollTo;
    if (!id) return undefined;
    const task = InteractionManager.runAfterInteractions(() => {
      scrollFnRef.current(id);
    });
    return () => task.cancel();
  }, [route.params?.scrollTo]);

  const onScroll = useCallback(
    e => {
      offsetY.current = e.nativeEvent.contentOffset.y;
      setScrolled(offsetY.current > 12);
    },
    [setScrolled],
  );

  const trackUniform = useCallback(e => {
    positions.current.uniform = e.nativeEvent.layout.y;
  }, []);
  const trackSocks = useCallback(e => {
    positions.current.socks = e.nativeEvent.layout.y;
  }, []);
  const trackBags = useCallback(e => {
    positions.current.bags = e.nativeEvent.layout.y;
  }, []);

  return (
    <View style={styles.page}>
      <ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={32}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={['#2563EB']}
            tintColor="#2563EB"
          />
        }
      >
        <Hero onSectionPress={scrollToSection} onRefresh={handleRefresh} refreshing={refreshing} />
        <View collapsable={false} onLayout={trackUniform}>
          <UniformSection ref={uniformRef} />
        </View>
        <View collapsable={false} onLayout={trackSocks}>
          <SocksSection ref={socksRef} />
        </View>
        <View collapsable={false} onLayout={trackBags}>
          <BagSection ref={bagRef} />
        </View>
        <Footer
          variant="full"
          onSectionPress={scrollToSection}
          onBackToTop={scrollToTop}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F8FAFC' },
  scrollContent: { flexGrow: 1 },
});
