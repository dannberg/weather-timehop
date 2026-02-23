# Feature Research

**Domain:** Historical weather comparison / "on this day in weather" web app
**Researched:** 2026-02-23
**Confidence:** MEDIUM — core feature set confirmed across multiple established tools (NOAA, Weather Underground, WeatherSpark, meteoblue); personal-tool-specific prioritization based on project context reasoning rather than user research.

## Feature Landscape

### Table Stakes (Users Expect These)

Features users assume exist. Missing these = product feels incomplete.

| Feature | Why Expected | Complexity | Notes |
|---------|--------------|------------|-------|
| Temperature high/low per day | Core of any weather history display; every tool (NOAA, Wunderground, WeatherSpark) shows this | LOW | High and low, not just average — shows full range |
| Year-by-year list for the selected date | The entire value proposition — "this day" in 2024, 2023, 2022... | MEDIUM | 10-20 rows, each a year; sort descending (most recent first) |
| Precipitation per day | Expected alongside temperature as the other key daily metric | LOW | Rain/snow amount in inches; 0 if none |
| Date picker to select any date | Users must be able to explore beyond today; every comparable tool has this | LOW | Default to today; must support full calendar navigation |
| Visual chart alongside the numbers | Numbers alone are hard to scan; pattern recognition requires visualization | MEDIUM | Bar or line chart for temperature range across years |
| "Today" context — what year is today in | Without current-year data the comparison has no anchor | MEDIUM | Requires a live/current-weather data source alongside historical API |
| Responsive layout (desktop + mobile) | Users will check on phones; modern web apps are expected to work on all screens | LOW | No native app needed; responsive CSS sufficient |
| Loading state during data fetch | Historical API calls take 1-3 seconds; blank screen feels broken | LOW | Skeleton loader or spinner; shows something immediately |

### Differentiators (Competitive Advantage)

Features that set the product apart. Not required, but valued.

| Feature | Value Proposition | Complexity | Notes |
|---------|-------------------|------------|-------|
| "Is today unusual?" instant verdict | The project's core question answered at the top — one glance summary instead of hunting through a list | LOW | e.g., "Today's high (42°F) is the coldest Feb 23rd in 15 years" — derived from the data already fetched |
| Deviation-from-average highlighting | Color-code or annotate each year as warmer/cooler/wetter/drier than the 20-year average for that date | MEDIUM | Turns a list into an insight; users see anomalies immediately |
| Record callout (hottest/coldest/wettest) | Surfacing the outliers makes the data memorable and scannable | LOW | Add "record" badge or annotation to the min/max year row |
| Secondary weather stats (wind, humidity, conditions) | Power users want more than temp + precip; available in most APIs | MEDIUM | Show collapsed/expandable by default — don't overwhelm the primary view |
| 30-year climate normal reference line | Adds a "what's actually normal" anchor to the chart — NOAA publishes 1991-2020 normals | HIGH | Requires a second data source (NOAA normals) or pre-computed values; deferred unless API provides it |
| Clean, intentional visual design | Most weather history tools are functional but visually cluttered or dated; a polished UI is itself differentiating for a personal tool | MEDIUM | Invest in typography, spacing, and color palette — this is a "show it off" tool |

### Anti-Features (Commonly Requested, Often Problematic)

Features that seem good but create problems.

| Feature | Why Requested | Why Problematic | Alternative |
|---------|---------------|-----------------|-------------|
| Location search / multi-location | "What about my hometown?" feels natural | Doubles scope: geolocation API, search autocomplete, storing preferences, testing edge-case locations — all for a personal tool with one user | Hard-code Brooklyn 11201 for v1; add location picker as a v1.x task only after core is validated |
| User accounts / saved preferences | "Remember my settings" feels nice | Auth infrastructure, sessions, database — none of this serves a single-user personal tool | Use localStorage for any preference persistence (units, date); no backend auth needed |
| Social sharing / embeds | Weather curiosity is shareable | Complicates design (share cards, OG images), adds no value for a personal tool, creates public-facing concerns | If sharing ever matters, a simple URL with date param handles it without infrastructure |
| Real-time auto-refresh | "Stay current" feels good | Polling adds complexity, cost (API calls), and the use case is curiosity-driven — you open it once and read | Fetch on page load + manual refresh button; no WebSocket or polling |
| Hourly historical breakdown | "More data = more insight" is the impulse | For a daily comparison tool, hourly data creates visual and cognitive overload; APIs charge significantly more for hourly historical | Stick to daily aggregates (high/low/precip); hourly is a different use case |
| Push notifications / alerts | "Tell me when weather is unusual" seems related | Requires a backend, notification infrastructure, user opt-in — massively out of scope for an on-demand lookup tool | Open the app when you're curious; the tool answers questions, doesn't proactively push |
| Mobile native app | Higher quality feel on phone | Web app with responsive design + "Add to Home Screen" delivers 90% of the benefit without any native development | Build as PWA-friendly web app from the start |
| Multi-metric comparison view (side-by-side years) | "I want to compare 2020 vs 2015" is a real question | Complex UI, unclear how to present; existing tools that do this (meteoblue, ClimateCharts) end up as power-user products | The year-by-year list already enables this comparison visually; don't add a dedicated comparison mode |

## Feature Dependencies

```
[Date selection (date picker)]
    └──enables──> [Historical data fetch]
                      └──enables──> [Year-by-year list]
                                        └──enables──> [Chart visualization]
                                        └──enables──> [Deviation highlighting]
                                        └──enables──> [Record callout]

[Current weather fetch]
    └──enables──> [Today's row in year-by-year list]
    └──enables──> ["Is today unusual?" verdict]

[Year-by-year list]
    └──enhances──> [Chart visualization] (same data, visual form)

[Deviation highlighting]
    └──requires──> [Average computed from year-by-year data]

[30-year climate normal reference line]
    └──requires──> [Separate NOAA normals data source] (independent complexity spike)
```

### Dependency Notes

- **Historical data fetch requires date selection:** The API call is parameterized by date; the date picker must be wired before any data displays.
- **Today's row requires a current-weather source:** Historical APIs (Open-Meteo, Visual Crossing) typically don't include today — a separate current-conditions call is needed to anchor "today" in the list.
- **Deviation highlighting requires the full dataset first:** The average is computed client-side from the fetched years; no extra API call needed.
- **30-year climate normal is an independent complexity spike:** It requires either a second API endpoint or pre-computed static values for Brooklyn. Treat as a separate v1.x task.
- **Chart visualization is not a prerequisite for anything:** Build list first, chart second — the list is independently valuable.

## MVP Definition

### Launch With (v1)

Minimum viable product — what's needed to validate the concept.

- [ ] Date picker defaulting to today — without this, there's no entry point
- [ ] Historical data fetch for selected date, 10-20 years back — the core data
- [ ] Year-by-year list: year, high temp, low temp, precipitation — the primary display
- [ ] "Today" row at top with current conditions — anchors the comparison
- [ ] Bar chart of daily high temperatures across years — pattern recognition at a glance
- [ ] "Is today unusual?" one-line summary at top — answers the core question immediately
- [ ] Clean, polished visual design — the tool should feel good to open, not functional-ugly

### Add After Validation (v1.x)

Features to add once core is working and feels right.

- [ ] Deviation-from-average color highlighting — add after list is stable; requires only client-side math
- [ ] Record callout badges (hottest/coldest/wettest year) — low effort, high delight, add early
- [ ] Secondary stats (wind, humidity, conditions) — expand the data once primary metrics are solid
- [ ] Precipitation chart alongside temperature chart — second chart layer when charting is proven useful
- [ ] Location picker — only if wanting to use this for travel planning or other locations

### Future Consideration (v2+)

Features to defer until product-market fit is established.

- [ ] 30-year climate normal reference line — requires NOAA normals data source; worthwhile but separate complexity spike
- [ ] PWA / "Add to Home Screen" manifest — polish for mobile bookmark UX; not blocking
- [ ] Unit toggle (°C / °F) — only relevant if sharing with international users; single user = skip

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|------------|---------------------|----------|
| Year-by-year list (temp + precip) | HIGH | LOW | P1 |
| Date picker defaulting to today | HIGH | LOW | P1 |
| Today's current conditions row | HIGH | MEDIUM | P1 |
| Temperature bar chart | HIGH | MEDIUM | P1 |
| "Is today unusual?" summary | HIGH | LOW | P1 |
| Clean visual design | HIGH | MEDIUM | P1 |
| Deviation highlighting | MEDIUM | LOW | P2 |
| Record callout badges | MEDIUM | LOW | P2 |
| Secondary stats (wind, humidity) | MEDIUM | MEDIUM | P2 |
| Precipitation chart | MEDIUM | MEDIUM | P2 |
| 30-year climate normal reference | MEDIUM | HIGH | P3 |
| Location picker | LOW | HIGH | P3 |
| PWA manifest | LOW | LOW | P3 |

**Priority key:**
- P1: Must have for launch
- P2: Should have, add when possible
- P3: Nice to have, future consideration

## Competitor Feature Analysis

| Feature | NOAA Past Weather Tool | Weather Underground | WeatherSpark | Our Approach |
|---------|------------------------|---------------------|--------------|--------------|
| Date selection | Yes — datepicker, day navigation | Yes — location + date search | Yes — drill from year to month to day | Yes — date picker, defaults to today |
| Year-by-year same-date view | Yes — time series chart per station | Partial — single date at a time | No — shows full year/month, not same-date-across-years | Yes — core feature, 10-20 years |
| Temperature high/low | Yes | Yes | Yes | Yes |
| Precipitation | Yes | Yes | Yes | Yes |
| Visual chart | Yes — time series | Limited | Yes — rich charts | Yes — bar chart for temp range |
| "Is today normal?" signal | No — raw data only | No | No — shows raw data | Yes — one-line verdict at top |
| Today's live data | No | Yes | No | Yes — anchors the comparison |
| Record high/low callout | Yes (via chart zoom) | Partial | No | Yes — badge on list rows |
| Secondary stats (wind, humidity) | Yes | Yes | Yes | v1.x — collapsed/expandable |
| Location flexibility | Any NOAA station | Any location | Any location | Brooklyn hardcoded for v1 |
| Design quality | Utilitarian | Dated/cluttered | Good but dense | High — intentionally polished |

## Sources

- [NOAA NCEI Past Weather Tool](https://www.ncei.noaa.gov/access/past-weather/) — date selection, data types, time series visualization
- [Weather Underground History](https://www.wunderground.com/history/) — location search, data fields, date range selection
- [WeatherSpark History](https://weatherspark.com/history) — drill-down navigation, chart types, compare feature, unit customization
- [Historical Weather App (App Store)](https://apps.apple.com/us/app/historical-weather/id6479615084) — record highs/lows, running precipitation vs average, climate data from NOAA stations
- [meteoblue history+](https://www.meteoblue.com/en/historyplus) — year comparison, frequency analysis, 80+ variables, hourly data back to 1940
- [Open-Meteo Historical API](https://open-meteo.com/en/docs/historical-weather-api) — available variables (daily/hourly), data back to 1940, ERA5 reanalysis
- [EaseWeather Historical](https://www.easeweather.com/north-america/united-states/past) — year-by-year temperature breakdown, calendar-based date selection
- [ClimateCharts](https://climatecharts.net/) — Walter-Lieth charts, boxplot distributions, climate normals approach
- [NOAA Climate Normals](https://www.ncei.noaa.gov/products/land-based-station/us-climate-normals) — 1991-2020 30-year baseline, 15,000+ US stations
- [Windy.app Blog: Weather History](https://windy.app/blog/where-to-get-weather-history.html) — archive features, month/day historical breakdowns

---
*Feature research for: Historical weather comparison web app ("Weather Timehop")*
*Researched: 2026-02-23*
