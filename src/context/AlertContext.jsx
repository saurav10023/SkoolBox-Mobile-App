// src/context/AlertContext.jsx
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import AppAlertModal from '@/components/AppAlertModal';

const AlertContext = createContext(null);

export const AlertProvider = ({ children }) => {
  const [alertState, setAlertState] = useState(null);
  const [busy, setBusy] = useState(false);

  const showAlert = useCallback(options => {
    setBusy(false);
    setAlertState(options);
  }, []);

  const hideAlert = useCallback(() => {
    if (busy) return;
    setAlertState(null);
  }, [busy]);

  const handleConfirm = useCallback(async () => {
    const current = alertState;
    if (!current?.onConfirm) {
      setAlertState(null);
      return;
    }
    setBusy(true);
    try {
      await current.onConfirm();
      setAlertState(prev => (prev === current ? null : prev));
    } finally {
      setBusy(false);
    }
  }, [alertState]);

  const value = useMemo(() => ({ showAlert, hideAlert }), [showAlert, hideAlert]);

  return (
    <AlertContext.Provider value={value}>
      {children}
      <AppAlertModal
        visible={!!alertState}
        title={alertState?.title}
        message={alertState?.message}
        tone={alertState?.tone}
        icon={alertState?.icon}
        confirmLabel={alertState?.confirmLabel || 'OK'}
        cancelLabel={alertState?.cancelLabel}
        loading={busy}
        onConfirm={handleConfirm}
        onCancel={hideAlert}
      />
    </AlertContext.Provider>
  );
};

export const useAppAlert = () => {
  const ctx = useContext(AlertContext);
  if (!ctx) throw new Error('useAppAlert must be used within an AlertProvider');
  return ctx;
};
