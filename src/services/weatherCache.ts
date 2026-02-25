import type { CacheEntry } from '../types/weather';

/** One hour in milliseconds — TTL for current weather cache entries */
const CURRENT_WEATHER_TTL_MS = 60 * 60 * 1000;

/** Prefix for all weather cache keys — used for bulk eviction */
const CACHE_PREFIX = 'weather:';

/**
 * Builds the localStorage key for historical weather data.
 *
 * Key format: weather:history:{MM}-{DD}:{lat},{lng}
 *
 * Keyed by calendar date (month-day), NOT full date. All 15 years for
 * a given month-day are stored under one key. This entry is permanent.
 *
 * @param month - Month number (1-12)
 * @param day - Day number (1-31)
 * @param lat - Latitude (e.g. 40.6892)
 * @param lng - Longitude (e.g. -73.9857)
 */
export function buildHistoryCacheKey(
  month: number,
  day: number,
  lat: number,
  lng: number,
): string {
  const MM = String(month).padStart(2, '0');
  const DD = String(day).padStart(2, '0');
  return `${CACHE_PREFIX}history:${MM}-${DD}:${lat},${lng}`;
}

/**
 * Builds the localStorage key for current weather data.
 *
 * Key format: weather:current:{YYYY-MM-DD}:{lat},{lng}
 *
 * Keyed by full date so it auto-invalidates the next day (different key).
 * This entry has a 1-hour TTL on top of the date-based invalidation.
 *
 * @param dateStr - Full date string 'YYYY-MM-DD'
 * @param lat - Latitude
 * @param lng - Longitude
 */
export function buildCurrentCacheKey(dateStr: string, lat: number, lng: number): string {
  return `${CACHE_PREFIX}current:${dateStr}:${lat},${lng}`;
}

/**
 * Retrieves a cached value from localStorage, respecting TTL.
 *
 * CONTRACT with orchestrator: This function returns data or null.
 * It does NOT distinguish between "expired" and "missing" — both return null.
 * The orchestrator (Plan 02) decides whether to show an error or fetch fresh
 * data. Specifically: on API failure with stale cache available, the
 * orchestrator MUST show an error, NOT fall back to stale data. The cache
 * service does not enforce this — it simply returns null for expired entries.
 *
 * @param key - localStorage key
 * @returns The cached value, or null if missing, expired, or unparseable
 */
export function getCached<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;

    const entry: CacheEntry<T> = JSON.parse(raw);

    // Permanent entries never expire
    if (entry.permanent) {
      return entry.data;
    }

    // Non-permanent entries expire after 1 hour
    const ageMs = Date.now() - entry.cachedAt;
    if (ageMs > CURRENT_WEATHER_TTL_MS) {
      // Remove the expired key before returning null
      localStorage.removeItem(key);
      return null;
    }

    return entry.data;
  } catch {
    // JSON parse failure or localStorage access error — treat as cache miss
    return null;
  }
}

/**
 * Stores a value in localStorage wrapped in a CacheEntry.
 *
 * Handles QuotaExceededError gracefully with an evict-and-retry strategy:
 * 1. Try to store the entry
 * 2. If quota exceeded, evict ALL weather: keys to free space
 * 3. Retry the store once
 * 4. If retry also fails, silently skip — the app still works without cache
 *
 * @param key - localStorage key
 * @param data - Value to cache
 * @param permanent - If true, entry never expires; if false, 1-hour TTL applies
 */
export function setCached<T>(key: string, data: T, permanent: boolean): void {
  const entry: CacheEntry<T> = {
    data,
    cachedAt: Date.now(),
    permanent,
  };

  const serialized = JSON.stringify(entry);

  try {
    localStorage.setItem(key, serialized);
  } catch (err) {
    // Handle QuotaExceededError: evict all weather entries, then retry
    if (err instanceof DOMException && err.name === 'QuotaExceededError') {
      clearAllWeatherCache();
      try {
        localStorage.setItem(key, serialized);
      } catch {
        // Retry also failed — silently skip, app continues without cache
      }
    }
    // Other errors (e.g., private browsing mode) — silently skip
  }
}

/**
 * Removes only the current weather cache entry for a specific date and location.
 *
 * Exposed for the UI "refresh data" button — clears current conditions so
 * the next fetch retrieves fresh data without clearing historical cache.
 *
 * @param dateKey - Full date string 'YYYY-MM-DD'
 * @param lat - Latitude
 * @param lng - Longitude
 */
export function clearCurrentWeatherCache(dateKey: string, lat: number, lng: number): void {
  const key = buildCurrentCacheKey(dateKey, lat, lng);
  localStorage.removeItem(key);
}

/**
 * Removes ALL localStorage keys starting with 'weather:'.
 *
 * Used for:
 * - Full cache reset (user action)
 * - QuotaExceededError eviction (internal, called by setCached)
 */
export function clearAllWeatherCache(): void {
  const keysToRemove: string[] = [];

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith(CACHE_PREFIX)) {
      keysToRemove.push(key);
    }
  }

  // Remove in a separate loop to avoid index shifting during iteration
  keysToRemove.forEach(key => localStorage.removeItem(key));
}
