// src/components/Pulse.jsx  (skeleton block, replaces the web's shimmer)
import React, { useEffect, useRef } from 'react';
import { Animated } from 'react-native';

export default function Pulse({ style }) {
  const v = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.5, duration: 700, useNativeDriver: true }),
      ]),
    );
    a.start();
    return () => a.stop();
  }, [v]);
  return <Animated.View style={[{ backgroundColor: '#DDE6F7', opacity: v }, style]} />;
}
