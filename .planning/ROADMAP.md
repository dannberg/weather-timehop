# Roadmap: Weather Timehop

## Overview

Build a pure client-side SPA that answers one question at a glance: "Is today's weather unusual for this date?" The project delivers in four phases — data layer first (no UI is built until the API and cache are proven correct), then the core comparison list, then the chart and verdict that make the data meaningful, then visual polish that turns a functional tool into a delightful one.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Data Layer** - Verified API pipeline with caching and timezone correctness
- [x] **Phase 2: Core Display** - Year-by-year comparison list with today's row anchored at top
- [ ] **Phase 3: Chart and Verdict** - Temperature/precipitation charts and "is today unusual?" summary
- [ ] **Phase 4: Polish** - Deviation color-coding, responsive layout, and clean visual design

## Phase Details

### Phase 1: Data Layer
**Goal**: Fetch, cache, and correctly timezone-handle 15 years of historical weather data from Open-Meteo before any UI is built
**Depends on**: Nothing (first phase)
**Requirements**: DATA-01, DATA-02, DATA-03, DATA-04, DATA-05
**Success Criteria** (what must be TRUE):
  1. A single Open-Meteo API call returns 15 years of daily high/low/precip for any selected date, with correct data for that calendar date in every year
  2. Reloading the page or changing the date a second time uses cached data — no redundant network requests visible in browser DevTools
  3. Navigating to February 29 shows data for leap years only — the app does not crash, throw, or silently roll to March 1
  4. Checking the data after 7pm local time returns the correct local date, not the UTC date from the previous calendar day
**Plans**: 3 plans

Plans:
- [x] 01-01-PLAN.md — Project scaffold, types, date utilities, and cache service
- [x] 01-02-PLAN.md — Open-Meteo API service, response transform, and data orchestrator
- [x] 01-03-PLAN.md — End-to-end validation with real API calls and human verification

### Phase 2: Core Display
**Goal**: Users can see today's weather anchored at the top of a year-by-year comparison list, with loading and error states handled
**Depends on**: Phase 1
**Requirements**: DISP-01, DISP-02, DISP-07, NAV-01, NAV-02
**Success Criteria** (what must be TRUE):
  1. Opening the app shows today's high, low, and precipitation at the top of the list as the comparison anchor, defaulting to Brooklyn, NY
  2. Each past year row shows that year's high temp, low temp, and precipitation for the selected date
  3. While data is loading, a loading state is visible — the page does not appear blank or broken
  4. The date picker defaults to today and changing it refreshes the list with the selected date's historical data
**Plans**: 2 plans

Plans:
- [x] 02-01-PLAN.md — Custom hook, UI components (DatePicker, WeatherTable, SkeletonTable), App.tsx wiring, and CSS
- [x] 02-02-PLAN.md — Human verification of complete Phase 2 UI in browser

### Phase 3: Chart and Verdict
**Goal**: Users can see a visual chart of temperature and precipitation across all years and a one-line verdict on whether today is unusual
**Depends on**: Phase 2
**Requirements**: DISP-03, DISP-05, DISP-06
**Success Criteria** (what must be TRUE):
  1. A bar chart shows daily high temperatures for each year on the selected date, with today's bar visually distinct
  2. A precipitation chart displays alongside the temperature chart
  3. A one-line "is today unusual?" verdict appears at the top, summarizing how today's temperature and precipitation compare to the historical average
**Plans**: TBD

### Phase 4: Polish
**Goal**: The app looks intentionally designed and communicates data patterns at a glance through color-coding and responsive layout
**Depends on**: Phase 3
**Requirements**: DISP-04, DESG-01, DESG-02
**Success Criteria** (what must be TRUE):
  1. Year rows are color-coded to immediately show which years were warmer, cooler, wetter, or drier than average — no mental math required
  2. The layout works on a mobile phone browser without horizontal scrolling or overlapping elements
  3. The visual design feels intentional — typography, spacing, and color palette are consistent and not default browser styles
**Plans**: TBD

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Data Layer | 3/3 | Complete    | 2026-02-25 |
| 2. Core Display | 2/2 | Complete    | 2026-02-26 |
| 3. Chart and Verdict | 0/TBD | Not started | - |
| 4. Polish | 0/TBD | Not started | - |
