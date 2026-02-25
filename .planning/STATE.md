# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-23)

**Core value:** Open the app and immediately see whether today's weather is unusual — today's conditions contextualized against the same date in past years at a glance
**Current focus:** Phase 1 - Data Layer

## Current Position

Phase: 1 of 4 (Data Layer)
Plan: 2 of 3 in current phase
Status: In progress
Last activity: 2026-02-25 — Completed 01-02-PLAN.md (Open-Meteo API integration + data orchestrator)

Progress: [██░░░░░░░░] 20%

## Performance Metrics

**Velocity:**
- Total plans completed: 2
- Average duration: 3 min
- Total execution time: 6 min

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01-data-layer | 2/3 | 6 min | 3 min |

**Recent Trend:**
- Last 5 plans: 3 min, 3 min
- Trend: Stable

*Updated after each plan completion*

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Init]: Use Open-Meteo (not OpenWeatherMap) — OWM requires paid plan for historical data; Open-Meteo is free with 10,000 calls/day and no API key
- [Init]: Pure client-side SPA — no backend server needed for v1; localStorage cache handles repeat visits
- [Init]: Brooklyn-only for v1 — hardcoded to 40.6892, -73.9857; location picker deferred
- [01-01]: getTodayLocal() uses Intl.DateTimeFormat en-CA locale — toISOString() returns UTC and gives wrong date after 7pm EST
- [01-01]: isLeapYear() uses pure arithmetic — Date constructor silently rolls Feb 29 to March 1 in non-leap years
- [01-01]: Historical cache key uses MM-DD (not full date) — all 15 years stored under one permanent key per calendar date
- [01-01]: Current cache key uses full YYYY-MM-DD — auto-invalidates next day, 1-hour TTL as secondary guard
- [01-01]: Cache contract: getCached returns data or null; orchestrator must NOT fall back to stale data on API failure
- [01-02]: Re-export cache functions via direct re-export (not import+re-export) — tsc -b noUnusedLocals rejects the latter
- [01-02]: isSelectedDateToday compares month+day (not full date) — browsing Feb 25, 2020 still shows today's forecast when today is Feb 25
- [01-02]: Promise.allSettled via individual .then/.catch captures to avoid PromiseSettledResult unwrapping verbosity

### Pending Todos

None.

### Blockers/Concerns

- [Phase 1]: Verify Open-Meteo rate limit weighted calculation with a real test call before committing to single-range-request architecture
- [Phase 1]: Confirm `/v1/forecast` endpoint behavior for today's current conditions before wiring Phase 2 "today" row

## Session Continuity

Last session: 2026-02-25
Stopped at: Completed 01-02-PLAN.md — Phase 1 Plan 2 of 3 done
Resume file: None
