// src/hooks/useReduceMotion.js
import { useSyncExternalStore } from 'react';
import { AccessibilityInfo } from 'react-native';

let currentReduceMotion = false;
let initialized = false;
const listeners = new Set();

function ensureSubscribed() {
  if (initialized) return;
  initialized = true;

  AccessibilityInfo.isReduceMotionEnabled()
    .then(value => {
      const next = !!value;
      if (next !== currentReduceMotion) {
        currentReduceMotion = next;
        listeners.forEach(fn => fn());
      }
    })
    .catch(() => {});

  AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
    const next = !!value;
    if (next !== currentReduceMotion) {
      currentReduceMotion = next;
      listeners.forEach(fn => fn());
    }
  });
}

function subscribe(listener) {
  ensureSubscribed();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  ensureSubscribed();
  return currentReduceMotion;
}

// Shared subscription across all components (avoids per-mount native bridge calls)
export default function useReduceMotion() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
