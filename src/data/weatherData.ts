import {
  getCached,
  setCached,
  buildHistoryCacheKey,
  buildCurrentCacheKey,
} from '../services/weatherCache';
import { filterForDate, buildDateRange, getTodayLocal, parseDate } from '../utils/dateUtils';
import { fetchHistorical, fetchCurrentWeather } from '../services/openMeteo';
import type { WeatherDay, WeatherDataset, WeatherError } from '../types/weather';

/** Default coordinates for Brooklyn, NY (hardcoded for v1) */
export const BROOKLYN_LAT = 40.6892;
export const BROOKLYN_LNG = -73.9857;

/**
 * Re-export cache clearing functions for the UI layer.
 *
 * Allows Phase 2 UI components to import from a single module:
 *   import { getWeatherData, clearCurrentWeatherCache, clearAllWeatherCache } from '../data/weatherData'
 */
export { clearCurrentWeatherCache, clearAllWeatherCache } from '../services/weatherCache';

/**
 * Top-level data orchestrator — the single entry point for all weather data retrieval.
 *
 * This function is what Phase 2 (UI layer) calls. It handles the full pipeline:
 *   1. Parse selected date
 *   2. Check historical cache (miss → schedule fetch)
 *   3. Check current weather cache if selected date is today (miss → schedule fetch)
 *   4. Fetch missing data in parallel via Promise.allSettled
 *   5. Handle partial failures per locked decisions
 *   6. Filter and sort historical data
 *   7. Cache successful results
 *   8. Return WeatherDataset or WeatherError
 *
 * LOCKED DECISIONS (from CONTEXT.md / STATE.md):
 *
 * - Partial failure (current fails, historical succeeds): Return WeatherDataset
 *   with currentWeather=null. UI shows "Today's data unavailable" indicator.
 *
 * - Partial failure (historical fails, current succeeds): Return WeatherError.
 *   Historical data is the core value — surfacing the error is correct.
 *
 * - Error-over-stale-cache policy: If a fetch was attempted and failed,
 *   surface the error. Do NOT fall back to stale cached data. The cache is
 *   only consulted BEFORE attempting any fetch — not as a fallback on failure.
 *
 * - Current weather is only relevant when selected date's month-day = today's
 *   month-day. Browsing a past date like Feb 25, 2020 should not trigger a
 *   current weather fetch — today's forecast is not relevant to that view.
 *
 * @param selectedDate - The calendar date to look up, as 'YYYY-MM-DD'
 * @param lat - Latitude (defaults to Brooklyn)
 * @param lng - Longitude (defaults to Brooklyn)
 * @returns WeatherDataset on success (possibly partial), WeatherError on failure
 */
export async function getWeatherData(
  selectedDate: string,
  lat: number = BROOKLYN_LAT,
  lng: number = BROOKLYN_LNG,
): Promise<WeatherDataset | WeatherError> {
  // Step 1: Parse the selected date
  const { month, day } = parseDate(selectedDate);

  // Step 2: Determine if selected date's month-day matches today's month-day
  // (current weather fetch is only relevant when viewing today's date)
  const todayStr = getTodayLocal();
  const today = parseDate(todayStr);
  const isSelectedDateToday = month === today.month && day === today.day;

  // Step 3: Build cache keys
  const historyCacheKey = buildHistoryCacheKey(month, day, lat, lng);
  const currentCacheKey = buildCurrentCacheKey(todayStr, lat, lng);

  // Step 4: Check historical cache
  let cachedHistory: WeatherDay[] | null = getCached<WeatherDay[]>(historyCacheKey);
  let needsHistoryFetch = cachedHistory === null;

  // Step 5: Check current weather cache (only if viewing today's month-day)
  let cachedCurrent: WeatherDay | null = null;
  let needsCurrentFetch = false;

  if (isSelectedDateToday) {
    cachedCurrent = getCached<WeatherDay>(currentCacheKey);
    needsCurrentFetch = cachedCurrent === null;
  }
  // If not today's date, we never fetch or use current weather

  // Step 6: Fetch missing data in parallel (Promise.allSettled handles partial failures)
  let fetchedHistory: WeatherDay[] | null = null;
  let fetchedCurrent: WeatherDay | null = null;
  let historyFetchError: unknown = null;
  let currentFetchError: unknown = null;

  if (needsHistoryFetch || needsCurrentFetch) {
    const fetchPromises: Promise<void>[] = [];

    if (needsHistoryFetch) {
      const { startDate, endDate } = buildDateRange(selectedDate);
      fetchPromises.push(
        fetchHistorical(lat, lng, startDate, endDate)
          .then(data => { fetchedHistory = data; })
          .catch(err => { historyFetchError = err; }),
      );
    }

    if (needsCurrentFetch) {
      fetchPromises.push(
        fetchCurrentWeather(lat, lng)
          .then(data => { fetchedCurrent = data; })
          .catch(err => { currentFetchError = err; }),
      );
    }

    await Promise.allSettled(fetchPromises);
  }

  // Step 7: Resolve final data sources (cache or fresh fetch)
  const historyData: WeatherDay[] | null = cachedHistory ?? fetchedHistory;
  const currentData: WeatherDay | null = cachedCurrent ?? fetchedCurrent;

  // Step 8: Handle failures per locked error decisions
  const historyFailed = needsHistoryFetch && historyFetchError !== null;
  const currentFailed = needsCurrentFetch && currentFetchError !== null;

  if (historyFailed && currentFailed) {
    // Both APIs down — network-level error
    return {
      type: 'network',
      message: 'Weather API is currently unavailable. Please try again later.',
      historicalAvailable: false,
      currentAvailable: false,
    } satisfies WeatherError;
  }

  if (historyFailed) {
    // Historical failed — this is a fatal error (historical is the core value)
    return {
      type: 'api',
      message: 'Failed to load historical weather data. Please try again.',
      historicalAvailable: false,
      currentAvailable: currentData !== null,
    } satisfies WeatherError;
  }

  // At this point, historical data must be available (from cache or fetch)
  if (historyData === null) {
    // Should not happen given the above checks, but guard defensively
    return {
      type: 'api',
      message: 'Historical weather data is unavailable.',
      historicalAvailable: false,
      currentAvailable: currentData !== null,
    } satisfies WeatherError;
  }

  // Step 9: Cache successful results
  // Only cache on success — never cache error states

  if (needsHistoryFetch && fetchedHistory !== null) {
    // Historical data is permanent — immutable past data never needs refreshing
    setCached<WeatherDay[]>(historyCacheKey, fetchedHistory, true);
  }

  if (needsCurrentFetch && fetchedCurrent !== null) {
    // Current weather has 1-hour TTL — conditions change throughout the day
    setCached<WeatherDay>(currentCacheKey, fetchedCurrent, false);
  }

  // Step 10: Filter historical data to matching month-day entries
  // filterForDate handles Feb 29 leap year filtering automatically
  const filteredHistory = filterForDate(historyData, month, day);

  // Sort by year descending — most recent year first (per plan spec)
  const sortedHistory = [...filteredHistory].sort((a, b) => b.year - a.year);

  // Step 11: Compose and return WeatherDataset
  // currentFailed with no cache: return dataset with currentWeather=null
  // (per locked decision: "display historical list with Today's data unavailable indicator")
  const MM = String(month).padStart(2, '0');
  const DD = String(day).padStart(2, '0');

  return {
    selectedDate: `${MM}-${DD}`,
    currentWeather: currentData,          // null if forecast API failed or not today's date
    historicalData: sortedHistory,        // WeatherDay[] sorted year descending
    fetchedAt: Date.now(),
  } satisfies WeatherDataset;
}
