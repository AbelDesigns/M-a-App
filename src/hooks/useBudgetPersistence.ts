import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type SetStateAction,
} from 'react';
import { Capacitor } from '@capacitor/core';
import { BudgetState } from '../types/budget';
import {
  getMonthKeyFromDate,
  isValidDateKey,
  toLocalDateKey,
} from '../utils/budget';
import {
  hideNativeSplash,
  notifyNativeWidgets,
  registerAppResumeHandler,
} from '../utils/nativeAndroid';
import {
  createDemoState,
  createEmptyOnboardingState,
  loadBudgetState,
  loadBudgetStateNative,
  mergeWidgetExpenses,
  saveBudgetStateNative,
  waitForPendingNativeWrites,
} from '../utils/storage';

const RESUME_DEBOUNCE_MS = 500;

export function getMockDateFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const raw = new URLSearchParams(window.location.search).get('mockDate');
  return isValidDateKey(raw) ? raw : null;
}

export function getEffectiveTodayDate(): string {
  return getMockDateFromUrl() || toLocalDateKey(new Date());
}

export function getInitialBudgetState(): BudgetState {
  const realToday = toLocalDateKey(new Date());
  const params = new URLSearchParams(window.location.search);
  const autostart = params.get('autostart') === '1';

  const saved = loadBudgetState();
  if (saved) {
    if (autostart && !saved.onboardingComplete) {
      return {
        ...saved,
        onboardingComplete: true,
        tourCompleted: true,
        activeMonth: saved.activeMonth || getMonthKeyFromDate(realToday),
      };
    }
    return saved;
  }

  if (autostart) {
    return createDemoState(realToday);
  }

  return createEmptyOnboardingState(realToday);
}

interface UseBudgetPersistenceOptions {
  state: BudgetState;
  latestStateRef: MutableRefObject<BudgetState>;
  setState: Dispatch<SetStateAction<BudgetState>>;
  onResume: () => void;
}

export function useBudgetPersistence({
  state,
  latestStateRef,
  setState,
  onResume,
}: UseBudgetPersistenceOptions): boolean {
  const [isHydrated, setIsHydrated] = useState<boolean>(
    () => !Capacitor.isNativePlatform()
  );
  const lastResumeRef = useRef<number>(0);

  // Hydrate from native SharedPreferences before allowing writes back to disk.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let cancelled = false;
    void loadBudgetStateNative().then((nativeSaved) => {
      if (cancelled) return;
      if (nativeSaved) {
        setState(nativeSaved);
      }
      setIsHydrated(true);
      void hideNativeSplash();
    });
    return () => {
      cancelled = true;
    };
  }, [setState]);

  useEffect(() => {
    return registerAppResumeHandler(() => {
      const now = Date.now();
      if (now - lastResumeRef.current < RESUME_DEBOUNCE_MS) return;
      lastResumeRef.current = now;

      onResume();

      if (Capacitor.isNativePlatform()) {
        // Wait for any in-flight write to settle, then merge only widget-added expenses.
        void waitForPendingNativeWrites()
          .then(() => loadBudgetStateNative())
          .then((nativeSaved) => {
            if (nativeSaved) {
              setState((prev) => mergeWidgetExpenses(prev, nativeSaved));
            }
          });
      }
    });
  }, [onResume, setState]);

  useEffect(() => {
    if (!isHydrated) return;
    const timer = window.setTimeout(() => {
      void saveBudgetStateNative(state).then(() => notifyNativeWidgets());
    }, 120);

    return () => {
      window.clearTimeout(timer);
    };
  }, [state, isHydrated]);

  useEffect(() => {
    if (!isHydrated) return;
    const flushNow = () => {
      void saveBudgetStateNative(latestStateRef.current).then(() =>
        notifyNativeWidgets()
      );
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') flushNow();
    };
    window.addEventListener('pagehide', flushNow);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('pagehide', flushNow);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isHydrated, latestStateRef]);

  return isHydrated;
}
