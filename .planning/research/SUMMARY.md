# Project Research Summary

**Project:** Weather Timehop
**Domain:** Historical weather comparison single-page web app ("on this day in weather")
**Researched:** 2026-02-23
**Confidence:** MEDIUM-HIGH (stack HIGH, features MEDIUM, architecture MEDIUM, pitfalls MEDIUM)

## Executive Summary

Weather Timehop is a personal, single-user SPA that answers one question: "Is today's weather unusual compared to the same date in past years?" The expert approach for this type of tool is a pure client-side React SPA with no backend — Open-Meteo's Historical Weather API provides 80+ years of free data with no API key, eliminating the most common failure mode (hitting a paywall). The recommended stack is React 19 + Vite 7 + Tailwind v4 + Recharts v3, all current stable releases with verified compatibility. Data is fetched in parallel for all historical years, normalized client-side, and aggressively cached in localStorage so repeat visits and date changes feel instant.

The core feature set is tight: a date picker defaulting to today, a year-by-year list (high/low/precip per year), a temperature bar chart, a "today" row with live conditions, and a one-line "is today unusual?" verdict at the top. Competitors (NOAA, Weather Underground, WeatherSpark) surface the raw data but none of them answer the core question directly — that verdict line is the differentiating feature and should be built into the MVP. Visual design quality is also a meaningful differentiator since every existing tool is functional but cluttered.

The most important risk is misusing the Open-Meteo API: fetching data year-by-year in a loop instead of a single date-range request, not caching results, and not setting the timezone parameter. These three mistakes together can exhaust the daily rate limit within a single development session and cause a silent "wrong date" bug every evening. The architecture addresses all of these through a centralized data hook, a localStorage cache layer, and explicit `America/New_York` timezone handling from the first API call.

## Key Findings

### Recommended Stack

The stack is a well-matched set of current tools with verified compatibility. Vite 7 scaffolds the project with React 19 and TypeScript in one command. Tailwind v4 uses a first-party Vite plugin that eliminates PostCSS configuration entirely. Recharts v3.7 resolved its React 19 compatibility issues and its `ComposedChart` is a natural fit for overlaying temperature lines and precipitation bars on the same axis. Open-Meteo is the only realistic free option — OpenWeatherMap requires a paid Professional subscription for any historical data, and Visual Crossing's free tier caps at 1,000 records/day with no SLA.

**Core technologies:**
- React 19.2.4: UI framework — current stable, component model fits weather dashboard well
- Vite 7.3.1: Build tool — standard scaffolding, instant HMR, first-party Tailwind v4 plugin
- TypeScript 5.x: Type safety — catches API response shape errors; weather responses have complex nested structures
- Tailwind CSS 4.2.0: Styling — v4 Vite plugin eliminates PostCSS config; zero-config content detection
- Recharts 3.7.0: Data visualization — React-native SVG charts; v3 resolves React 19 compatibility
- Open-Meteo Historical API: Weather data — free, no API key, 1940-present, 10,000 calls/day

**Supporting libraries:**
- shadcn/ui: Accessible UI components (date picker, cards) with Tailwind v4 + React 19 support
- date-fns v4: Date manipulation for "same date, N years ago" arithmetic
- @tanstack/react-query v5: API caching and loading/error state management

### Expected Features

The MVP is compact. The dependency chain is clear: date picker enables data fetch, data fetch enables year list, year list enables chart and derived insights. Building the list before the chart is correct — the list is independently valuable and the chart shares the same data.

**Must have (table stakes):**
- Date picker defaulting to today — entry point for everything; no app without it
- Year-by-year list (high/low/precip per year, ~15 years) — the core value proposition
- Temperature bar chart across years — pattern recognition that numbers alone can't provide
- "Today" row with current conditions — anchors the historical comparison without it the list has no present-day context
- "Is today unusual?" one-line verdict at top — the question the app exists to answer; no competitor does this
- Loading states during fetch — 1-3 second API calls require skeleton screens; blank = broken
- Responsive layout — mobile is a first-class access pattern

**Should have (competitive differentiators):**
- Deviation-from-average color highlighting — turns list rows into insights; client-side math only, no extra API calls
- Record callout badges (hottest/coldest/wettest year) — low effort, high delight
- Secondary stats (wind, humidity) — power user value; expandable/collapsed by default
- Precipitation chart alongside temperature chart — natural extension once charting is proven

**Defer (v2+):**
- 30-year climate normal reference line — requires NOAA normals as a second data source; independent complexity spike
- Location picker — doubles scope (geocoding, autocomplete, preference storage); hard-code Brooklyn for v1
- PWA / "Add to Home Screen" manifest — polish only; not blocking
- Unit toggle (°C/°F) — irrelevant for a single-user personal tool

### Architecture Approach

The architecture is a layered SPA with strict separation: presentational components receive data as props, all async logic lives in a single `useWeatherData` custom hook, and the API is isolated in a `weatherApi.ts` service module. This keeps components testable and the API swappable. State management is React's built-in `useState` with prop drilling — no global state library needed for this scope. The build order matters: types and constants first, then API service, then utilities, then hooks, then leaf components, then composite components, then App.tsx last.

**Major components:**
1. `App.tsx` — root state owner; owns `selectedDate`, `weatherData`, `loading`, `error`
2. `useWeatherData` hook — single data gateway; fetches all years in parallel via `Promise.all`, manages cache
3. `weatherApi.ts` — API boundary; builds Open-Meteo URLs, calls `fetch`, returns typed JSON
4. `useLocalStorageCache` hook — cache abstraction; 30-day TTL for historical data, 1-hour TTL for current conditions
5. `DatePicker` component — emits selected date up to App; initializes to today in `America/New_York`
6. `SummaryStrip` — horizontal row of `YearCard` sub-components
7. `ComparisonChart` — Recharts `ComposedChart` wrapping temperature bars and precipitation overlay
8. `StatDetail` — collapsible secondary stats panel

### Critical Pitfalls

1. **OpenWeatherMap historical data requires paid subscription** — use Open-Meteo from the start; verify free historical access (date 5+ years ago returns data) before writing any UI code
2. **Open-Meteo rate limits are weighted by date range and variable count** — fetch the full historical range in one request with `start_date`/`end_date`, not one request per year; cache aggressively in localStorage
3. **Timezone confusion causes "wrong date" after 7pm local time** — never use `new Date().toISOString()` to derive "today"; always use `Intl.DateTimeFormat` or `date-fns-tz` with `America/New_York`; always pass `timezone=America/New_York` to Open-Meteo
4. **February 29 breaks year-offset arithmetic** — implement an explicit leap year handler in `dateHelpers.ts` before the date picker is considered done; test by navigating to 2024-02-29
5. **Rendering all daily data points directly to chart** — aggregate to yearly min/max/avg before passing to Recharts; chart should receive 10-20 data points, not 7,300

## Implications for Roadmap

Based on combined research, a 4-phase structure emerges. The architecture document's explicit build order maps cleanly to features, and the pitfall-to-phase mapping from PITFALLS.md directly informs what must be done first.

### Phase 1: Foundation and Data Layer

**Rationale:** The pitfall research is unambiguous — API selection and caching architecture are go/no-go decisions that block all feature work. Building these first prevents the rate-limit and wrong-API problems. The architecture research shows types/constants/service/hooks must precede components.

**Delivers:** Working data pipeline from Open-Meteo to the browser, with caching and timezone correctness verified before any UI is built

**Addresses:** Date picker (wiring), historical data fetch, localStorage cache, timezone handling, API selection

**Avoids:** OpenWeatherMap paywall trap (Pitfall 1), weighted rate limit exhaustion (Pitfall 2), UTC timezone bug (Pitfall 3)

**Build in this order:** `types/weather.ts` → `constants/config.ts` → `services/weatherApi.ts` → `utils/dateHelpers.ts` + `utils/weatherTransform.ts` → `hooks/useLocalStorageCache.ts` → `hooks/useWeatherData.ts`

**Verification gate:** A single API call returning 15 years of correct daily data, cached on repeat load, with the correct local date after 7pm

### Phase 2: Core Display (List + Today Row)

**Rationale:** FEATURES.md establishes the year-by-year list as the primary display surface and makes it a prerequisite for the chart. Building the list before the chart lets the core value proposition be validated independently. The "today" row requires a separate current-conditions fetch and is the most complex single feature in the MVP.

**Delivers:** Fully functional year-by-year comparison list with today's row anchored at top, loading states, and error handling

**Addresses:** Year-by-year list (high/low/precip), today's current conditions row, loading skeleton, error display

**Avoids:** Loading state absence trap, "no data" vs "zero data" display confusion

**Build in this order:** `LoadingState` → `YearCard` → `SummaryStrip` → today's current-conditions fetch integration → `App.tsx` wiring

### Phase 3: Chart and Verdict

**Rationale:** Chart shares the same data already fetched in Phase 1 — no new API work. The "is today unusual?" verdict is a pure client-side computation on the Phase 2 dataset. Both are high P1 priority per FEATURES.md and can be built together since they're independent components drawing from the same data.

**Delivers:** Temperature bar chart across years and the one-line verdict that makes the app genuinely useful rather than just informational

**Addresses:** Temperature chart (Recharts ComposedChart), "is today unusual?" summary, chart data aggregation (yearly min/max, not 7,300 points)

**Avoids:** Rendering all daily data points to chart (Performance Pitfall 3)

**Build in this order:** `utils/weatherTransform.ts` aggregation functions → `ComparisonChart` → verdict logic in `SummaryStrip` or `App.tsx`

### Phase 4: Polish and Differentiators

**Rationale:** Once the core loop (pick date → see list → see chart → get verdict) works end-to-end, visual polish and the v1.x differentiators can be layered in without risk. FEATURES.md is clear these are P2 features, not blockers.

**Delivers:** Deviation highlighting, record badges, visual design polish, and optionally secondary stats — transforms a functional tool into a delightful one

**Addresses:** Deviation-from-average color highlighting, record callout badges (hottest/coldest/wettest), clean intentional visual design, secondary stats (collapsed/expandable)

**Avoids:** Over-engineering before core is validated; scope creep into location picker or social features

### Phase Ordering Rationale

- **Data layer must precede UI:** The architecture research's explicit build order (types → service → hooks → components) is non-negotiable; building components before the hook means retrofitting async logic
- **List before chart:** Both share the same data, but the list is independently valuable and validates the data shape; chart is a visualization of data already proven correct
- **Verdict and chart together:** Both require the same aggregated dataset; building them in the same phase avoids duplicate aggregation work
- **Polish last:** The pitfall research shows several "looks done but isn't" traps (timezone, leap year, loading states) — all of these should be caught during core build, not deferred to a "polish phase" where they'll be treated as cosmetic

### Research Flags

Phases likely needing deeper research during planning:
- **Phase 1:** Open-Meteo API response shape needs to be verified with a real test call before typing `ApiResponse` — the TypeScript SDK on GitHub may have current types worth importing directly
- **Phase 2:** Current-conditions fetch from Open-Meteo uses `/v1/forecast` with `past_days=0` — this interaction between the historical and forecast endpoints needs a working test before Phase 2 design is finalized

Phases with standard patterns (skip research-phase):
- **Phase 3:** Recharts ComposedChart patterns are thoroughly documented; the STACK.md already provides the specific chart type recommendation
- **Phase 4:** Tailwind utility classes for highlighting and badge patterns are standard; no research needed

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | All versions verified via official release pages and changelists; compatibility matrix explicitly checked (Recharts v3 + React 19, shadcn/ui + Tailwind v4) |
| Features | MEDIUM | Core feature set confirmed across 6+ real competitor tools; MVP prioritization is reasoned from project context, not user research (single user = no user research available) |
| Architecture | MEDIUM | Patterns derived from documented React SPA best practices; no identical public reference implementation found; build order is well-reasoned but not battle-tested |
| Pitfalls | MEDIUM | Critical pitfalls (OpenWeatherMap paywall, Open-Meteo rate limit weighting) verified via official docs and GitHub issues; UX/performance patterns from community sources |

**Overall confidence:** MEDIUM-HIGH

### Gaps to Address

- **Open-Meteo rate limit formula:** The weighted call calculation (`days / 14 * variables / 10`) is documented in a GitHub issue, not official docs — validate with a test call that logs response headers before committing to the single-range-request architecture
- **Current conditions endpoint behavior:** The `/v1/forecast` endpoint for "today's" data is referenced in architecture research but not verified with a test call; confirm it returns today's data in the same shape as the historical endpoint before wiring the "today" row
- **Open-Meteo TypeScript SDK:** A first-party TypeScript SDK exists on GitHub — evaluate whether importing its types is cleaner than hand-writing `types/weather.ts` from scratch
- **February 29 JavaScript behavior:** Different JS environments handle `new Date('2023-02-29')` differently (silent roll to March 1 vs Invalid Date) — test the specific behavior in the target Vite/Node environment and write the leap year handler accordingly

## Sources

### Primary (HIGH confidence)
- Open-Meteo Historical Weather API docs — https://open-meteo.com/en/docs/historical-weather-api (data from 1940, daily variables, timezone param)
- Open-Meteo pricing — https://open-meteo.com/en/pricing (10,000 calls/day free, non-commercial confirmed)
- React 19.2.4 on npm — https://react.dev/versions (current stable)
- Vite 7.3.1 release — https://vite.dev/releases (current stable)
- Tailwind CSS v4.2.0 — https://github.com/tailwindlabs/tailwindcss/releases (Vite plugin, v4 migration)
- Recharts v3.7.0 — https://github.com/recharts/recharts/releases (React 19 compatibility resolved)
- shadcn/ui Tailwind v4 changelog — https://ui.shadcn.com/docs/changelog/2025-02-tailwind-v4

### Secondary (MEDIUM confidence)
- OpenWeatherMap pricing — https://openweathermap.org/price (historical requires Professional tier)
- Visual Crossing pricing — https://www.visualcrossing.com/weather-data-editions/ (free tier comparison)
- Open-Meteo rate limit issue — https://github.com/open-meteo/open-meteo/issues/438 (weighted calculation)
- NOAA Past Weather Tool — https://www.ncei.noaa.gov/access/past-weather/ (competitor feature analysis)
- Weather Underground History — https://www.wunderground.com/history/ (competitor feature analysis)
- WeatherSpark History — https://weatherspark.com/history (competitor feature analysis)
- React SPA architecture 2025 — https://ramonprata.medium.com/how-to-structure-a-react-app-in-2025-spa-ssr-or-native-10d8de7a245a
- Martin Fowler — Data Fetching Patterns in SPAs — https://martinfowler.com/articles/data-fetch-spa.html

### Tertiary (LOW confidence)
- Open-Meteo rate limit discussion — https://github.com/open-meteo/open-meteo/discussions/853 (anecdotal throttling behavior)
- Weather API caching best practices — https://medium.com/@carolaguirre490/optimizing-weather-data-retrieval-tips-for-efficient-weather-api-usage-9a9afdc0e9e0

---
*Research completed: 2026-02-23*
*Ready for roadmap: yes*
