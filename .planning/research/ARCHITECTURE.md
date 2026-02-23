# Architecture Research

**Domain:** Historical weather comparison single-page web app
**Researched:** 2026-02-23
**Confidence:** MEDIUM — Patterns derived from documented React SPA best practices and weather API docs; no identical public reference app found.

## Standard Architecture

### System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                       Browser (SPA)                          │
├─────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐   │
│  │ DatePicker   │  │ Summary      │  │ ComparisonChart  │   │
│  │ Component    │  │ Strip        │  │ Component        │   │
│  └──────┬───────┘  └──────┬───────┘  └────────┬─────────┘   │
│         │                 │                   │              │
│  ┌──────┴─────────────────┴───────────────────┴──────────┐   │
│  │               App State (React Context / useState)     │   │
│  │   selectedDate | weatherData | loadingState | error   │   │
│  └──────────────────────────┬─────────────────────────────┘   │
│                             │                                 │
│  ┌──────────────────────────▼─────────────────────────────┐   │
│  │              Data Layer (Custom Hooks)                  │   │
│  │   useWeatherData  |  useHistoricalComparison           │   │
│  └──────────────────────────┬─────────────────────────────┘   │
│                             │                                 │
│  ┌──────────────────────────▼─────────────────────────────┐   │
│  │              API Service Module                         │   │
│  │   weatherApi.ts  — thin fetch wrapper + param builder  │   │
│  └──────────────────────────┬─────────────────────────────┘   │
│                             │                                 │
│  ┌──────────────────────────▼─────────────────────────────┐   │
│  │              Cache Layer (localStorage)                 │   │
│  │   key: "date+location" → cached JSON + timestamp      │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                             │
                             ▼
              ┌──────────────────────────┐
              │  Open-Meteo Historical   │
              │  Weather API             │
              │  /v1/archive endpoint    │
              └──────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|-----------|----------------|------------------------|
| `App` | Root state owner, orchestrates layout | React function component with useState/useContext |
| `DatePicker` | Let user select a date; defaults to today | HTML `<input type="date">` or lightweight library |
| `SummaryStrip` | Quick-glance row: today vs each past year | Horizontal scroll of `YearCard` sub-components |
| `YearCard` | Single year's data block (temp high/low, precip) | Small card component, no internal state |
| `ComparisonChart` | Visual bar/line chart of temps across years | Recharts `BarChart` or `ComposedChart` |
| `StatDetail` | Secondary stats panel (wind, humidity, conditions) | Collapsible section below chart |
| `LoadingState` | Skeleton or spinner while data fetches | CSS animation, shown via loading flag |
| `ErrorBoundary` | Catch API failures gracefully | React error boundary or conditional render |

## Recommended Project Structure

```
src/
├── components/          # UI components — pure presentational where possible
│   ├── DatePicker.tsx   # Date input, emits selected date up to App
│   ├── SummaryStrip.tsx # Row of YearCard components
│   ├── YearCard.tsx     # Single year comparison block
│   ├── ComparisonChart.tsx  # Recharts chart wrapper
│   ├── StatDetail.tsx   # Secondary stats (wind, humidity)
│   └── LoadingState.tsx # Skeleton/spinner
├── hooks/               # Custom hooks — own all async logic
│   ├── useWeatherData.ts       # Fetches current + historical, manages state
│   └── useLocalStorageCache.ts # Read/write cache with TTL
├── services/            # External API boundary
│   └── weatherApi.ts    # Builds URLs, calls fetch, returns typed responses
├── utils/               # Pure functions
│   ├── dateHelpers.ts   # Date math (today − N years, ISO formatting)
│   └── weatherTransform.ts  # Normalize API response to app data shape
├── types/               # TypeScript type definitions
│   └── weather.ts       # WeatherDay, ComparisonData, ApiResponse
├── constants/           # Config values
│   └── config.ts        # DEFAULT_LOCATION, YEARS_BACK, CACHE_TTL_MS
├── App.tsx              # Root component, state owner
└── main.tsx             # Vite entry point
```

### Structure Rationale

- **components/:** Presentational only. Components receive data as props and emit events up. No fetch calls inside components — this prevents untestable, tangled logic.
- **hooks/:** All async logic lives here. `useWeatherData` is the single entry point for the rest of the app — components don't know where data comes from.
- **services/:** Isolates the API at a boundary. If the API changes (e.g., switching from Open-Meteo to Visual Crossing), only `weatherApi.ts` changes.
- **utils/:** Pure functions keep date manipulation and data shaping testable without mocking.
- **constants/:** One place to change the default zip code, years depth, or cache expiry.

## Architectural Patterns

### Pattern 1: Fetch-Then-Render with Parallel Requests

**What:** Issue all N annual API requests simultaneously using `Promise.all`, not sequentially. Data for all past years arrives together before render.
**When to use:** Always for this app — fetching 10-20 years sequentially would take 10-20x longer with no benefit.
**Trade-offs:** Slightly more complex error handling (one of N requests could fail); all-or-nothing UX unless you handle partial results.

**Example:**
```typescript
// hooks/useWeatherData.ts
async function fetchAllYears(date: Date, lat: number, lon: number) {
  const yearsBack = 15; // configurable
  const requests = Array.from({ length: yearsBack }, (_, i) => {
    const year = date.getFullYear() - i - 1;
    const targetDate = `${year}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    return weatherApi.fetchDay(lat, lon, targetDate);
  });
  return Promise.all(requests); // fires all in parallel
}
```

### Pattern 2: Custom Hook as Data Gateway

**What:** One hook (`useWeatherData`) owns fetching, caching, loading state, and error state. Components call the hook and receive structured data — they never touch `fetch` directly.
**When to use:** Whenever a component needs external data. This keeps components dumb and testable.
**Trade-offs:** Hook becomes the biggest piece of logic in the app; keep it focused on one concern (weather data).

**Example:**
```typescript
// components/App.tsx
function App() {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const { data, loading, error } = useWeatherData(selectedDate);

  if (loading) return <LoadingState />;
  if (error) return <ErrorMessage error={error} />;
  return <Dashboard data={data} onDateChange={setSelectedDate} />;
}
```

### Pattern 3: Cache Historical Data Aggressively, Current Data Lightly

**What:** Historical weather (any date in past years) never changes — cache forever (or very long TTL, e.g. 30 days). Today's weather could update — cache for a shorter window (e.g. 1 hour).
**When to use:** Always for this domain. Historical API calls are expensive (each is a round trip); caching eliminates repeat fetches for the same date.
**Trade-offs:** localStorage has ~5MB limit; with 15 years × ~1KB per cached day = ~15KB per date explored. No practical limit concern for personal use.

**Example:**
```typescript
// hooks/useLocalStorageCache.ts
const HISTORICAL_TTL = 30 * 24 * 60 * 60 * 1000; // 30 days
const CURRENT_TTL    = 60 * 60 * 1000;             // 1 hour

function getCached(key: string, ttl: number): CachedData | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  const { data, timestamp } = JSON.parse(raw);
  if (Date.now() - timestamp > ttl) return null;
  return data;
}
```

## Data Flow

### Request Flow

```
User opens app (or picks a date)
    ↓
App.tsx — setSelectedDate(today)
    ↓
useWeatherData(selectedDate) fires
    ↓
Check localStorage cache for each year
    ↓ (cache miss)
weatherApi.fetchDay() × N years — parallel via Promise.all
    ↓
Open-Meteo /v1/archive returns JSON arrays
    ↓
weatherTransform.normalize() — reshape to app's WeatherDay type
    ↓
Store in localStorage cache with timestamp
    ↓
Return { data, loading: false, error: null } to App
    ↓
App passes data down to SummaryStrip + ComparisonChart + StatDetail
    ↓
Components render
```

### State Management

```
App.tsx owns:
  selectedDate (Date)          ← DatePicker emits up
  weatherData (ComparisonData) ← useWeatherData returns
  loading (boolean)            ← useWeatherData returns
  error (Error | null)         ← useWeatherData returns

No global state library needed.
React's built-in useState + prop drilling is sufficient.
Context only if prop drilling exceeds 3 levels deep.
```

### Key Data Flows

1. **Date change flow:** DatePicker emits new date → App updates selectedDate → useWeatherData re-runs with new date → cache checked first → API called for misses → data propagates down to all display components.
2. **Cache hit flow:** User re-opens app on same date → useWeatherData checks localStorage → all 15 years found in cache → no API calls → instant render.
3. **Partial data flow:** Some years succeed, one year fails → show available years, mark failed year as "data unavailable" — don't block the whole UI.

## Scaling Considerations

This is a personal app with one user. Scaling is not a concern. The relevant scaling axis is **data volume per session**, not user count.

| Scale | Architecture Adjustments |
|-------|--------------------------|
| 15 years, 1 location (v1) | Client-only SPA with localStorage cache. No backend needed. |
| 15 years, multiple locations | Add location to cache key. Still no backend needed. |
| 50 years, 1 location | localStorage still fine (~50KB). Open-Meteo handles large date ranges in a single request. |
| Shared with others | Add a lightweight proxy/serverless function to protect API key and add server-side cache. Not needed for personal use. |

### Scaling Priorities

1. **First bottleneck:** Parallel API calls on initial load (15 requests × ~200ms each = ~200ms total if truly parallel, but rate limits or browser connection limits may serialize some). Mitigation: cache aggressively, batch requests where the API supports date ranges.
2. **Second bottleneck:** localStorage eviction on low storage devices. Mitigation: implement LRU eviction for cached dates beyond the most recent N explored.

## Anti-Patterns

### Anti-Pattern 1: Fetching Inside Leaf Components

**What people do:** Put `fetch()` calls directly inside `<YearCard>` or `<ComparisonChart>` components.
**Why it's wrong:** N components each fire their own request on render, waterfall if unmounted/remounted, and resist testing. Data fetching becomes invisible and scattered.
**Do this instead:** Fetch all data in `useWeatherData` hook at the top level. Pass resolved data down as props. Leaf components receive data, never fetch it.

### Anti-Pattern 2: Sequential Year Fetching

**What people do:** `for (year of years) { await fetchYear(year); }` — one at a time.
**Why it's wrong:** 15 sequential 200ms API calls = 3 seconds minimum load time. Every date change feels sluggish.
**Do this instead:** `Promise.all(years.map(year => fetchYear(year)))` — all requests fire simultaneously.

### Anti-Pattern 3: No Cache for Historical Data

**What people do:** Fetch all 15 years fresh on every page load or date change, even if the same date was just viewed.
**Why it's wrong:** Historical weather never changes. Re-fetching wastes API quota and adds latency on every interaction.
**Do this instead:** Cache each year-date combination in localStorage with a long TTL (days to weeks). Historical data is immutable — treat it that way.

### Anti-Pattern 4: Monolithic God Component

**What people do:** Build one large `<WeatherApp>` component with all the state, all the fetch logic, all the chart config, and all the display markup.
**Why it's wrong:** Hard to iterate on individual sections (e.g., changing the chart library) without touching unrelated code.
**Do this instead:** Separate concerns by the component boundary table above. Even for a personal app, keeping `DatePicker`, `SummaryStrip`, and `ComparisonChart` as distinct components makes iteration much faster.

## Integration Points

### External Services

| Service | Integration Pattern | Notes |
|---------|---------------------|-------|
| Open-Meteo Historical API | Direct `fetch()` from browser, no auth required | `/v1/archive` endpoint; no API key needed for non-commercial use; supports date ranges and multiple variables in one call |
| Open-Meteo Current API | Same pattern | Use `/v1/forecast` with `past_days=0` for today's data |

### Internal Boundaries

| Boundary | Communication | Notes |
|----------|---------------|-------|
| App ↔ DatePicker | Props + callback | DatePicker receives `value`, emits `onChange(date)` |
| App ↔ useWeatherData | Hook return value | Hook owns all async state; App consumes `{ data, loading, error }` |
| useWeatherData ↔ weatherApi | Direct function call | Hook calls service functions; service has no knowledge of React |
| weatherApi ↔ Open-Meteo | HTTP fetch | Single responsibility: build URL, call API, return typed JSON |
| useWeatherData ↔ localStorage | useLocalStorageCache hook | Cache abstracted behind hook interface; TTL logic encapsulated |
| App ↔ display components | Props | All display components (SummaryStrip, ComparisonChart, StatDetail) receive data as props |

## Build Order Implications

Components have hard dependencies — build in this order:

1. **Types + constants** (`types/weather.ts`, `constants/config.ts`) — everything else depends on these shapes.
2. **API service** (`services/weatherApi.ts`) — define the data contract before building the hook.
3. **Utils** (`utils/dateHelpers.ts`, `utils/weatherTransform.ts`) — pure functions, testable in isolation.
4. **Cache hook** (`hooks/useLocalStorageCache.ts`) — needed by the data hook.
5. **Data hook** (`hooks/useWeatherData.ts`) — the core of the app. Build and test before wiring to UI.
6. **Leaf components** (`YearCard`, `LoadingState`, `ErrorMessage`) — no dependencies on other components.
7. **Composite components** (`SummaryStrip`, `ComparisonChart`, `StatDetail`) — depend on leaf components and data types.
8. **App.tsx** — wires all components together. Build last.

## Sources

- Open-Meteo Historical Weather API documentation: https://open-meteo.com/en/docs/historical-weather-api
- Martin Fowler — Data Fetching Patterns in SPAs: https://martinfowler.com/articles/data-fetch-spa.html
- Tomorrow.io — Integrating Weather Data with React: https://www.tomorrow.io/blog/integrating-weather-data-analytics-into-a-web-application-using-react/
- React client-side caching with hooks (MEDIUM confidence): https://blog.poespas.me/posts/2025/02/12/react-hooks-client-side-caching/
- React SPA architecture 2025 (MEDIUM confidence): https://ramonprata.medium.com/how-to-structure-a-react-app-in-2025-spa-ssr-or-native-10d8de7a245a
- TanStack Query docs (reference for staleTime patterns, not used directly): https://tanstack.com/query/latest
- Open-Meteo TypeScript SDK: https://github.com/open-meteo/typescript

---
*Architecture research for: historical weather comparison single-page web app*
*Researched: 2026-02-23*
