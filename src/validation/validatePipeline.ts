/**
 * End-to-end validation script for the weather data pipeline.
 *
 * Exercises the full pipeline against real Open-Meteo APIs:
 *   fetchHistorical → transformArchiveResponse → filterForDate → cache → return
 *   fetchCurrentWeather → transformForecastResponse → return
 *   getWeatherData() orchestrator (cache-check → parallel fetch → filter → sort)
 *
 * Run with: npx tsx src/validation/validatePipeline.ts
 *
 * Node.js environment requires a localStorage polyfill — the cache service
 * uses localStorage, which is browser-only. A Map-backed polyfill is injected
 * into globalThis before any modules are imported.
 */

// ─── localStorage polyfill (must run before module imports) ──────────────────
// The cache service (weatherCache.ts) uses localStorage, which is not available
// in Node.js. This in-memory polyfill mirrors the localStorage API used by the
// cache service: getItem, setItem, removeItem, key, length.

type LocalStoragePolyfill = {
  _store: Map<string, string>;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  key(index: number): string | null;
  get length(): number;
};

const localStoragePolyfill: LocalStoragePolyfill = {
  _store: new Map<string, string>(),
  getItem(key: string): string | null {
    return this._store.get(key) ?? null;
  },
  setItem(key: string, value: string): void {
    this._store.set(key, value);
  },
  removeItem(key: string): void {
    this._store.delete(key);
  },
  key(index: number): string | null {
    const keys = Array.from(this._store.keys());
    return index < keys.length ? keys[index] : null;
  },
  get length(): number {
    return this._store.size;
  },
};

// Inject polyfill into globalThis before any module is imported
(globalThis as typeof globalThis & { localStorage: LocalStoragePolyfill }).localStorage =
  localStoragePolyfill;

// ─── Module imports (after polyfill is in place) ──────────────────────────────
import { getTodayLocal, isLeapYear, filterForDate, parseDate } from '../utils/dateUtils.js';
import { fetchHistorical, fetchCurrentWeather } from '../services/openMeteo.js';
import { getWeatherData } from '../data/weatherData.js';
import type { WeatherDataset } from '../types/weather.js';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const BROOKLYN_LAT = 40.6892;
const BROOKLYN_LNG = -73.9857;

let passed = 0;
let failed = 0;
const failures: string[] = [];

function pass(label: string): void {
  console.log(`  [PASS] ${label}`);
  passed++;
}

function fail(label: string, detail?: string): void {
  const msg = detail ? `${label} — ${detail}` : label;
  console.log(`  [FAIL] ${msg}`);
  failed++;
  failures.push(msg);
}

function section(title: string): void {
  console.log(`\n── Check ${title} ──`);
}

// ─── Main validation ──────────────────────────────────────────────────────────

async function main(): Promise<void> {
  console.log('Weather Data Pipeline Validation');
  console.log('================================');
  console.log(`Run started: ${new Date().toISOString()}`);

  // ── Check 1: Today's local date detection ────────────────────────────────
  section('1: Today\'s local date detection');
  const todayStr = getTodayLocal('America/New_York');
  console.log(`  getTodayLocal('America/New_York') → ${todayStr}`);
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  if (datePattern.test(todayStr)) {
    pass('Valid YYYY-MM-DD string returned');
  } else {
    fail('Expected YYYY-MM-DD format', `got: "${todayStr}"`);
  }

  // ── Check 2: Leap year utility ───────────────────────────────────────────
  section('2: Leap year utility');
  const leapCases: Array<{ year: number; expected: boolean }> = [
    { year: 2024, expected: true },
    { year: 2023, expected: false },
    { year: 1900, expected: false },
    { year: 2000, expected: true },
  ];
  for (const { year, expected } of leapCases) {
    const result = isLeapYear(year);
    if (result === expected) {
      pass(`isLeapYear(${year}) === ${expected}`);
    } else {
      fail(`isLeapYear(${year})`, `expected ${expected}, got ${result}`);
    }
  }

  // ── Check 3: Historical data fetch (real API call) ───────────────────────
  section('3: Historical data fetch (real API call — may take a few seconds)');
  let historicalData: ReturnType<typeof filterForDate> = [];
  let check3Passed = false;
  try {
    const t0 = Date.now();
    const startDate = '2011-01-01';
    const endDate = todayStr;
    const raw = await fetchHistorical(BROOKLYN_LAT, BROOKLYN_LNG, startDate, endDate);
    const elapsed = Date.now() - t0;
    historicalData = raw;

    console.log(`  Total days returned: ${raw.length}`);
    console.log(`  First date: ${raw[0]?.date ?? 'n/a'}`);
    console.log(`  Last date: ${raw[raw.length - 1]?.date ?? 'n/a'}`);
    console.log(`  Response time: ${elapsed}ms`);

    const nonNullTemp = raw.filter(d => d.tempHighF !== null && d.tempLowF !== null);
    console.log(`  Entries with non-null tempHighF+tempLowF: ${nonNullTemp.length} / ${raw.length}`);

    if (raw.length < 5000) {
      fail('Expected > 5000 entries', `got ${raw.length}`);
    } else if (!raw[0]?.date.startsWith('2011')) {
      fail('Expected first date in 2011', `got ${raw[0]?.date}`);
    } else if (nonNullTemp.length < raw.length * 0.9) {
      fail('Expected > 90% of entries to have non-null temps', `got ${nonNullTemp.length}/${raw.length}`);
    } else {
      pass(`Historical fetch: ${raw.length} entries spanning ${raw[0]?.date} to ${raw[raw.length - 1]?.date} (${elapsed}ms)`);
      check3Passed = true;
    }
  } catch (err) {
    fail('Historical API call threw an error', String(err));
  }

  // ── Check 4: Today's forecast fetch (real API call) ──────────────────────
  section('4: Today\'s forecast fetch (real API call)');
  let forecastDay: Awaited<ReturnType<typeof fetchCurrentWeather>> | null = null;
  try {
    const t0 = Date.now();
    const forecast = await fetchCurrentWeather(BROOKLYN_LAT, BROOKLYN_LNG);
    const elapsed = Date.now() - t0;
    forecastDay = forecast;

    console.log(`  Returned date: ${forecast.date}`);
    console.log(`  tempHighF: ${forecast.tempHighF}`);
    console.log(`  tempLowF: ${forecast.tempLowF}`);
    console.log(`  precipIn: ${forecast.precipIn}`);
    console.log(`  Response time: ${elapsed}ms`);

    if (forecast.date !== todayStr) {
      fail('Forecast date should match today', `got "${forecast.date}", expected "${todayStr}"`);
    } else if (typeof forecast.tempHighF !== 'number' || isNaN(forecast.tempHighF)) {
      fail('tempHighF should be a number (not null, not NaN)', `got ${forecast.tempHighF}`);
    } else if (typeof forecast.tempLowF !== 'number' || isNaN(forecast.tempLowF)) {
      fail('tempLowF should be a number (not null, not NaN)', `got ${forecast.tempLowF}`);
    } else {
      pass(`Forecast fetch: ${forecast.date} High=${forecast.tempHighF}°F Low=${forecast.tempLowF}°F Precip=${forecast.precipIn}in (${elapsed}ms)`);
    }
  } catch (err) {
    fail('Forecast API call threw an error', String(err));
  }

  // ── Check 5: Date filtering (today's month-day) ──────────────────────────
  section('5: Date filtering (today\'s month-day)');
  if (check3Passed && historicalData.length > 0) {
    const today = parseDate(todayStr);
    const currentMonth = today.month;
    const currentDay = today.day;
    const filtered = filterForDate(historicalData, currentMonth, currentDay);

    console.log(`  Filtering for ${String(currentMonth).padStart(2,'0')}-${String(currentDay).padStart(2,'0')}`);
    console.log(`  Matching entries: ${filtered.length}`);
    const years = filtered.map(d => d.year).sort();
    console.log(`  Years represented: ${years.join(', ')}`);

    const allMatch = filtered.every(d => d.month === currentMonth && d.day === currentDay);
    if (filtered.length < 10) {
      fail('Expected ~15 entries for today\'s date', `got ${filtered.length}`);
    } else if (!allMatch) {
      fail('All entries should have matching month-day', 'some entries have wrong month or day');
    } else {
      pass(`Date filter: ${filtered.length} entries for ${currentMonth}/${currentDay} across years ${years[0]}–${years[years.length - 1]}`);
    }
  } else {
    fail('Skipped — Check 3 failed (no historical data available)');
  }

  // ── Check 6: Feb 29 filtering ────────────────────────────────────────────
  section('6: Feb 29 filtering (leap years only)');
  if (check3Passed && historicalData.length > 0) {
    const feb29 = filterForDate(historicalData, 2, 29);

    console.log(`  Entries for Feb 29: ${feb29.length}`);
    const years = feb29.map(d => d.year).sort();
    console.log(`  Years: ${years.join(', ')}`);

    const expectedLeapYears = [2012, 2016, 2020, 2024];
    const allLeap = years.every(y => isLeapYear(y));
    const hasExpectedYears = expectedLeapYears.every(y => years.includes(y));
    const noNonLeap = years.every(y => [2012, 2016, 2020, 2024].includes(y));

    if (!allLeap) {
      fail('All Feb 29 entries should be from leap years', `non-leap years found: ${years.filter(y => !isLeapYear(y)).join(', ')}`);
    } else if (!hasExpectedYears) {
      const missing = expectedLeapYears.filter(y => !years.includes(y));
      fail('Expected leap years 2012, 2016, 2020, 2024', `missing: ${missing.join(', ')}`);
    } else if (!noNonLeap) {
      const extra = years.filter(y => ![2012, 2016, 2020, 2024].includes(y));
      fail('Only expected leap years 2012, 2016, 2020, 2024', `unexpected: ${extra.join(', ')}`);
    } else {
      pass(`Feb 29 filter: ${feb29.length} entries, all leap years: ${years.join(', ')}`);
    }
  } else {
    fail('Skipped — Check 3 failed (no historical data available)');
  }

  // ── Check 7: Full orchestrator pipeline ──────────────────────────────────
  section('7: Full orchestrator pipeline (getWeatherData)');
  let orchestratorResult: WeatherDataset | null = null;
  try {
    const t0 = Date.now();
    const result = await getWeatherData(todayStr);
    const elapsed = Date.now() - t0;

    console.log(`  Result type: ${'historicalData' in result ? 'WeatherDataset' : 'WeatherError'}`);

    if (!('historicalData' in result)) {
      fail('Expected WeatherDataset, got WeatherError', JSON.stringify(result));
    } else {
      orchestratorResult = result;
      console.log(`  historicalData.length: ${result.historicalData.length}`);
      console.log(`  currentWeather: ${result.currentWeather !== null ? `${result.currentWeather.date} High=${result.currentWeather.tempHighF}°F` : 'null'}`);
      console.log(`  selectedDate: ${result.selectedDate}`);
      console.log(`  Time for full pipeline: ${elapsed}ms`);
      pass(`Orchestrator: returned WeatherDataset with ${result.historicalData.length} historical entries, currentWeather=${result.currentWeather !== null ? 'present' : 'null'}`);
    }
  } catch (err) {
    fail('getWeatherData() threw an error', String(err));
  }

  // ── Check 8: Cache verification ──────────────────────────────────────────
  section('8: Cache verification (second call should be near-instant)');
  if (orchestratorResult !== null) {
    try {
      const t0 = Date.now();
      const result2 = await getWeatherData(todayStr);
      const elapsed2 = Date.now() - t0;

      console.log(`  Second call time: ${elapsed2}ms`);

      if (!('historicalData' in result2)) {
        fail('Second call returned WeatherError instead of WeatherDataset');
      } else if (elapsed2 > 50) {
        fail(`Cache hit should be < 50ms`, `took ${elapsed2}ms — may have made network calls`);
      } else {
        pass(`Cache hit: second call completed in ${elapsed2}ms (< 50ms)`);
      }
    } catch (err) {
      fail('Second getWeatherData() call threw an error', String(err));
    }
  } else {
    fail('Skipped — Check 7 failed (no orchestrator result)');
  }

  // ── Check 9: Temperature precision ──────────────────────────────────────
  section('9: Temperature precision (whole numbers, no decimals)');
  if (orchestratorResult !== null) {
    const sample = orchestratorResult.historicalData.slice(0, 3);
    console.log('  Sample entries:');
    for (const d of sample) {
      console.log(`    ${d.date}: High=${d.tempHighF}°F, Low=${d.tempLowF}°F`);
    }

    const allWhole = orchestratorResult.historicalData.every(d => {
      const highOk = d.tempHighF === null || Number.isInteger(d.tempHighF);
      const lowOk  = d.tempLowF  === null || Number.isInteger(d.tempLowF);
      return highOk && lowOk;
    });

    if (allWhole) {
      pass('All temperature values are whole numbers (or null)');
    } else {
      const badEntries = orchestratorResult.historicalData
        .filter(d => (d.tempHighF !== null && !Number.isInteger(d.tempHighF)) ||
                     (d.tempLowF  !== null && !Number.isInteger(d.tempLowF)));
      fail('Some temperature values have decimal places', `${badEntries.length} entries affected, e.g. ${badEntries[0]?.date} High=${badEntries[0]?.tempHighF} Low=${badEntries[0]?.tempLowF}`);
    }
  } else {
    fail('Skipped — Check 7 failed (no orchestrator result)');
  }

  // ── Summary ───────────────────────────────────────────────────────────────
  const total = passed + failed;
  console.log(`\n${'═'.repeat(40)}`);
  console.log(`SUMMARY: ${passed}/${total} checks passed`);

  if (failures.length > 0) {
    console.log('\nFailed checks:');
    failures.forEach((f, i) => console.log(`  ${i + 1}. ${f}`));
  } else {
    console.log('All checks passed. Data pipeline validated successfully.');
  }
  console.log('═'.repeat(40));

  // Exit with non-zero code if any checks failed
  process.exit(failed > 0 ? 1 : 0);
}

main().catch(err => {
  console.error('\nValidation script encountered an unexpected error:');
  console.error(err);
  process.exit(1);
});
