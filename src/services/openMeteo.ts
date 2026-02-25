import { fetchWeatherApi } from 'openmeteo';
import { transformArchiveResponse, transformForecastResponse } from '../utils/weatherTransform';
import type { WeatherDay } from '../types/weather';

/**
 * Wraps an async function with one silent retry on failure.
 *
 * Per locked decision: "One silent auto-retry on any failed API call before
 * surfacing the error to the user." This wrapper tries once, catches any
 * error, retries once silently, then lets the second error propagate.
 *
 * @param fn - Async function to call with retry
 * @returns The result of the function, or throws on second failure
 */
async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch {
    // One silent retry — second failure propagates to caller
    return await fn();
  }
}

/**
 * Fetches 15 years of historical weather data from the Open-Meteo archive endpoint.
 *
 * Uses the archive API (not forecast) because the forecast endpoint only
 * covers recent and future dates. The archive has a ~2-day data lag, which
 * is acceptable for historical data since we use the forecast endpoint for today.
 *
 * Variable order in daily params array MUST match access order in transform:
 *   [0] temperature_2m_max, [1] temperature_2m_min, [2] precipitation_sum
 *
 * @param lat - Latitude (e.g., 40.6892 for Brooklyn)
 * @param lng - Longitude (e.g., -73.9857 for Brooklyn)
 * @param startDate - Start date in 'YYYY-MM-DD' format (15 years ago Jan 1)
 * @param endDate - End date in 'YYYY-MM-DD' format (the selected date)
 * @returns Array of WeatherDay objects spanning the full date range
 */
export async function fetchHistorical(
  lat: number,
  lng: number,
  startDate: string,
  endDate: string,
): Promise<WeatherDay[]> {
  return withRetry(async () => {
    const url = 'https://archive-api.open-meteo.com/v1/archive';
    const params = {
      latitude: [lat],
      longitude: [lng],
      start_date: startDate,
      end_date: endDate,
      // Variable order is critical — transform accesses by index 0, 1, 2
      daily: ['temperature_2m_max', 'temperature_2m_min', 'precipitation_sum'],
      timezone: 'America/New_York',
      temperature_unit: 'fahrenheit',
      precipitation_unit: 'inch',
    };

    const responses = await fetchWeatherApi(url, params);
    return transformArchiveResponse(responses[0]);
  });
}

/**
 * Fetches today's current weather from the Open-Meteo forecast endpoint.
 *
 * Uses the forecast endpoint (not archive) because the archive has a ~2-day
 * data lag — it is unsuitable for today's conditions. The forecast endpoint
 * returns a high-confidence same-day projection, which is appropriate for
 * the comparison anchor row ("what is today like?").
 *
 * forecast_days=1 limits the response to today only, minimizing data transfer.
 *
 * @param lat - Latitude (e.g., 40.6892 for Brooklyn)
 * @param lng - Longitude (e.g., -73.9857 for Brooklyn)
 * @returns A single WeatherDay for today
 */
export async function fetchCurrentWeather(
  lat: number,
  lng: number,
): Promise<WeatherDay> {
  return withRetry(async () => {
    const url = 'https://api.open-meteo.com/v1/forecast';
    const params = {
      latitude: [lat],
      longitude: [lng],
      // Variable order must match fetchHistorical — transform uses same index convention
      daily: ['temperature_2m_max', 'temperature_2m_min', 'precipitation_sum'],
      timezone: 'America/New_York',
      temperature_unit: 'fahrenheit',
      precipitation_unit: 'inch',
      forecast_days: 1,
    };

    const responses = await fetchWeatherApi(url, params);
    return transformForecastResponse(responses[0]);
  });
}
