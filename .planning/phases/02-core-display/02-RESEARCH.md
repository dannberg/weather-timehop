# Phase 2: Core Display - Research

**Researched:** 2026-02-25
**Domain:** React 19 UI composition, async state management, CSS skeleton animation, native date input
**Confidence:** HIGH

---

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Row design and today's anchor
- Compact single-line rows — table-style, dense and scannable
- Columns in order: Year | High | Low | Precip
- Today's row: bold text + accent background color, visually distinct at the top
- Subtle divider line separating today's row from the historical year rows below

#### Loading and error states
- Skeleton rows with shimmer animation while data fetches — gray placeholders mimicking final row layout
- On date change, clear old data and show skeleton immediately (don't keep stale data visible)
- API errors: inline error message replaces the list area, with a "Try again" retry button

#### Date picker placement and behavior
- App title ("Weather Timehop" or similar) at the very top of the page
- Date picker below the title, above the list — primary control, always visible
- Native HTML date input (no custom calendar component)
- "Today" button next to the date picker for quick navigation back to current date
- Date picker defaults to today on load

#### Data formatting
- Temperatures as whole numbers, rounded to nearest integer (e.g., 72°F)
- Precipitation with one decimal place (e.g., 0.3 in)
- Zero-precipitation days show "0.0 in" (consistent formatting, no dashes)
- Historical years sorted most recent first (2025 at top, older years below)

### Claude's Discretion
- Exact accent color for today's row
- Skeleton row count and shimmer timing
- Error message copy
- Spacing and typography details
- App title exact wording

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope
</user_constraints>

---

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|-----------------|
| DISP-01 | User sees a year-by-year list showing high temp, low temp, and precipitation for each past year on the selected date | Table/list rendering with WeatherDay[] from Phase 1 getWeatherData(); formatting helpers for temps and precip |
| DISP-02 | Today's weather row is visually distinct at the top of the list as the comparison anchor | Discriminated union state handles currentWeather presence; CSS accent class + bold + divider |
| DISP-07 | User sees a loading state while data is being fetched | Skeleton shimmer pattern via CSS keyframes; state machine with 'loading' discriminant |
| NAV-01 | User can pick any date via a date picker, defaulting to today | Native `<input type="date">` controlled by useState; getTodayLocal() for YYYY-MM-DD default; useEffect re-fetch on date change |
| NAV-02 | App defaults to Brooklyn, NY (zip 11201 / coordinates 40.6892, -73.9857) | BROOKLYN_LAT / BROOKLYN_LNG constants already exported from weatherData.ts — pass as defaults |
</phase_requirements>

---

## Summary

Phase 2 builds the first visible layer of the app: wiring Phase 1's `getWeatherData()` orchestrator to a React 19 component tree that renders the year-by-year comparison table. The technical surface is well-understood — React 19, TypeScript strict mode, Vite, and plain CSS are already in place from the scaffold. No new libraries are required for this phase; everything needed is either already installed or achievable with native HTML and CSS.

The core challenge is async state management. The `getWeatherData()` function returns either a `WeatherDataset` or a `WeatherError` — a discriminated union at the data layer. The correct pattern in the UI layer mirrors this with a TypeScript discriminated union state type (`idle | loading | success | error`) managed by a custom hook. This approach prevents impossible states (e.g., `isLoading=true` and `data !== null` simultaneously) and gives TypeScript exhaustive checking for every render branch.

The shimmer skeleton and date picker are straightforward: CSS keyframes for the shimmer (no library), native `<input type="date">` for the picker (no library), and `getTodayLocal()` — already written in Phase 1 — for the timezone-correct default value. The only gotcha is React 19 StrictMode's double-fire of `useEffect` in development; using an `isCancelled` flag prevents stale state updates from the first aborted run.

**Primary recommendation:** Use a single `useWeatherData` custom hook with a discriminated union state type, call it from `App.tsx`, and build three display components: `DatePicker`, `WeatherTable` (renders both today's row and historical rows), and `SkeletonTable`.

---

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| react | ^19.2.0 | UI rendering and state | Already installed; project scaffold |
| react-dom | ^19.2.0 | DOM mounting | Already installed |
| typescript | ~5.9.3 | Type safety | Already installed; strict mode active |
| vite | ^7.3.1 | Dev server and build | Already installed |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| (none needed) | - | - | No additional libraries required for Phase 2 |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Native `<input type="date">` | react-datepicker | User decided: native only. Avoids bundle cost and custom calendar UI complexity. |
| Plain CSS keyframes for shimmer | react-loading-skeleton | User decided: shimmer via CSS. No library, full control, ~10 lines of CSS. |
| Custom hook + useState | React `use()` hook (React 19) | `use()` requires Suspense boundary and promise-based API — getWeatherData() already handles error states internally, making Suspense wiring awkward. useState + useEffect is the correct fit here. |
| Discriminated union state | Multiple boolean flags | Discriminated unions prevent impossible states and give exhaustive TypeScript checking. Multiple booleans allow `loading=true, data=present` simultaneously, causing subtle rendering bugs. |

**Installation:**
```bash
# No new packages needed — all dependencies are already installed
```

---

## Architecture Patterns

### Recommended Project Structure

The existing `src/` structure from Phase 1 should be extended as follows. Keep the data/services/utils separation already established, and add a `components/` folder for UI components:

```
src/
├── components/           # NEW: UI components for Phase 2
│   ├── DatePicker.tsx    # Date input + Today button
│   ├── WeatherTable.tsx  # Today row + historical rows (renders both)
│   └── SkeletonTable.tsx # Skeleton placeholder rows with shimmer
├── hooks/                # NEW: Custom hook for async data fetching
│   └── useWeatherData.ts # Discriminated union state + getWeatherData() wiring
├── data/
│   └── weatherData.ts    # Phase 1: getWeatherData(), BROOKLYN_LAT/LNG
├── services/
│   ├── openMeteo.ts      # Phase 1: API fetch functions
│   └── weatherCache.ts   # Phase 1: localStorage cache
├── types/
│   └── weather.ts        # Phase 1: WeatherDay, WeatherDataset, WeatherError
├── utils/
│   ├── dateUtils.ts      # Phase 1: getTodayLocal(), parseDate(), etc.
│   └── weatherTransform.ts # Phase 1: transform functions
├── App.tsx               # Root: wires hook to components
├── App.css               # Global styles (replace Vite defaults)
├── index.css             # Base reset/typography
└── main.tsx              # Entry point (no changes needed)
```

### Pattern 1: Discriminated Union Async State

**What:** A single state variable with mutually exclusive `status` discriminants (`idle | loading | success | error`) replaces multiple boolean flags.

**When to use:** Any async operation where loading, success, and error are mutually exclusive render states. This is the canonical pattern for data fetching in TypeScript React as of 2025.

**Why it matters here:** `getWeatherData()` already returns a discriminated union (`WeatherDataset | WeatherError`). The UI state type should mirror that structure cleanly.

**Example:**
```typescript
// Source: https://stevekinney.com/courses/react-typescript/loading-states-error-handling
// src/hooks/useWeatherData.ts

import { useState, useEffect } from 'react';
import { getWeatherData, BROOKLYN_LAT, BROOKLYN_LNG } from '../data/weatherData';
import type { WeatherDataset, WeatherError } from '../types/weather';

type WeatherState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; dataset: WeatherDataset }
  | { status: 'error'; error: WeatherError };

export function useWeatherData(selectedDate: string) {
  const [state, setState] = useState<WeatherState>({ status: 'idle' });

  useEffect(() => {
    let isCancelled = false;

    // Clear stale data immediately (per locked decision)
    setState({ status: 'loading' });

    getWeatherData(selectedDate, BROOKLYN_LAT, BROOKLYN_LNG)
      .then(result => {
        if (isCancelled) return;
        // WeatherError has a 'type' field; WeatherDataset has 'selectedDate'
        if ('type' in result) {
          setState({ status: 'error', error: result as WeatherError });
        } else {
          setState({ status: 'success', dataset: result as WeatherDataset });
        }
      })
      .catch(() => {
        if (isCancelled) return;
        setState({
          status: 'error',
          error: {
            type: 'network',
            message: 'Weather API is currently unavailable. Please try again later.',
            historicalAvailable: false,
            currentAvailable: false,
          },
        });
      });

    return () => { isCancelled = true; };
  }, [selectedDate]);

  return state;
}
```

**Note on AbortController vs isCancelled flag:** `getWeatherData()` is NOT the browser `fetch()` — it wraps the `openmeteo` SDK. AbortController signals would need to thread through multiple layers. The `isCancelled` flag is simpler and correct: it prevents stale state updates when `selectedDate` changes before the previous fetch resolves. React StrictMode's double-fire causes the cleanup to run immediately — `isCancelled = true` on the first mount correctly suppresses the stale result from that first (development-only) fire.

### Pattern 2: Date Picker with Controlled State

**What:** Native `<input type="date">` controlled by React state. The `value` attribute requires `YYYY-MM-DD` string format. Use `getTodayLocal()` from Phase 1 for the timezone-correct initial value.

**When to use:** Anywhere the user selects a calendar date.

**Example:**
```typescript
// src/components/DatePicker.tsx
import { getTodayLocal } from '../utils/dateUtils';

interface DatePickerProps {
  value: string;           // YYYY-MM-DD
  onChange: (date: string) => void;
}

export function DatePicker({ value, onChange }: DatePickerProps) {
  return (
    <div className="date-picker-row">
      <input
        type="date"
        value={value}
        onChange={e => onChange(e.target.value)}
        max={getTodayLocal()}   // Prevent future date selection
      />
      <button onClick={() => onChange(getTodayLocal())}>Today</button>
    </div>
  );
}
```

**Critical:** Use `getTodayLocal()` (not `new Date().toISOString().slice(0, 10)`) for all default/today values. `toISOString()` returns UTC and gives the wrong date after 7pm EST — this was the DATA-04 fix from Phase 1.

### Pattern 3: WeatherTable with Today Row + Historical Rows

**What:** A single table component renders both today's anchor row and the historical year rows. Today's row is at the top with a special CSS class. A visual divider separates it from historical rows.

**When to use:** The comparison list is a single cohesive table — splitting today's row into a separate component would break the visual continuity and the `<table>` semantic structure.

**Example:**
```typescript
// src/components/WeatherTable.tsx
import type { WeatherDataset } from '../types/weather';

function formatTemp(val: number | null): string {
  return val !== null ? `${val}°F` : '—';
}

function formatPrecip(val: number | null): string {
  return val !== null ? `${val.toFixed(1)} in` : '—';
}

interface WeatherTableProps {
  dataset: WeatherDataset;
}

export function WeatherTable({ dataset }: WeatherTableProps) {
  const { currentWeather, historicalData } = dataset;

  return (
    <table className="weather-table">
      <thead>
        <tr>
          <th>Year</th>
          <th>High</th>
          <th>Low</th>
          <th>Precip</th>
        </tr>
      </thead>
      <tbody>
        {/* Today's anchor row */}
        <tr className="today-row">
          <td>Today</td>
          <td>{currentWeather ? formatTemp(currentWeather.tempHighF) : 'N/A'}</td>
          <td>{currentWeather ? formatTemp(currentWeather.tempLowF) : 'N/A'}</td>
          <td>{currentWeather ? formatPrecip(currentWeather.precipIn) : 'N/A'}</td>
        </tr>
        {/* Divider row */}
        <tr className="divider-row" aria-hidden="true">
          <td colSpan={4}></td>
        </tr>
        {/* Historical rows — already sorted year descending by Phase 1 */}
        {historicalData.map(day => (
          <tr key={day.year}>
            <td>{day.year}</td>
            <td>{formatTemp(day.tempHighF)}</td>
            <td>{formatTemp(day.tempLowF)}</td>
            <td>{formatPrecip(day.precipIn)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

### Pattern 4: Skeleton Table with Shimmer

**What:** Placeholder rows that mimic the final table layout, animated with a CSS shimmer. Shown while `state.status === 'loading'`. Row count should match a typical result set (~15 rows).

**Example:**
```typescript
// src/components/SkeletonTable.tsx

export function SkeletonTable() {
  const rows = Array.from({ length: 16 }); // 1 today + 15 historical

  return (
    <table className="weather-table skeleton-table" aria-busy="true" aria-label="Loading weather data">
      <thead>
        <tr>
          <th>Year</th><th>High</th><th>Low</th><th>Precip</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((_, i) => (
          <tr key={i}>
            <td><span className="skeleton-cell" /></td>
            <td><span className="skeleton-cell" /></td>
            <td><span className="skeleton-cell" /></td>
            <td><span className="skeleton-cell" /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
```

```css
/* Shimmer keyframes — Source: https://frontend-hero.com/how-to-create-skeleton-loader */
@keyframes shimmer {
  0%   { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}

.skeleton-cell {
  display: block;
  height: 1em;
  border-radius: 4px;
  background: linear-gradient(90deg, #e0e0e0 25%, #f0f0f0 50%, #e0e0e0 75%);
  background-size: 200% 100%;
  animation: shimmer 1.5s infinite;
}

/* Accessibility: respect reduced motion preference */
@media (prefers-reduced-motion: reduce) {
  .skeleton-cell {
    animation: none;
    background: #e0e0e0;
  }
}
```

### Pattern 5: App.tsx Composition

**What:** `App.tsx` owns the selected date state and delegates to the hook and components. It is the single source of truth for date; no prop drilling beyond one level.

**Example:**
```typescript
// src/App.tsx
import { useState } from 'react';
import { getTodayLocal } from './utils/dateUtils';
import { useWeatherData } from './hooks/useWeatherData';
import { DatePicker } from './components/DatePicker';
import { WeatherTable } from './components/WeatherTable';
import { SkeletonTable } from './components/SkeletonTable';

function App() {
  const [selectedDate, setSelectedDate] = useState<string>(getTodayLocal());
  const state = useWeatherData(selectedDate);

  return (
    <div className="app">
      <h1>Weather Timehop</h1>
      <DatePicker value={selectedDate} onChange={setSelectedDate} />

      {state.status === 'loading' && <SkeletonTable />}

      {state.status === 'success' && (
        <WeatherTable dataset={state.dataset} />
      )}

      {state.status === 'error' && (
        <div className="error-state" role="alert">
          <p>{state.error.message}</p>
          <button onClick={() => setSelectedDate(selectedDate)}>Try again</button>
        </div>
      )}
    </div>
  );
}

export default App;
```

**Note on "Try again" button:** `setSelectedDate(selectedDate)` with the same value will NOT re-trigger `useEffect` (React bails out on same-reference state). The retry needs to force a re-fetch. See Open Questions #1 for the solution.

### Anti-Patterns to Avoid

- **Multiple boolean flags for async state:** `isLoading`, `isError`, `hasData` as separate booleans create impossible state combinations. Use the discriminated union pattern above.
- **Calling `new Date().toISOString().slice(0, 10)` for today's date:** Returns UTC date, wrong after 7pm EST. Use `getTodayLocal()` from `dateUtils.ts` everywhere.
- **Keeping stale data visible on date change:** Per locked decision, clear to skeleton immediately when date changes. The `isCancelled` + immediate `setState({ status: 'loading' })` pattern handles this.
- **Making `useEffect` callback async directly:** `async` effects return Promises, which React does not use. Always define an inner async function and call it immediately.
- **Splitting today's row into a separate component from the table:** Breaks table semantic structure; `<table>` > `<tbody>` > `<tr>` must be uninterrupted.
- **Using `<div>` layout instead of `<table>` for the comparison rows:** This is tabular data with fixed columns — `<table>` is semantically correct and gets column alignment for free.

---

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Calendar / date picker UI | Custom calendar component | Native `<input type="date">` | User decided. Native browser UI is fully accessible, locale-aware, and zero bundle cost. |
| Shimmer animation library | npm package | CSS keyframes (10 lines) | No library needed. `@keyframes shimmer` + `background: linear-gradient(...)` is the entire implementation. |
| Data fetching library | SWR, React Query, TanStack Query | useWeatherData custom hook | App fetches from a single data source (getWeatherData), not a REST API. A full fetching library adds complexity with no benefit here. |
| Timezone date formatting | moment.js, date-fns | getTodayLocal() already in dateUtils.ts | Already built in Phase 1. |

**Key insight:** This phase is intentionally a thin UI layer over Phase 1's data foundation. The temptation to reach for fetching libraries (SWR, React Query) is real but wrong — `getWeatherData()` is already a sophisticated orchestrator with caching, retry, and error handling built in. Wrapping it in another caching/fetching abstraction would fight Phase 1's architecture, not complement it.

---

## Common Pitfalls

### Pitfall 1: Stale Closure in useEffect After Date Change
**What goes wrong:** User changes date from Jan 1 to Jan 2 rapidly. The slow Jan 1 fetch resolves after Jan 2 fetch starts and overwrites Jan 2's `success` state with Jan 1 data.
**Why it happens:** The `.then()` callback captures state-setting functions via closure; it has no knowledge of whether a newer fetch has superseded it.
**How to avoid:** The `isCancelled` flag pattern in `useWeatherData`. The cleanup function sets `isCancelled = true` before the next effect fires, preventing stale `.then()` callbacks from calling `setState`.
**Warning signs:** Data displayed doesn't match the date shown in the picker after rapid date changes.

### Pitfall 2: React StrictMode Double-Fire Breaking Loading State
**What goes wrong:** In development, `useEffect` runs twice. First fire sets `loading`, first cleanup sets `isCancelled = true`, second fire sets `loading` again. If the cleanup runs before the first fetch resolves, the first `.then()` is silently ignored. This is correct behavior — but if not using `isCancelled`, the first result can overwrite the second fetch's state.
**Why it happens:** React 19 StrictMode deliberately double-fires effects in development to expose cleanup bugs. This only happens in development.
**How to avoid:** `isCancelled` flag approach handles this correctly. Never use `useEffect` for data fetching without a cleanup flag or AbortController.
**Warning signs:** Loading indicator flickers on initial render in development only.

### Pitfall 3: "Try Again" Button That Doesn't Re-Fetch
**What goes wrong:** `onClick={() => setSelectedDate(selectedDate)}` does nothing — React bails out when state doesn't change. The user clicks "Try again" and nothing happens.
**Why it happens:** React's `useState` setter uses `Object.is` comparison; same value = no re-render = no effect re-fire.
**How to avoid:** Use a separate `retryCount` state in `useWeatherData` or pass it as a dependency. See Open Questions #1.
**Warning signs:** "Try again" button in error state has no visible effect.

### Pitfall 4: Wrong Date Default After 7pm EST
**What goes wrong:** `useState(new Date().toISOString().slice(0, 10))` returns tomorrow's UTC date after 7pm EST. The date picker and data both show the wrong date on initial load.
**Why it happens:** `toISOString()` converts to UTC before slicing. Brooklyn is UTC-5 (EST) or UTC-4 (EDT).
**How to avoid:** Always use `getTodayLocal()` from `dateUtils.ts`. This was the reason DATA-04 was built in Phase 1.
**Warning signs:** Date picker shows wrong date after 7pm. Historical data is off by one day.

### Pitfall 5: TypeScript Errors from noUnusedLocals in tsconfig
**What goes wrong:** `tsc -b` fails because a function import is unused, or because a variable declared inside a component is never consumed.
**Why it happens:** `tsconfig.app.json` has `noUnusedLocals: true` and `noUnusedParameters: true` (strict). Phase 1 encountered this exact issue with re-exports.
**How to avoid:** Import exactly what is used. Use `_` prefix for intentionally unused parameters. The `src/validation/` directory is excluded from tsconfig — this pattern is already established for Node.js-only scripts.
**Warning signs:** `tsc -b` fails with "declared but its value is never read" errors.

### Pitfall 6: currentWeather null When Browsing Past Dates
**What goes wrong:** UI crashes or shows broken state when viewing a past date (e.g., Feb 25, 2020) because code assumes `dataset.currentWeather` is always non-null.
**Why it happens:** Phase 1's `getWeatherData()` intentionally returns `currentWeather: null` when the selected date's month-day does not match today's month-day. This is documented in `weatherData.ts`.
**How to avoid:** Always null-check `currentWeather` before rendering the today row. Show "N/A" or "Not today" for the today anchor row when viewing a past year.
**Warning signs:** Runtime error: `Cannot read properties of null (reading 'tempHighF')`.

---

## Code Examples

Verified patterns from the Phase 1 codebase and official research:

### Distinguishing WeatherDataset from WeatherError
```typescript
// Source: types/weather.ts (Phase 1)
// WeatherError has 'type' field; WeatherDataset has 'selectedDate' field
// Both are plain objects — use 'type' as the discriminant

function isWeatherError(result: WeatherDataset | WeatherError): result is WeatherError {
  return 'type' in result;
}
```

### Formatting Functions
```typescript
// Consistent with locked decisions:
// - Temperatures: whole numbers (already rounded by Phase 1 transform)
// - Precip: one decimal place
// - Zero precip: "0.0 in" (not dash)

function formatTemp(val: number | null): string {
  return val !== null ? `${val}\u00B0F` : '\u2014';
}

function formatPrecip(val: number | null): string {
  return val !== null ? `${val.toFixed(1)} in` : '\u2014';
}
```

### CSS for Today Row
```css
.today-row td {
  font-weight: bold;
  background-color: var(--today-accent, #e8f4fd); /* Claude's discretion: accent color */
}

.divider-row td {
  padding: 0;
  height: 2px;
  background-color: #d0d0d0;
}
```

### CSS Table Base (Dense, Scannable)
```css
.weather-table {
  width: 100%;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums; /* Aligns numbers in columns */
}

.weather-table th,
.weather-table td {
  padding: 6px 12px;
  text-align: right;
}

.weather-table th:first-child,
.weather-table td:first-child {
  text-align: left; /* Year column left-aligned */
}
```

---

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Multiple `isLoading` / `isError` booleans | Discriminated union state type | ~2022 (TypeScript maturity) | Eliminates impossible states; TypeScript exhaustiveness checks catch missing branches |
| `useEffect` with `fetch()` + AbortController | Same (still standard for custom data sources) | Stable | React `use()` hook exists but requires Suspense boundary wiring; not appropriate when data layer already handles errors |
| Library-based skeleton (react-loading-skeleton) | Pure CSS `@keyframes shimmer` | Ongoing (performance trend) | Zero bundle cost, full CSS control |
| Custom date picker components | Native `<input type="date">` | Progressive (browser support matured ~2020) | Modern browsers render native date pickers with full accessibility and locale support |

**Deprecated/outdated:**
- `componentDidMount` / class components: Not used in this project; hooks throughout.
- `moment.js` for date handling: Heavy, deprecated in favor of `Intl` API or `date-fns`. Phase 1 already uses `Intl.DateTimeFormat` directly.

---

## Open Questions

1. **How should "Try again" force a re-fetch?**
   - What we know: `setSelectedDate(selectedDate)` does nothing when value is unchanged. The error state needs a retry mechanism.
   - What's unclear: Best pattern — a `retryKey` counter in `App.tsx`, a `refetch()` function returned from the hook, or a `retryCount` dependency in the hook's `useEffect`.
   - Recommendation: Return a `refetch: () => void` function from `useWeatherData` that increments an internal counter state, causing the effect to re-fire. The hook dependency array becomes `[selectedDate, retryCount]`. This is clean and doesn't require changes to `App.tsx`'s date state.

2. **What to display in today's row when browsing a past date?**
   - What we know: `dataset.currentWeather` is null when `selectedDate`'s month-day != today's month-day (e.g., browsing Feb 25, 2020 on Feb 25, 2026 DOES return current weather; browsing Jan 1 on Feb 25 does NOT).
   - What's unclear: Whether to show the today row at all when `currentWeather` is null, or hide it entirely.
   - Recommendation: Hide the today row entirely when `currentWeather` is null (when browsing a date other than today's calendar date). The today row only makes sense as a comparison anchor when it has data.

3. **App title wording?**
   - What we know: User said "Weather Timehop" or similar — left to Claude's discretion.
   - Recommendation: Use "Weather Timehop" — it is the project name, descriptive, and distinct.

---

## Sources

### Primary (HIGH confidence)
- Phase 1 codebase (`src/types/weather.ts`, `src/data/weatherData.ts`, `src/utils/dateUtils.ts`) — complete data layer API surface, confirmed working
- `package.json` — exact installed versions of React 19.2.0, TypeScript 5.9.3, Vite 7.3.1
- `.planning/phases/02-core-display/02-CONTEXT.md` — locked user decisions

### Secondary (MEDIUM confidence)
- [Steve Kinney: Loading States and Error Handling (React + TypeScript)](https://stevekinney.com/courses/react-typescript/loading-states-error-handling) — discriminated union pattern verified with TypeScript docs
- [frontend-hero.com: CSS Skeleton Loaders](https://frontend-hero.com/how-to-create-skeleton-loader) — shimmer CSS verified against MDN `@keyframes` and `background-position` specs
- [devtrium.com: Async functions in useEffect](https://devtrium.com/posts/async-functions-useeffect) — async-in-useEffect pattern verified against React official docs
- [DEV Community: React 19 Strict Mode and useEffect cleanup](https://dev.to/pockit_tools/why-is-useeffect-running-twice-the-complete-guide-to-react-19-strict-mode-and-effect-cleanup-1n60) — StrictMode double-fire behavior confirmed against React official docs
- [codegenes.net: Setting date input default to today](https://www.codegenes.net/blog/how-to-set-input-type-date-s-default-value-to-today/) — YYYY-MM-DD format requirement confirmed against MDN HTML spec

### Tertiary (LOW confidence)
- None — all critical claims have secondary or primary verification.

---

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — exact versions from package.json; no new packages needed
- Architecture: HIGH — discriminated union pattern is well-established TypeScript idiom; Phase 1 data layer API is confirmed
- Pitfalls: HIGH — most pitfalls derived from Phase 1 codebase decisions (getTodayLocal, null currentWeather, noUnusedLocals) which are documented facts; async/StrictMode pitfalls verified with multiple sources

**Research date:** 2026-02-25
**Valid until:** 2026-03-25 (stable stack — React 19, TypeScript, plain CSS patterns are not fast-moving)
