import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { BudgetState, LiveRatesSnapshot } from '../types/budget';
import { fetchLiveVenezuelaRates, loadCachedRatesSync } from '../utils/exchangeRates';
import { notifyNativeWidgets } from '../utils/nativeAndroid';

export const RATE_STALE_MS = 30 * 60 * 1000;

export function applyRatesToState(
  prev: BudgetState,
  rates: LiveRatesSnapshot
): BudgetState {
  if (prev.rateDisabledByUser) {
    return prev;
  }

  if (prev.exchangeRate <= 0) {
    if (rates.bcv) {
      return { ...prev, exchangeRate: rates.bcv, exchangeRateSource: 'bcv' };
    }
    if (rates.binance) {
      return { ...prev, exchangeRate: rates.binance, exchangeRateSource: 'binance' };
    }
    return prev;
  }

  if (prev.exchangeRateSource === 'bcv' && rates.bcv && prev.exchangeRate !== rates.bcv) {
    return { ...prev, exchangeRate: rates.bcv };
  }
  if (
    prev.exchangeRateSource === 'bcv_euro' &&
    rates.bcvEuro &&
    prev.exchangeRate !== rates.bcvEuro
  ) {
    return { ...prev, exchangeRate: rates.bcvEuro };
  }
  if (
    prev.exchangeRateSource === 'binance' &&
    rates.binance &&
    prev.exchangeRate !== rates.binance
  ) {
    return { ...prev, exchangeRate: rates.binance };
  }

  return prev;
}

export function useLiveRates(
  isHydrated: boolean,
  setState: Dispatch<SetStateAction<BudgetState>>
) {
  const [liveRates, setLiveRates] = useState<LiveRatesSnapshot | null>(() =>
    loadCachedRatesSync()
  );
  const [loadingRates, setLoadingRates] = useState(false);
  const [ratesFromCache, setRatesFromCache] = useState(true);

  const loadingRatesRef = useRef(false);
  const lastRatesFetchRef = useRef(0);
  const requestIdRef = useRef(0);

  const refreshLiveRates = useCallback(
    (force = false) => {
      const reqId = ++requestIdRef.current;
      loadingRatesRef.current = true;
      setLoadingRates(true);

      void fetchLiveVenezuelaRates({ force })
        .then(({ rates, fromCache }) => {
          if (reqId !== requestIdRef.current) return;
          if (!fromCache) {
            lastRatesFetchRef.current = Date.now();
          }
          if (rates) {
            setLiveRates(rates);
            setRatesFromCache(fromCache);
            setState((prev) => applyRatesToState(prev, rates));
            void notifyNativeWidgets();
          }
        })
        .finally(() => {
          if (reqId === requestIdRef.current) {
            loadingRatesRef.current = false;
            setLoadingRates(false);
          }
        });
    },
    [setState]
  );

  const forceRefreshLiveRates = useCallback(() => {
    refreshLiveRates(true);
  }, [refreshLiveRates]);

  const refreshIfStale = useCallback(
    (maxAgeMs: number) => {
      if (!loadingRatesRef.current && Date.now() - lastRatesFetchRef.current > maxAgeMs) {
        refreshLiveRates(false);
      }
    },
    [refreshLiveRates]
  );

  useEffect(() => {
    if (!isHydrated) return;
    refreshLiveRates(false);
  }, [isHydrated, refreshLiveRates]);

  return {
    liveRates,
    loadingRates,
    ratesFromCache,
    refreshLiveRates,
    forceRefreshLiveRates,
    refreshIfStale,
  };
}
