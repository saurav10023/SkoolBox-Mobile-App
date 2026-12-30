// src/components/Reveal.jsx
// Snappy fade-up entrance for key screen sections.
import React, { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import useReduceMotion from '@/hooks/useReduceMotion';

export default function Reveal({ children, delay = 0, style }) {
  const reduce = useReduceMotion();
  const v = useRef(new Animated.Value(reduce ? 1 : 0)).current;

  useEffect(() => {
    if (reduce) {
      v.setValue(1);
      return undefined;
    }
    const clampedDelay = Math.min(Math.max(0, delay), 140);
    const anim = Animated.timing(v, {
      toValue: 1,
      duration: 220,
      delay: clampedDelay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
      isInteraction: false,
    });
    anim.start();
    return () => anim.stop();
  }, [reduce, delay, v]);

  if (reduce) {
    return <Animated.View style={style}>{children}</Animated.View>;
  }

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: v,
          transform: [
            {
              translateY: v.interpolate({
                inputRange: [0, 1],
                outputRange: [8, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
