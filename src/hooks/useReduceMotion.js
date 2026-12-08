// src/hooks/useReduceMotion.js
import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

// Same idea as prefers-reduced-motion on the web
export default function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(v => mounted && setReduce(v));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);
  return reduce;
}
