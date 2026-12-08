// src/context/NavbarContext.jsx
import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

const NavbarContext = createContext(null);

export const NavbarProvider = ({ children }) => {
  const [scrolled, setScrolledState] = useState(false);
  const handler = useRef(null);

  const setScrolled = useCallback(v => setScrolledState(prev => (prev === v ? prev : v)), []);
  const registerSectionHandler = useCallback(fn => {
    handler.current = fn;
  }, []);
  const scrollToSection = useCallback(id => {
    if (!handler.current) return false;
    handler.current(id);
    return true;
  }, []);

  const value = useMemo(
    () => ({ scrolled, setScrolled, registerSectionHandler, scrollToSection }),
    [scrolled, setScrolled, registerSectionHandler, scrollToSection],
  );
  return <NavbarContext.Provider value={value}>{children}</NavbarContext.Provider>;
};

export const useNavbarState = () => {
  const ctx = useContext(NavbarContext);
  if (!ctx) throw new Error('useNavbarState must be used inside NavbarProvider');
  return ctx;
};
