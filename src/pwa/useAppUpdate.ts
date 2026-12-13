import { useCallback, useEffect, useRef } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { saveBeforeReload } from '../storage/local';

const UPDATE_INTERVAL_MS = 60 * 60 * 1000;

export interface AppUpdateState {
  needRefresh: boolean;
  offlineReady: boolean;
  applyUpdate: () => Promise<void>;
  dismiss: () => void;
}

export function useAppUpdate(): AppUpdateState {
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_swUrl: string, registration: ServiceWorkerRegistration | undefined) {
      registrationRef.current = registration ?? null;
    },
  });

  useEffect(() => {
    const checkUpdate = (): void => {
      const reg = registrationRef.current;
      if (reg && navigator.onLine) {
        void reg.update();
      }
    };

    const handleVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') {
        checkUpdate();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    const intervalId = window.setInterval(checkUpdate, UPDATE_INTERVAL_MS);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.clearInterval(intervalId);
    };
  }, []);

  const applyUpdate = useCallback(async (): Promise<void> => {
    saveBeforeReload();
    await updateServiceWorker(true);
  }, [updateServiceWorker]);

  const dismiss = useCallback((): void => {
    setNeedRefresh(false);
    setOfflineReady(false);
  }, [setNeedRefresh, setOfflineReady]);

  return {
    needRefresh,
    offlineReady,
    applyUpdate,
    dismiss,
  };
}