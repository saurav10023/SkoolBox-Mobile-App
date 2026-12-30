// src/context/NavbarContext.jsx
import React, { createContext, useCallback, useContext, useMemo, useRef } from 'react';
import { Animated } from 'react-native';

const NavbarContext = createContext(null);

export const NavbarProvider = ({ children }) => {
  const scrollProgress = useRef(new Animated.Value(0)).current;
  const scrolledRef = useRef(false);
  const handler = useRef(null);

  // Drives the navbar divider natively without triggering React re-renders during scroll
  const setScrolled = useCallback(
    v => {
      const next = !!v;
      if (scrolledRef.current === next) return;
      scrolledRef.current = next;
      Animated.timing(scrollProgress, {
        toValue: next ? 1 : 0,
        duration: 150,
        useNativeDriver: true,
        isInteraction: false,
      }).start();
    },
    [scrollProgress],
  );

  const registerSectionHandler = useCallback(fn => {
    handler.current = fn;
  }, []);

  const scrollToSection = useCallback(id => {
    if (!handler.current) return false;
    handler.current(id);
    return true;
  }, []);

  const value = useMemo(
    () => ({ scrollProgress, setScrolled, registerSectionHandler, scrollToSection }),
    [scrollProgress, setScrolled, registerSectionHandler, scrollToSection],
  );
  return <NavbarContext.Provider value={value}>{children}</NavbarContext.Provider>;
};

export const useNavbarState = () => {
  const ctx = useContext(NavbarContext);
  if (!ctx) throw new Error('useNavbarState must be used inside NavbarProvider');
  return ctx;
};
