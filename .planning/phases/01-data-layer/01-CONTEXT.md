# Phase 1: Data Layer - Context

**Gathered:** 2026-02-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Fetch, cache, and correctly timezone-handle 15 years of historical weather data from Open-Meteo, plus current-day weather from a separate API. No UI in this phase — data layer only. All downstream display, charts, and verdict phases depend on this being correct.

</domain>

<decisions>
## Implementation Decisions

### History range
- Fetch exactly 15 years back from the selected date
- Missing years (gaps in Open-Meteo records) should still appear as rows — marked as "no data" rather than silently skipped
- Current year is always included and anchored at the top of the dataset, even when browsing past dates
- Today's actual weather comes from a separate current-weather API (not Open-Meteo's historical endpoint, which can lag by several days) — research should identify the best free current-weather API

### Caching behavior
- Historical data for past years is cached permanently in localStorage — it's immutable, never refetch
- Today's current weather data is cached for 1 hour
- A small "refresh data" button should be exposed (wired up in the UI phase, but the cache-clearing mechanism is built here)
- On API failure with stale cache available: show error, NOT stale cached data — the user prefers knowing something is wrong

### Error handling
- API completely down: friendly error message with a "Try again" retry button
- One silent auto-retry on any failed API call before surfacing the error to the user
- Partial success (some years return data, others don't): show what we have, mark failed years as "no data"
- If the current-weather API fails but historical data loads fine: display the historical list with a "Today's data unavailable" indicator at the top position
- If historical API fails but current weather loads: show error (historical data is the core value)

### Units and formatting
- Temperature: Fahrenheit only (°F), no Celsius toggle
- Precipitation: inches, no millimeter option
- Temperature precision: whole numbers only (42°F, not 42.3°F)
- Zero precipitation: show explicit "0"" rather than a dash — confirms no rain vs missing data

### Claude's Discretion
- Exact localStorage key structure and serialization format
- Whether to use a single bulk Open-Meteo request (wide date range) vs individual year requests
- TypeScript type definitions for API response shapes
- Which current-weather API to use (research should evaluate options — Open-Meteo forecast endpoint, WeatherAPI, etc.)

</decisions>

<specifics>
## Specific Ideas

- The data layer should be built and validated before any UI work begins — this is the foundation everything depends on
- Timezone must be set to America/New_York from day one to prevent the UTC date bug (wrong date shown after 7pm EST)
- February 29 must be handled explicitly: when user selects Feb 29, only show leap years in the dataset — don't crash or silently roll to March 1
- The "refresh data" cache-clear function should be implementable from the UI layer later without touching data layer internals

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 01-data-layer*
*Context gathered: 2026-02-25*
