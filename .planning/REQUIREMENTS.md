# Requirements: Weather Timehop

**Defined:** 2026-02-23
**Core Value:** When you open it, you immediately see today's weather contextualized against the same date in past years — answering "is this normal?" at a glance.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Data Layer

- [x] **DATA-01**: App fetches historical weather data for a selected date going back 10-20 years from Open-Meteo API
- [x] **DATA-02**: App fetches current-day weather (today's high/low, precipitation) as the anchor for comparison
- [x] **DATA-03**: Historical data is cached in localStorage to avoid redundant API calls
- [x] **DATA-04**: Timezone is set to America/New_York to prevent UTC date mismatch bugs
- [x] **DATA-05**: February 29 is handled gracefully (skips non-leap years without crashing)

### Core Display

- [x] **DISP-01**: User sees a year-by-year list showing high temp, low temp, and precipitation for each past year on the selected date
- [x] **DISP-02**: Today's weather row is visually distinct at the top of the list as the comparison anchor
- [ ] **DISP-03**: User sees an "Is today unusual?" one-line verdict summarizing how today compares to historical average
- [ ] **DISP-04**: Years are color-coded to show deviation from average (warmer/cooler/wetter/drier than typical)
- [ ] **DISP-05**: User sees a bar chart of daily high temperatures across all years
- [ ] **DISP-06**: User sees a precipitation chart alongside the temperature chart
- [x] **DISP-07**: User sees a loading state while data is being fetched

### Navigation

- [x] **NAV-01**: User can pick any date via a date picker, defaulting to today
- [x] **NAV-02**: App defaults to Brooklyn, NY (zip 11201 / coordinates 40.6892, -73.9857)

### Design

- [ ] **DESG-01**: Layout is responsive and works well on both desktop and mobile browsers
- [ ] **DESG-02**: Visual design is clean and polished — intentional typography, spacing, and color palette

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Enhanced Data

- **EDAT-01**: User can view secondary weather stats (wind speed, humidity, weather conditions) in an expandable section
- **EDAT-02**: Record callout badges highlight the hottest/coldest/wettest year in the list

### Location

- **LOC-01**: User can enter a different location (city or zip) to view weather history for other places

### Advanced Visualization

- **AVIS-01**: Chart includes a 30-year climate normal reference line for context
- **AVIS-02**: Unit toggle between °F/°C

### Progressive Web App

- **PWA-01**: App has a PWA manifest for "Add to Home Screen" on mobile

## Out of Scope

| Feature | Reason |
|---------|--------|
| User accounts / authentication | Personal tool — single user, no login needed |
| Social sharing / embed cards | Personal use, not public-facing |
| Real-time auto-refresh / polling | Curiosity-driven tool — fetch on load, manual refresh |
| Push notifications | Requires backend infrastructure, out of scope for on-demand lookup tool |
| Hourly historical breakdown | Daily aggregates serve the comparison use case; hourly adds complexity and API cost |
| Native mobile app | Responsive web + bookmark delivers 90% of the benefit |
| Multi-metric side-by-side comparison mode | Year-by-year list already enables visual comparison |
| Backend server / database | Pure client-side SPA — no server needed for v1 |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| DATA-01 | Phase 1 | Complete |
| DATA-02 | Phase 1 | Complete |
| DATA-03 | Phase 1 | Complete |
| DATA-04 | Phase 1 | Complete |
| DATA-05 | Phase 1 | Complete |
| DISP-01 | Phase 2 | Complete |
| DISP-02 | Phase 2 | Complete |
| DISP-03 | Phase 3 | Pending |
| DISP-04 | Phase 4 | Pending |
| DISP-05 | Phase 3 | Pending |
| DISP-06 | Phase 3 | Pending |
| DISP-07 | Phase 2 | Complete |
| NAV-01 | Phase 2 | Complete |
| NAV-02 | Phase 2 | Complete |
| DESG-01 | Phase 4 | Pending |
| DESG-02 | Phase 4 | Pending |

**Coverage:**
- v1 requirements: 16 total
- Mapped to phases: 16
- Unmapped: 0 ✓

---
*Requirements defined: 2026-02-23*
*Last updated: 2026-02-26 after 02-02-PLAN.md verification (Phase 2 requirements DISP-01, DISP-02, DISP-07, NAV-01, NAV-02 browser-confirmed)*
