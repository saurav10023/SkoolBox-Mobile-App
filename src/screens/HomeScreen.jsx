// src/screens/HomeScreen.jsx
// The Navbar is now the stack header (see RootNavigator), so Home no longer renders it.
// Home only reports its scroll position and exposes scrollToSection through NavbarContext.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useFocusEffect, useRoute } from '@react-navigation/native';
import { useNavbarHeight } from '@/components/Navbar';
import { useNavbarState } from '@/context/NavbarContext';
import Hero from '@/components/Hero';
import UniformSection from '@/components/UniformSection';
import BagSection from '@/components/BagSection';
import SocksSection from '@/components/SocksSection';
import Footer from '@/components/Footer';

export default function HomeScreen() {
  const route = useRoute();
  const navH = useNavbarHeight();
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

  const scrollToSection = useCallback(
    id => {
      const key = id === 'stationery' ? 'socks' : id; // until Stationery is ported
      const y = positions.current[key];
      if (typeof y !== 'number') return;
      scrollRef.current?.scrollTo({ x: 0, y: Math.max(0, y - navH), animated: true });
    },
    [navH],
  );

  // Keep the latest function in a ref so the focus effect doesn't re-register on every change
  const scrollFnRef = useRef(scrollToSection);
  scrollFnRef.current = scrollToSection;

  // Register with the navbar only while Home is focused; reset the capsule when leaving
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
    if (!id) return;
    const t = setTimeout(() => scrollFnRef.current(id), 400);
    return () => clearTimeout(t);
  }, [route.params?.scrollTo]);

  const onScroll = e => {
    offsetY.current = e.nativeEvent.contentOffset.y;
    setScrolled(offsetY.current > 12);
  };

  const track = id => e => {
    positions.current[id] = e.nativeEvent.layout.y;
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ flexGrow: 1, paddingTop: navH }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            progressViewOffset={navH}
            colors={['#2563EB']}
            tintColor="#2563EB"
          />
        }
      >
        <Hero onSectionPress={scrollToSection} onRefresh={handleRefresh} refreshing={refreshing} />
        <View collapsable={false} onLayout={track('uniform')}>
          <UniformSection ref={uniformRef} />
        </View>
        <View collapsable={false} onLayout={track('socks')}>
          <SocksSection ref={socksRef} />
        </View>
        <View collapsable={false} onLayout={track('bags')}>
          <BagSection ref={bagRef} />
        </View>
        <Footer
          variant="full"
          onSectionPress={scrollToSection}
          onBackToTop={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
        />
      </ScrollView>
    </View>
  );
}
