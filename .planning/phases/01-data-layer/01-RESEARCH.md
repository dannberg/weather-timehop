# Phase 1: Data Layer - Research

**Researched:** 2026-02-25
**Domain:** Weather API integration, client-side caching, timezone handling
**Confidence:** HIGH (core API behavior), MEDIUM (NaN handling via SDK), LOW (exact localStorage size for 15yr dataset)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### History range
- Fetch exactly 15 years back from the selected date
- Missing years (gaps in Open-Meteo records) should still appear as rows — marked as "no data" rather than silently skipped
- Current year is always included and anchored at the top of the dataset, even when browsing past dates
- Today's actual weather comes from a separate current-weather API (not Open-Meteo's historical endpoint, which can lag by several days) — research should identify the best free current-weather API

#### Caching behavior
- Historical data for past years is cached permanently in localStorage — it's immutable, never refetch
- Today's current weather data is cached for 1 hour
- A small "refresh data" button should be exposed (wired up in the UI phase, but the cache-clearing mechanism is built here)
- On API failure with stale cache available: show error, NOT stale cached data — the user prefers knowing something is wrong

#### Error handling
- API completely down: friendly error message with a "Try again" retry button
- One silent auto-retry on any failed API call before surfacing the error to the user
- Partial success (some years return data, others don't): show what we have, mark failed years as "no data"
- If the current-weather API fails but historical data loads fine: display the historical list with a "Today's data unavailable" indicator at the top position
- If historical API fails but current weather loads: show error (historical data is the core value)

#### Units and formatting
- Temperature: Fahrenheit only (°F), no Celsius toggle
- Precipitation: inches, no millimeter option
- Temperature precision: whole numbers only (42°F, not 42.3°F)
- Zero precipitation: show explicit "0"" rather than a dash — confirms no rain vs missing data

### Claude's Discretion
- Exact localStorage key structure and serialization format
- Whether to use a single bulk Open-Meteo request (wide date range) vs individual year requests
- TypeScript type definitions for API response shapes
- Which current-weather API to use (research should evaluate options — Open-Meteo forecast endpoint, WeatherAPI, etc.)

### Deferred Ideas (OUT OF SCOPE)

None — discussion stayed within phase scope
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| DATA-01 | App fetches historical weather data for a selected date going back 10-20 years from Open-Meteo API | Single call to archive-api.open-meteo.com/v1/archive with start_date/end_date; `openmeteo` npm SDK v1.2.3 handles fetch + FlatBuffers parsing |
| DATA-02 | App fetches current-day weather (today's high/low, precipitation) as the anchor for comparison | Use Open-Meteo forecast API (api.open-meteo.com/v1/forecast) with daily variables + forecast_days=1; avoids the ~2-day archive lag |
| DATA-03 | Historical data is cached in localStorage to avoid redundant API calls | Permanent cache per location+date key; 15yr of 3 daily floats per day ≈ ~250KB — well within 5MB localStorage limit |
| DATA-04 | Timezone is set to America/New_York to prevent UTC date mismatch bugs | Pass `timezone=America%2FNew_York` to both API endpoints; use Intl.DateTimeFormat for local-date detection; never use `new Date().toISOString()` for "today" |
| DATA-05 | February 29 is handled gracefully (skips non-leap years without crashing) | Arithmetic leap-year check; filter dataset post-fetch; never construct Date('YYYY-02-29') for non-leap years |
</phase_requirements>

---

## Summary

This phase builds the pure data layer — no rendering, no React state beyond what's needed to hold the fetched result. The two API calls needed are well-supported by Open-Meteo's free tier: a single range request to `archive-api.open-meteo.com/v1/archive` for the 15-year history, and a separate call to `api.open-meteo.com/v1/forecast` for today's conditions. The official `openmeteo` TypeScript SDK (v1.2.3, uses FlatBuffers internally) handles both endpoints with the same `fetchWeatherApi` function and eliminates raw JSON NaN-parsing issues.

The biggest correctness risks are in three areas: (1) timezone date alignment — Open-Meteo returns date strings anchored to the requested timezone, but JavaScript's `new Date()` will interpret them as UTC midnight unless you work with date strings directly; (2) leap year handling — JavaScript silently rolls Feb 29 to March 1 in non-leap years, which means all year-iteration logic must use arithmetic checking, never the Date constructor; (3) the archive endpoint has a confirmed ~2-day lag, which is why today's weather must come from the forecast endpoint.

localStorage is the right choice for this scale of data. 15 years of 3 float values per day is approximately 5,475 days × ~45 bytes per serialized entry ≈ ~250KB — well inside the 5MB per-origin limit. A flat key scheme (`weather:YYYY-MM-DD:lat,lng`) keeps cache reads simple and enables the "permanent for past, 1-hour for today" TTL distinction cleanly.

**Primary recommendation:** Use `openmeteo` SDK v1.2.3 for both API calls; cache to localStorage with a flat date-keyed structure; derive "today's local date" using `Intl.DateTimeFormat` with `timeZone: 'America/New_York'`; filter the 15-year dataset for Feb 29 dates using arithmetic leap-year detection before returning data to callers.

---

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| openmeteo | 1.2.3 | Fetch + parse both Open-Meteo API endpoints | Official SDK from Open-Meteo; uses FlatBuffers for efficient large time-series; handles retry and response parsing; avoids raw JSON NaN issues |
| TypeScript | (project's existing) | Type definitions for API shapes and cache entries | Already in project stack |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| idb-keyval | 6.x | Async IndexedDB key-value wrapper (~600 bytes) | Only needed if localStorage proves insufficient; start with localStorage; migrate if 5MB is hit |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| openmeteo SDK | Raw fetch + JSON.parse | SDK handles FlatBuffers, avoids NaN JSON parsing issues, built-in retry; raw fetch saves a dependency but requires NaN handling and more boilerplate |
| Open-Meteo forecast endpoint (today) | NWS api.weather.gov | NWS has no API key but requires two-step lookup (coordinates → gridpoint → stations); Open-Meteo forecast is one call, same domain, no CORS issues |
| localStorage | idb-keyval / IndexedDB | localStorage is synchronous and simpler; at ~250KB for 15 years it fits comfortably; only upgrade if adding more variables or locations later |
| Single bulk archive request | 15 individual year requests | Single request is faster, simpler, uses fewer API call credits; Open-Meteo serves multi-year ranges from NVMe in under ~1-2 seconds |

**Installation:**
```bash
npm install openmeteo
```

---

## Architecture Patterns

### Recommended Project Structure

```
src/
├── services/
│   ├── openMeteo.ts        # fetchHistorical(), fetchCurrentWeather() — raw API calls
│   └── weatherCache.ts     # get/set/clear cache; TTL logic; clearAll() for refresh button
├── types/
│   └── weather.ts          # WeatherDay, HistoricalDataset, CurrentWeather interfaces
├── utils/
│   ├── dateUtils.ts        # getTodayLocal(), isLeapYear(), buildDateRange()
│   └── weatherTransform.ts # Transform raw SDK output → typed WeatherDay[]
└── data/
    └── weatherData.ts      # Top-level orchestrator: check cache → fetch → transform → cache
```

### Pattern 1: Two-Endpoint Strategy

**What:** Historical data comes from the archive endpoint; today's data from the forecast endpoint. They are fetched in parallel and composed into a single dataset.

**When to use:** Always — the archive endpoint has a confirmed ~2-day lag, making it unsuitable for today's conditions.

**Example:**
```typescript
// Source: Open-Meteo docs (archive-api.open-meteo.com + api.open-meteo.com)
import { fetchWeatherApi } from 'openmeteo';

// Historical (15 years)
const archiveUrl = 'https://archive-api.open-meteo.com/v1/archive';
const archiveParams = {
  latitude: [40.6892],
  longitude: [-73.9857],
  start_date: '2011-02-25',
  end_date: '2025-12-31',
  daily: ['temperature_2m_max', 'temperature_2m_min', 'precipitation_sum'],
  timezone: 'America/New_York',
  temperature_unit: 'fahrenheit',
  precipitation_unit: 'inch',
};

// Today's forecast (forecast_days=1 = today only)
const forecastUrl = 'https://api.open-meteo.com/v1/forecast';
const forecastParams = {
  latitude: [40.6892],
  longitude: [-73.9857],
  daily: ['temperature_2m_max', 'temperature_2m_min', 'precipitation_sum'],
  timezone: 'America/New_York',
  temperature_unit: 'fahrenheit',
  precipitation_unit: 'inch',
  forecast_days: 1,
};

const [archiveResponses, forecastResponses] = await Promise.all([
  fetchWeatherApi(archiveUrl, archiveParams),
  fetchWeatherApi(forecastUrl, forecastParams),
]);
```

### Pattern 2: Accessing SDK Response Data

**What:** The openmeteo SDK uses FlatBuffers internally. Daily variables are accessed by index — the index order must match the `daily` array order in your params.

**When to use:** Every time you read from a SDK response object.

**Example:**
```typescript
// Source: https://github.com/open-meteo/typescript README
const response = archiveResponses[0];
const utcOffsetSeconds = response.utcOffsetSeconds();
const daily = response.daily()!;

// Variables indexed by position in the request params array
const tempMax = daily.variables(0)!.valuesArray()!;   // temperature_2m_max
const tempMin = daily.variables(1)!.valuesArray()!;   // temperature_2m_min
const precip  = daily.variables(2)!.valuesArray()!;   // precipitation_sum

// Time array: Unix timestamps, must add utcOffsetSeconds for local time
const timeStart = Number(daily.timeStart());
const timeStep  = daily.timeInterval();
const times = Array.from(
  { length: tempMax.length },
  (_, i) => timeStart + i * timeStep
);
// Convert to YYYY-MM-DD strings in the local timezone
const dates = times.map(t => {
  const d = new Date((t + utcOffsetSeconds) * 1000);
  return d.toISOString().slice(0, 10); // safe: UTC Date offset already applied
});
```

### Pattern 3: Timezone-Safe "Today" Detection

**What:** Get today's local date in America/New_York without using `new Date().toISOString()` which returns UTC.

**When to use:** Every time you need to know what date "today" is locally (DATA-04).

**Example:**
```typescript
// Source: MDN Intl.DateTimeFormat
function getTodayLocal(tz = 'America/New_York'): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find(p => p.type === 'year')!.value;
  const m = parts.find(p => p.type === 'month')!.value;
  const d = parts.find(p => p.type === 'day')!.value;
  return `${y}-${m}-${d}`; // 'YYYY-MM-DD'
}
```

### Pattern 4: Leap Year Detection (No Date Constructor)

**What:** Determine if a year has Feb 29 using arithmetic — never `new Date(year, 1, 29)` in a filtering context where a non-leap year would silently produce March 1.

**When to use:** When filtering the 15-year dataset for a Feb 29 selected date (DATA-05).

**Example:**
```typescript
// Source: Standard Gregorian calendar rules
function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

// Filter dataset: when selectedDate is Feb 29, only include leap years
function filterForDate(
  dataset: WeatherDay[],
  month: number,
  day: number
): WeatherDay[] {
  if (month === 2 && day === 29) {
    return dataset.filter(d => isLeapYear(d.year));
  }
  return dataset.filter(d => d.month === month && d.day === day);
}
```

### Pattern 5: localStorage Cache with TTL

**What:** Two-tier cache — historical data cached permanently (never refetch); today's data expires after 1 hour. Cache key includes date and coordinates.

**When to use:** All read/write to browser storage for this app (DATA-03).

**Example:**
```typescript
// Key scheme: 'weather:historical:YYYY-MM-DD' for the selected date's 15-year block
// Key scheme: 'weather:current:YYYY-MM-DD' for today's conditions

interface CacheEntry<T> {
  data: T;
  cachedAt: number; // Unix ms
  permanent: boolean;
}

function getCached<T>(key: string): T | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  const entry: CacheEntry<T> = JSON.parse(raw);
  if (entry.permanent) return entry.data;
  // 1-hour TTL for current weather
  if (Date.now() - entry.cachedAt > 60 * 60 * 1000) {
    localStorage.removeItem(key);
    return null;
  }
  return entry.data;
}

function setCached<T>(key: string, data: T, permanent: boolean): void {
  const entry: CacheEntry<T> = { data, cachedAt: Date.now(), permanent };
  localStorage.setItem(key, JSON.stringify(entry));
}

// Exposed for the UI "refresh data" button — clears today's cache only
function clearCurrentWeatherCache(dateKey: string): void {
  localStorage.removeItem(`weather:current:${dateKey}`);
}

// Clears all weather cache (full refresh)
function clearAllWeatherCache(): void {
  Object.keys(localStorage)
    .filter(k => k.startsWith('weather:'))
    .forEach(k => localStorage.removeItem(k));
}
```

### Pattern 6: Single-Retry Error Wrapper

**What:** Wrap API calls with one automatic silent retry before surfacing the error.

**When to use:** All API calls in `openMeteo.ts` (per locked error handling decisions).

**Example:**
```typescript
async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch {
    // One silent retry
    return await fn();
  }
}
```

### Anti-Patterns to Avoid

- **Using `new Date().toISOString().slice(0,10)` for "today":** This returns UTC date. At 7pm EST, the UTC date is already tomorrow. Use `Intl.DateTimeFormat` with `timeZone: 'America/New_York'` instead.
- **Constructing `new Date('YYYY-02-29')` for non-leap years:** JavaScript silently rolls this to March 1. Use arithmetic leap-year detection before constructing any date for Feb 29.
- **Fetching one year at a time in a loop:** 15 sequential requests on page load is slower and uses more API credits. One range request returns the full dataset.
- **Storing raw SDK response objects in cache:** The FlatBuffers response is not serializable. Transform to plain objects before caching.
- **Using `response.ok` check without reading error body:** When Open-Meteo returns a non-2xx, the body contains a JSON error message useful for debugging — parse it.
- **Ignoring NaN/null in valuesArray():** The SDK's `valuesArray()` returns a Float32Array; missing data may appear as `NaN`. Always guard with `isNaN(value)` before displaying.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Open-Meteo API fetching | Custom fetch wrapper with FlatBuffers parsing | `openmeteo` npm SDK | FlatBuffers binary parsing is complex; SDK handles retry, type safety, and the binary protocol |
| NaN in JSON responses | Custom reviver function for JSON.parse | `openmeteo` SDK (FlatBuffers avoids the problem) | The SDK never goes through JSON.parse — NaN in the binary format maps to Float32 NaN directly in the Float32Array |
| Timezone date math | Manual UTC offset arithmetic | `Intl.DateTimeFormat` with timeZone option | DST transitions make manual offset math wrong twice yearly |
| Leap year check | Complex date manipulation | Single arithmetic expression `(y%4===0 && y%100!==0) \|\| y%400===0` | One line; no library needed; 100% reliable |

**Key insight:** The openmeteo SDK's use of FlatBuffers sidesteps the most dangerous pitfall in this domain — NaN values in JSON. Never switch to raw `fetch().then(r => r.json())` for Open-Meteo calls.

---

## Common Pitfalls

### Pitfall 1: UTC Date Bug After 7pm Local Time

**What goes wrong:** User opens app at 8pm EST. `new Date().toISOString()` returns tomorrow's UTC date. App fetches data for tomorrow, shows no historical data.

**Why it happens:** JavaScript's `Date` is internally UTC. `toISOString()` never returns local time. At 8pm EST (UTC-5), UTC is already 1am the next day.

**How to avoid:** Use `Intl.DateTimeFormat` with `timeZone: 'America/New_York'` to get today's local date string. Never use `new Date().toISOString().slice(0,10)` as the selected date.

**Warning signs:** Tests pass in the morning, fail after 7pm; CI tests in UTC timezone fail on date-boundary assertions.

### Pitfall 2: Feb 29 Silently Becomes March 1

**What goes wrong:** User navigates to Feb 29. Code iterates years and constructs `new Date(2023, 1, 29)` (2023 is not a leap year). JavaScript silently returns March 1, 2023. Data for March 1 appears in the Feb 29 view.

**Why it happens:** JavaScript Date constructor overflows day-of-month by rolling into the next month — no error is thrown.

**How to avoid:** Never construct a Date object for Feb 29 in a non-leap year. Use arithmetic `isLeapYear(year)` to filter before any date construction. For the dataset, filter entries: if selected date is Feb 29, only include rows where `isLeapYear(year)` is true.

**Warning signs:** App shows data for non-leap years when Feb 29 is selected; precipitation or temperature values look wrong in early March.

### Pitfall 3: Archive API Has ~2-Day Data Lag

**What goes wrong:** App tries to use the archive endpoint for today's weather. Response either has no data for today or returns stale yesterday data as "today."

**Why it happens:** Open-Meteo's historical archive uses ERA5 reanalysis datasets that finalize with a ~2-day processing delay. This is confirmed in GitHub issues and official documentation.

**How to avoid:** Use `api.open-meteo.com/v1/forecast` with `forecast_days=1` for today's conditions. The forecast endpoint is updated hourly and returns today's projected daily high/low, which is appropriate for the comparison anchor row.

**Warning signs:** Today's row shows data that matches yesterday's actual weather; "today" in the dataset appears to be 2 days ago.

### Pitfall 4: Variable Index Order in SDK Response

**What goes wrong:** Code requests `daily=['temperature_2m_max', 'temperature_2m_min', 'precipitation_sum']` but reads `daily.variables(0)` expecting precipitation. Temperature max and precipitation values are swapped.

**Why it happens:** The openmeteo SDK accesses variables by their integer index, not by name. The order of variables in the response exactly matches the order in the request params array.

**How to avoid:** Define the daily variables array as a typed constant and reference it by named index, or add a comment mapping index to variable name. Keep request order and access order in sync.

**Warning signs:** Temperature values look like rainfall amounts (e.g., "0.02°F" for precip, "72 inches" for temperature).

### Pitfall 5: Storing SDK Response Objects in Cache

**What goes wrong:** Code calls `localStorage.setItem('weather', JSON.stringify(sdkResponse))`. The FlatBuffers response object serializes to `{}` or throws. Cache is empty or corrupt.

**Why it happens:** The SDK returns FlatBuffers buffer objects — they are not plain JavaScript objects and don't serialize to JSON properly.

**How to avoid:** Transform the SDK response into a plain `WeatherDay[]` array of typed objects before caching. Cache only the transformed data.

**Warning signs:** localStorage contains empty objects; cache never produces hits; every reload refetches.

### Pitfall 6: localStorage Size Approaching Limit

**What goes wrong:** If the app later caches multiple dates (user browses several days), localStorage fills up and throws a `QuotaExceededError` that crashes the app silently.

**Why it happens:** localStorage is capped at ~5MB per origin across all keys. Each cached date's 15-year dataset is ~250KB. That allows roughly 20 cached dates before hitting the limit.

**How to avoid:** Wrap `localStorage.setItem` in a try/catch that catches `QuotaExceededError`; on quota failure, clear the oldest cache entries (or all entries) and retry. For v1 (single location, browsing a few dates), this is unlikely to trigger but should be handled defensively.

**Warning signs:** App works on first load but breaks after navigating to several different dates.

---

## Code Examples

Verified patterns from official sources:

### Full Archive Request for 15-Year Historical Data

```typescript
// Source: https://github.com/open-meteo/typescript README + archive-api.open-meteo.com docs
import { fetchWeatherApi } from 'openmeteo';

interface WeatherDay {
  date: string;       // 'YYYY-MM-DD'
  year: number;
  tempHighF: number | null;
  tempLowF: number | null;
  precipIn: number | null;
}

async function fetchHistoricalWeather(
  lat: number,
  lng: number,
  startDate: string,  // 'YYYY-MM-DD'
  endDate: string,    // 'YYYY-MM-DD'
): Promise<WeatherDay[]> {
  const url = 'https://archive-api.open-meteo.com/v1/archive';
  const params = {
    latitude: [lat],
    longitude: [lng],
    start_date: startDate,
    end_date: endDate,
    daily: ['temperature_2m_max', 'temperature_2m_min', 'precipitation_sum'],
    timezone: 'America/New_York',
    temperature_unit: 'fahrenheit',
    precipitation_unit: 'inch',
  };

  const responses = await fetchWeatherApi(url, params);
  const response = responses[0];
  const utcOffsetSeconds = response.utcOffsetSeconds();
  const daily = response.daily()!;

  const tempMax  = daily.variables(0)!.valuesArray()!;  // temperature_2m_max
  const tempMin  = daily.variables(1)!.valuesArray()!;  // temperature_2m_min
  const precip   = daily.variables(2)!.valuesArray()!;  // precipitation_sum
  const timeStart = Number(daily.timeStart());
  const timeStep  = daily.timeInterval();

  return Array.from({ length: tempMax.length }, (_, i) => {
    const ts = timeStart + i * timeStep;
    const d  = new Date((ts + utcOffsetSeconds) * 1000);
    const date = d.toISOString().slice(0, 10);
    return {
      date,
      year: parseInt(date.slice(0, 4), 10),
      tempHighF: isNaN(tempMax[i]) ? null : Math.round(tempMax[i]),
      tempLowF:  isNaN(tempMin[i]) ? null : Math.round(tempMin[i]),
      precipIn:  isNaN(precip[i])  ? null : precip[i],
    };
  });
}
```

### Fetch Today's Current Conditions

```typescript
// Source: https://open-meteo.com/en/docs (forecast endpoint)
async function fetchCurrentWeather(lat: number, lng: number): Promise<WeatherDay> {
  const url = 'https://api.open-meteo.com/v1/forecast';
  const params = {
    latitude: [lat],
    longitude: [lng],
    daily: ['temperature_2m_max', 'temperature_2m_min', 'precipitation_sum'],
    timezone: 'America/New_York',
    temperature_unit: 'fahrenheit',
    precipitation_unit: 'inch',
    forecast_days: 1,
  };

  const responses = await fetchWeatherApi(url, params);
  const response = responses[0];
  const utcOffsetSeconds = response.utcOffsetSeconds();
  const daily = response.daily()!;

  const tempMax = daily.variables(0)!.valuesArray()!;
  const tempMin = daily.variables(1)!.valuesArray()!;
  const precip  = daily.variables(2)!.valuesArray()!;
  const ts = Number(daily.timeStart());
  const d  = new Date((ts + utcOffsetSeconds) * 1000);
  const date = d.toISOString().slice(0, 10);

  return {
    date,
    year: parseInt(date.slice(0, 4), 10),
    tempHighF: isNaN(tempMax[0]) ? null : Math.round(tempMax[0]),
    tempLowF:  isNaN(tempMin[0]) ? null : Math.round(tempMin[0]),
    precipIn:  isNaN(precip[0])  ? null : precip[0],
  };
}
```

### Deriving Local Date (DATA-04)

```typescript
// Source: MDN Intl.DateTimeFormat
// Returns 'YYYY-MM-DD' in the local timezone — correct after 7pm EST
function getTodayLocalDate(tz = 'America/New_York'): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const get = (type: string) => parts.find(p => p.type === type)!.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
}
```

### Building a 15-Year Date Range

```typescript
// Given a selected date like '2026-02-25', derive start_date 15 years ago
function build15YearRange(selectedDate: string): { startDate: string; endDate: string } {
  const [, month, day] = selectedDate.split('-');
  const currentYear = parseInt(getTodayLocalDate().slice(0, 4), 10);
  const startYear = currentYear - 15;
  // Request full years for both endpoints so we can filter client-side
  return {
    startDate: `${startYear}-01-01`,
    endDate: selectedDate,
  };
}
```

---

## Decisions for Claude's Discretion

### Current Weather API: Recommendation

**Recommendation: Use Open-Meteo's forecast endpoint (`api.open-meteo.com/v1/forecast`)**

Evidence:
- Same SDK, same request pattern, no additional dependency or CORS concern
- `forecast_days=1` returns today's projected daily high/low/precipitation as of the most recent hourly model run
- No API key required; same free tier as the archive endpoint
- NWS `api.weather.gov` is a viable alternative but requires a 2-step lookup (coordinates → gridpoints → stations → observations) and returns hourly observed data rather than daily aggregates — more complex for no benefit

The Open-Meteo forecast endpoint is not "actual" observed weather — it's a model forecast for today. However, for the comparison anchor use case ("what is today like?"), a high-confidence same-day forecast is functionally equivalent to observations, especially since the archive data is itself model-derived (ERA5 reanalysis).

### Request Architecture: Recommendation

**Recommendation: Single bulk archive request spanning the full date range**

Evidence:
- Open-Meteo NVMe-backed storage serves multi-year ranges in under 2 seconds (per official blog post)
- One network request is simpler, faster, and uses fewer API credits than 15 sequential year requests
- The response contains all years as a continuous time array; client-side filtering extracts the target date across all years
- Rate limit math: 15 years / 2 weeks per API credit = ~536 API credits per request — well within 10,000/day and 5,000/hour limits

**Filter strategy:** Request the full 15-year range. Client-side, filter the returned daily array to rows where the date's month+day matches the selected date. For Feb 29, additionally filter to leap years only.

### localStorage Key Structure: Recommendation

**Recommendation: Key by selected `month-day` plus coordinate hash**

```
weather:history:{MM}-{DD}:{lat},{lng}   → WeatherDay[] (permanent)
weather:current:{YYYY}-{MM}-{DD}:{lat},{lng} → WeatherDay (1-hour TTL)
```

Rationale:
- History key is per calendar date (month+day), not per full date — all 15 years for "Feb 25" are cached under one key, so browsing "Feb 25" in different years doesn't create redundant entries
- Current key includes the full date so it auto-invalidates the next day (even before the 1-hour TTL fires)
- Coordinates are included for future-proofing when location switching is added (v2)

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Open-Meteo JSON API | Open-Meteo FlatBuffers SDK (`openmeteo` npm) | 2023 | Faster parsing, no NaN JSON issue, type annotations |
| Manual UTC offset math for timezone | `Intl.DateTimeFormat` with IANA timezone | Widely supported since ~2020 | Eliminates DST-related date bugs |
| `moment.js` for date manipulation | Native JS + `Intl.DateTimeFormat` | moment.js deprecated 2020 | No library needed for this app's simple date needs |
| localStorage synchronous API | Same (still appropriate at this data scale) | — | IndexedDB upgrade only needed if > ~20 cached dates |

**Deprecated/outdated:**
- `moment.js`: Deprecated; the date operations in this app (leap year check, YYYY-MM-DD string formatting) don't need it
- Open-Meteo `past_days` parameter: Only covers up to 92 days; use `start_date`/`end_date` on the archive endpoint for 15-year range
- `current_weather` (old boolean param): Replaced by the `current` array parameter in recent Open-Meteo API versions

---

## Open Questions

1. **Does the openmeteo SDK's FlatBuffers response guarantee no NaN, or can `valuesArray()` still contain Float32 NaN?**
   - What we know: The SDK uses FlatBuffers binary protocol internally; NaN in Float32 is a valid binary representation
   - What's unclear: Whether Open-Meteo encodes missing data as NaN or null in FlatBuffers; the README does not address this
   - Recommendation: Always guard with `isNaN(value)` when reading from `valuesArray()` — defensive coding costs nothing and prevents silent data corruption

2. **Does the archive endpoint return data through yesterday, or does the ~2-day lag mean it stops 2+ days ago?**
   - What we know: The lag is ~2 days (confirmed via GitHub issues); archive data is ERA5 which finalizes with delay
   - What's unclear: Exact cutoff date varies; may be 1-3 days depending on data processing pipeline
   - Recommendation: Use the forecast endpoint for today; set archive `end_date` to 2-3 days before today to avoid incomplete/missing tail data, or simply filter out entries with null values at the tail

3. **Will a single 15-year archive request reliably complete within a user-acceptable timeout (< 10 seconds)?**
   - What we know: Open-Meteo claims "under 10ms" for API response time; multi-year data served from NVMe
   - What's unclear: Real-world latency from Brooklyn, NY user to European servers under load; the "10ms" claim likely excludes network RTT
   - Recommendation: Per the STATE.md blockers note, validate with a real test call before committing to single-request architecture; set a 15-second timeout; network RTT from NYC to EU is typically 80-120ms

4. **What happens if the selected date is today and the user is browsing past dates — does "current year is always anchored at top" require a separate fetch or can it be cached alongside history?**
   - What we know: The context says current year is always anchored, even when browsing past dates
   - What's unclear: Whether "current year" means today's actual weather (forecast endpoint) or this year's historical data for the selected month/day (archive endpoint)
   - Recommendation: Treat "today's row" as always being the forecast endpoint result for the actual current date; "this year's historical data for the selected date" is part of the archive dataset and appears in the list for its correct year

---

## Sources

### Primary (HIGH confidence)
- `archive-api.open-meteo.com/v1/archive` — official endpoint docs for historical API; confirmed `start_date`/`end_date`, `temperature_unit=fahrenheit`, `precipitation_unit=inch`, `timezone` parameter
- `api.open-meteo.com/v1/forecast` — official endpoint docs; confirmed `forecast_days=1`, `daily` variables, `timezone` parameter
- `https://github.com/open-meteo/typescript` — official SDK README; confirmed `fetchWeatherApi`, `valuesArray()`, `utcOffsetSeconds()`, v1.2.3
- `https://open-meteo.com/en/pricing` — confirmed free tier: 10,000 calls/day, 5,000/hour, 600/minute; fractional call counting for large date ranges
- `https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat` — `Intl.DateTimeFormat` with `timeZone` option

### Secondary (MEDIUM confidence)
- `https://github.com/open-meteo/open-meteo/issues/1480` — confirms ~2-day archive lag; maintainer Patrick Zippenfenig confirmed ERA5 finalization delay
- `https://github.com/open-meteo/open-meteo/issues/850` — timezone parameter bug report; confirmed timestamp conversion approach with `utcOffsetSeconds`
- `https://github.com/jakearchibald/idb-keyval` — idb-keyval library documentation; ~600 bytes, IndexedDB wrapper
- Web search: JavaScript `new Date('YYYY-02-29')` rolls to March 1 in non-leap years — confirmed across multiple sources including MDN and moment.js issues

### Tertiary (LOW confidence)
- Open-Meteo "under 10ms" response time claim — from official blog/marketing copy; real-world network RTT from US will be higher (80-150ms typical)
- localStorage 5MB limit — widely documented but browser-specific; Chrome enforces ~5MB, Firefox ~5MB, Safari varies
- NaN handling in `valuesArray()` Float32Array — inferred from Open-Meteo using NaN for missing data in JSON (confirmed in PR #508 for ECMWF rain data) and Float32 NaN representation; not directly verified for the FlatBuffers SDK path

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — `openmeteo` SDK is the official library; verified on GitHub and npm with current version
- Architecture: HIGH — two-endpoint strategy is confirmed necessary by documented archive lag; patterns derived from official SDK examples
- Pitfalls: HIGH (UTC date bug, leap year, archive lag) / MEDIUM (localStorage quota edge case) — primary pitfalls verified from official sources and maintainer comments
- Cache design: MEDIUM — localStorage key scheme is Claude's recommendation; size estimate is calculated (~250KB for 15yr × 3 vars) not measured

**Research date:** 2026-02-25
**Valid until:** 2026-03-25 (Open-Meteo API is stable; SDK versioning is active so check for new releases)
