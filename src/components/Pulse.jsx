// src/components/Pulse.jsx  (skeleton block, shares a single native loop across all instances)
import React, { useEffect } from 'react';
import { Animated, Easing } from 'react-native';
import useReduceMotion from '@/hooks/useReduceMotion';

const sharedOpacity = new Animated.Value(0.6);
let activeCount = 0;
let sharedLoop = null;

function startSharedLoop() {
  if (sharedLoop) return;
  sharedOpacity.setValue(0.48);
  sharedLoop = Animated.loop(
    Animated.sequence([
      Animated.timing(sharedOpacity, {
        toValue: 1,
        duration: 680,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
        isInteraction: false,
      }),
      Animated.timing(sharedOpacity, {
        toValue: 0.48,
        duration: 680,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
        isInteraction: false,
      }),
    ]),
  );
  sharedLoop.start();
}

function stopSharedLoop() {
  if (!sharedLoop) return;
  sharedLoop.stop();
  sharedLoop = null;
}

export default function Pulse({ style }) {
  const reduceMotion = useReduceMotion();

  useEffect(() => {
    if (reduceMotion) return undefined;
    activeCount += 1;
    startSharedLoop();
    return () => {
      activeCount = Math.max(0, activeCount - 1);
      if (activeCount === 0) {
        stopSharedLoop();
      }
    };
  }, [reduceMotion]);

  return (
    <Animated.View
      style={[
        styles.base,
        { opacity: reduceMotion ? 0.75 : sharedOpacity },
        style,
      ]}
    />
  );
}

const styles = {
  base: { backgroundColor: '#DDE6F7' },
};
