import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { ExchangeRateSource, LiveRatesSnapshot } from '../types/budget';
import { roundMoney } from './budget';

const RATES_CACHE_KEY = 'mia_live_rates_v1';
const MEMORY_SWR_TTL_MS = 5 * 60 * 1000;

export const RATE_SOURCE_LABELS: Record<ExchangeRateSource, string> = {
  bcv: 'BCV',
  bcv_euro: 'BCV Euro',
  binance: 'Binance',
  custom: 'Personalizada',
};

export const RATE_SOURCE_SHORT_LABELS: Record<ExchangeRateSource, string> = {
  bcv: 'BCV',
  bcv_euro: 'Euro',
  binance: 'Binance',
  custom: 'Tasa',
};

export interface LiveRatesFetchResult {
  rates: LiveRatesSnapshot | null;
  fromCache: boolean;
  partialCache?: boolean;
}

// In-memory SWR cache + in-flight request deduplication prevent duplicate network storms.
let memorySnapshot: LiveRatesSnapshot | null = null;
let memoryFreshUntil = 0;
let inFlightFetch: Promise<LiveRatesFetchResult> | null = null;

function parsePositiveNumber(val: unknown): number | null {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) && n > 0 ? roundMoney(n) : null;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 7000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export function parseRatesSnapshot(raw: string | null): LiveRatesSnapshot | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<LiveRatesSnapshot>;
    const bcv = parsePositiveNumber(parsed.bcv);
    const bcvEuro = parsePositiveNumber(parsed.bcvEuro);
    const binance = parsePositiveNumber(parsed.binance);
    if (!bcv && !bcvEuro && !binance) return null;
    return {
      bcv,
      bcvEuro,
      binance,
      fetchedAt:
        typeof parsed.fetchedAt === 'string'
          ? parsed.fetchedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function loadCachedRatesSync(): LiveRatesSnapshot | null {
  if (memorySnapshot) return memorySnapshot;
  try {
    if (typeof window === 'undefined') return null;
    const parsed = parseRatesSnapshot(window.localStorage.getItem(RATES_CACHE_KEY));
    if (parsed) {
      memorySnapshot = parsed;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function loadCachedRates(): Promise<LiveRatesSnapshot | null> {
  if (memorySnapshot) return memorySnapshot;
  if (Capacitor.isNativePlatform()) {
    try {
      const { value } = await Preferences.get({ key: RATES_CACHE_KEY });
      const nativeCached = parseRatesSnapshot(value);
      if (nativeCached) {
        memorySnapshot = nativeCached;
        return nativeCached;
      }
    } catch {
      // Fallback to localStorage below
    }
  }
  return loadCachedRatesSync();
}

async function saveCachedRates(snapshot: LiveRatesSnapshot): Promise<void> {
  memorySnapshot = snapshot;
  const serialized = JSON.stringify(snapshot);
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(RATES_CACHE_KEY, serialized);
    }
  } catch {
    // Ignore storage quota errors
  }
  if (Capacitor.isNativePlatform()) {
    try {
      await Preferences.set({ key: RATES_CACHE_KEY, value: serialized });
    } catch {
      // Ignore native write errors
    }
  }
}

interface DolarApiEntry {
  fuente?: string;
  promedio?: number;
  venta?: number;
  compra?: number;
}

interface CriptoYaEntry {
  ask?: number;
  bid?: number;
  totalAsk?: number;
  totalBid?: number;
}

async function executeNetworkFetch(): Promise<LiveRatesFetchResult> {
  const cached = await loadCachedRates();

  const [dolaresRes, euroRes, binanceRes] = await Promise.allSettled([
    fetchJsonWithTimeout<DolarApiEntry[]>('https://ve.dolarapi.com/v1/dolares'),
    fetchJsonWithTimeout<DolarApiEntry>('https://ve.dolarapi.com/v1/euros/oficial'),
    fetchJsonWithTimeout<CriptoYaEntry>(
      'https://criptoya.com/api/binancep2p/usdt/ves/1'
    ),
  ]);

  let bcv: number | null = null;
  let paraleloFallback: number | null = null;
  let bcvEuro: number | null = null;
  let binance: number | null = null;

  if (dolaresRes.status === 'fulfilled' && Array.isArray(dolaresRes.value)) {
    const oficial = dolaresRes.value.find((item) => item.fuente === 'oficial');
    const paralelo = dolaresRes.value.find((item) => item.fuente === 'paralelo');
    bcv = parsePositiveNumber(oficial?.promedio ?? oficial?.venta);
    paraleloFallback = parsePositiveNumber(paralelo?.promedio ?? paralelo?.venta);
  }

  if (euroRes.status === 'fulfilled' && euroRes.value) {
    bcvEuro = parsePositiveNumber(euroRes.value.promedio ?? euroRes.value.venta);
  }

  if (binanceRes.status === 'fulfilled' && binanceRes.value) {
    const ask = parsePositiveNumber(
      binanceRes.value.totalAsk ?? binanceRes.value.ask
    );
    const bid = parsePositiveNumber(
      binanceRes.value.totalBid ?? binanceRes.value.bid
    );
    if (ask && bid) {
      binance = roundMoney((ask + bid) / 2);
    } else {
      binance = ask ?? bid;
    }
  }

  if (!binance && paraleloFallback) {
    binance = paraleloFallback;
  }

  const anyFresh = Boolean(bcv || bcvEuro || binance);
  const allFresh = Boolean(bcv && bcvEuro && binance);

  if (anyFresh) {
    const merged: LiveRatesSnapshot = {
      bcv: bcv ?? cached?.bcv ?? null,
      bcvEuro: bcvEuro ?? cached?.bcvEuro ?? null,
      binance: binance ?? cached?.binance ?? null,
      // Only bump fetchedAt when all sources succeeded or no prior timestamp exists.
      fetchedAt:
        allFresh || !cached?.fetchedAt
          ? new Date().toISOString()
          : cached.fetchedAt,
    };
    await saveCachedRates(merged);
    if (allFresh) {
      memoryFreshUntil = Date.now() + MEMORY_SWR_TTL_MS;
    }
    return { rates: merged, fromCache: false, partialCache: !allFresh };
  }

  return { rates: cached, fromCache: true };
}

/**
 * Fetches live Venezuelan exchange rates with 5-min SWR caching and in-flight
 * deduplication so concurrent callers share one request instead of hammering APIs.
 */
export async function fetchLiveVenezuelaRates(options?: {
  force?: boolean;
}): Promise<LiveRatesFetchResult> {
  const force = Boolean(options?.force);

  if (!force && memorySnapshot && Date.now() < memoryFreshUntil) {
    return { rates: memorySnapshot, fromCache: false };
  }

  if (inFlightFetch) {
    return inFlightFetch;
  }

  inFlightFetch = executeNetworkFetch().finally(() => {
    inFlightFetch = null;
  });

  return inFlightFetch;
}

export function getRateForSource(
  source: ExchangeRateSource,
  liveRates: LiveRatesSnapshot | null,
  fallbackRate: number
): number {
  if (source === 'bcv' && liveRates?.bcv) return liveRates.bcv;
  if (source === 'bcv_euro' && liveRates?.bcvEuro) return liveRates.bcvEuro;
  if (source === 'binance' && liveRates?.binance) return liveRates.binance;
  return fallbackRate > 0 ? fallbackRate : 0;
}

const RATE_TIME_FORMATTER = new Intl.DateTimeFormat('es-VE', {
  hour: 'numeric',
  minute: '2-digit',
});

export function formatRateTimeEs(isoDate: string): string {
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return '';
  return RATE_TIME_FORMATTER.format(dt);
}
