// src/components/Reveal.jsx
// Fade-up entrance (the web's `.reveal` / `uf-enter`).
import React, { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import useReduceMotion from '@/hooks/useReduceMotion';

export default function Reveal({ children, delay = 0, style }) {
  const reduce = useReduceMotion();
  const v = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduce) {
      v.setValue(1);
      return;
    }
    const anim = Animated.timing(v, {
      toValue: 1,
      duration: 600,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [reduce, delay, v]);

  return (
    <Animated.View
      style={[
        style,
        { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] },
      ]}
    >
      {children}
    </Animated.View>
  );
}
