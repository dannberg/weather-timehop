import type { WeatherDay } from '../types/weather';

/**
 * Transforms a raw Open-Meteo archive SDK response into typed WeatherDay objects.
 *
 * CRITICAL: Variable access order (0, 1, 2) MUST match the daily params array
 * order used in fetchHistorical:
 *   [0] temperature_2m_max → tempHighF
 *   [1] temperature_2m_min → tempLowF
 *   [2] precipitation_sum  → precipIn
 *
 * Date derivation: The SDK returns Unix timestamps for each day. Adding
 * utcOffsetSeconds before converting to ISO string gives us the local date
 * string (YYYY-MM-DD) anchored to the requested timezone (America/New_York).
 *
 * NaN handling: Open-Meteo can represent missing data as Float32 NaN in the
 * FlatBuffers response. Always guard with isNaN() before using any value from
 * valuesArray() — mapping NaN to null preserves the distinction between
 * "zero precipitation" (valid 0) and "missing data" (null).
 *
 * Temperature: Rounded to whole numbers per locked decision ("42°F, not 42.3°F").
 * Precipitation: Kept at decimal precision — rounded only if NaN (becomes null).
 *
 * Anti-pattern avoided: We do NOT store raw SDK response objects. FlatBuffers
 * objects don't serialize to JSON properly (they produce `{}`). We extract all
 * values into plain JS primitives before returning.
 *
 * @param response - Raw SDK response object from fetchWeatherApi
 * @returns Array of WeatherDay objects, one per calendar day in the response
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function transformArchiveResponse(response: any): WeatherDay[] {
  const utcOffsetSeconds = response.utcOffsetSeconds();
  const daily = response.daily()!;

  // Index order MUST match daily params array in fetchHistorical
  const tempMax = daily.variables(0)!.valuesArray()!;  // temperature_2m_max
  const tempMin = daily.variables(1)!.valuesArray()!;  // temperature_2m_min
  const precip  = daily.variables(2)!.valuesArray()!;  // precipitation_sum

  // SDK uses .time() (bigint) and .interval() (number), not .timeStart() / .timeInterval()
  const timeStart = Number(daily.time());
  const timeStep  = daily.interval();
  const count = tempMax.length;

  return Array.from({ length: count }, (_, i) => {
    // Build local date string: offset the UTC timestamp to local time, then slice ISO string
    // This is safe because we've already applied the UTC offset before calling toISOString()
    const ts = timeStart + i * timeStep;
    const localDate = new Date((ts + utcOffsetSeconds) * 1000).toISOString().slice(0, 10);

    // Parse components from the date string to avoid any Date constructor issues
    const [yearStr, monthStr, dayStr] = localDate.split('-');
    const year  = parseInt(yearStr,  10);
    const month = parseInt(monthStr, 10);
    const day   = parseInt(dayStr,   10);

    return {
      date: localDate,
      year,
      month,
      day,
      // isNaN() guards against Float32 NaN representing missing data
      // Temperature rounded to whole numbers per locked unit decision
      tempHighF: isNaN(tempMax[i]) ? null : Math.round(tempMax[i]),
      tempLowF:  isNaN(tempMin[i]) ? null : Math.round(tempMin[i]),
      // Precipitation keeps decimal precision; null means missing (not zero)
      precipIn:  isNaN(precip[i])  ? null : precip[i],
    };
  });
}

/**
 * Transforms a raw Open-Meteo forecast SDK response into a single WeatherDay.
 *
 * Uses the same extraction logic as transformArchiveResponse but returns only
 * the first (and only) record — the forecast endpoint with forecast_days=1
 * returns exactly one day.
 *
 * Variable index order MUST match the daily params array in fetchCurrentWeather:
 *   [0] temperature_2m_max → tempHighF
 *   [1] temperature_2m_min → tempLowF
 *   [2] precipitation_sum  → precipIn
 *
 * @param response - Raw SDK response object from fetchWeatherApi
 * @returns A single WeatherDay for today
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function transformForecastResponse(response: any): WeatherDay {
  const utcOffsetSeconds = response.utcOffsetSeconds();
  const daily = response.daily()!;

  // Index order MUST match daily params array in fetchCurrentWeather
  const tempMax = daily.variables(0)!.valuesArray()!;  // temperature_2m_max
  const tempMin = daily.variables(1)!.valuesArray()!;  // temperature_2m_min
  const precip  = daily.variables(2)!.valuesArray()!;  // precipitation_sum

  // SDK uses .time() (bigint), not .timeStart()
  const ts = Number(daily.time());
  // Apply UTC offset to get local-timezone date string
  const localDate = new Date((ts + utcOffsetSeconds) * 1000).toISOString().slice(0, 10);

  const [yearStr, monthStr, dayStr] = localDate.split('-');
  const year  = parseInt(yearStr,  10);
  const month = parseInt(monthStr, 10);
  const day   = parseInt(dayStr,   10);

  return {
    date: localDate,
    year,
    month,
    day,
    tempHighF: isNaN(tempMax[0]) ? null : Math.round(tempMax[0]),
    tempLowF:  isNaN(tempMin[0]) ? null : Math.round(tempMin[0]),
    precipIn:  isNaN(precip[0])  ? null : precip[0],
  };
}
