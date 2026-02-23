# Pitfalls Research

**Domain:** Historical weather comparison web app
**Researched:** 2026-02-23
**Confidence:** MEDIUM (primary findings verified via official docs and GitHub issues; some UX/performance patterns from community sources)

---

## Critical Pitfalls

### Pitfall 1: OpenWeatherMap Historical Data Requires a Paid Subscription

**What goes wrong:**
Developers start building with OpenWeatherMap's free tier assuming historical data is included. It is not. Historical data access requires a paid Professional subscription. Free tier only provides current conditions and short-range forecasts. You discover this only when your API calls for dates in the past return 401 or empty responses.

**Why it happens:**
OpenWeatherMap's marketing leads with "historical data" as a feature, and documentation is structured around the capability rather than the paywall. Developers don't hit the wall until they try to query a past date.

**How to avoid:**
Use Open-Meteo instead. It provides 80+ years of historical data (back to 1940 via ERA5 reanalysis) with no API key required for non-commercial use and a generous free tier (10,000 calls/day). For a personal Brooklyn-default tool, Open-Meteo is strictly better than OpenWeatherMap. Alternatively, Visual Crossing offers a free tier with 1,000 records/day including 50 years of history and allows commercial use with attribution.

**Warning signs:**
- OpenWeatherMap API key is in your environment variables for the first time
- You're reading the "History API" docs and notice no free tier callout
- Test queries to past dates return 401 or plan-restriction errors

**Phase to address:**
API selection phase (before any feature work). This is a go/no-go decision that blocks everything else.

---

### Pitfall 2: Open-Meteo Rate Limit Counting Is Weighted, Not Per-Request

**What goes wrong:**
Open-Meteo's free tier advertises "10,000 calls/day," which sounds generous. But calls are weighted by variables requested and date range span. A single historical query from 2006–2026 (20 years) can consume thousands of weighted call-units in one request. Developers who fetch all 20 years of data in one call hit the daily limit immediately on first page load.

**Why it happens:**
The official limit language ("10,000 calls/day") implies one HTTP request = one call. The actual weighting formula multiplies by `days_requested / 14 * variables / 10`. A 20-year range with 5 variables = `(365*20 / 14) * (5/10)` ≈ 260 weighted units per request — which sounds fine until you consider that page refresh events, date-picker interactions, and development testing all add up fast.

**How to avoid:**
Fetch all historical data in a single date-range request (not one request per year), then cache it aggressively. The app should fetch `start_date=YYYY-01-01` (10-20 years ago) to `end_date=today` in one call, store the result, and serve from cache. Avoid re-fetching on every page load. Use daily aggregations (not hourly) to minimize variable count.

**Warning signs:**
- Fetching data year-by-year in a loop
- Re-fetching on every component mount
- No caching layer at all
- 429 errors in development before the app is even published

**Phase to address:**
Data fetching architecture phase. The caching strategy must be designed before building any UI component that triggers API calls.

---

### Pitfall 3: Timezone and UTC Offset Confusion in "Today's Date" Queries

**What goes wrong:**
The app defaults to Brooklyn (UTC-5 in winter, UTC-4 in summer). Weather APIs return timestamps in UTC. If the frontend sends "today's date" as a UTC date rather than the local New York date, requests made after 7pm EST in winter will query the wrong date — tomorrow's date in UTC. This causes the "today" row in the comparison to show no data or the wrong day's data.

**Why it happens:**
JavaScript's `new Date().toISOString()` returns UTC. Brooklyn is UTC-5, so at 8pm EST on Feb 23, `toISOString()` returns `2026-02-24T01:00:00Z`. If you pass `2026-02-24` as "today's date" to the API, you've asked for tomorrow.

**How to avoid:**
Always derive "today's date" in the target timezone, not UTC. Use the `Intl.DateTimeFormat` API or `date-fns-tz` to format dates in `America/New_York`. Pass date strings (`YYYY-MM-DD`) rather than Unix timestamps when querying for "today." Open-Meteo accepts a `timezone` parameter — always set it to `America/New_York` for Brooklyn queries.

**Warning signs:**
- Using `new Date().toISOString().split('T')[0]` to get "today's date"
- Not passing a `timezone` parameter to the weather API
- Date mismatch noticed only when testing after 7pm local time
- The app shows "no data" for today after evening hours

**Phase to address:**
Initial data fetching implementation. Timezone must be handled correctly from the first working API call.

---

### Pitfall 4: The Leap Year Problem — February 29 Has No Historical Equivalent

**What goes wrong:**
If the user (or the default date-picker) lands on February 29 (only exists in leap years like 2024, 2028), the "same date in past years" query fails for every non-leap year. Most years simply do not have February 29. Unhandled, this causes API errors, empty chart columns, or JavaScript `Invalid Date` objects when computing `year - N` for those years.

**Why it happens:**
Date arithmetic with years is deceptively complex. `new Date('2024-02-29')` is valid. `new Date('2023-02-29')` silently produces `March 1, 2023` in some JavaScript environments, or `Invalid Date` in others. Developers test with ordinary dates and never trigger this path.

**How to avoid:**
Implement an explicit leap year handler. When the selected date is February 29, either: (a) display February 28 as the "equivalent" date for non-leap years with a clear UI note ("Showing Feb 28 for non-leap years"), or (b) only show data for the years where Feb 29 exists. Both are acceptable; choose one explicitly and implement it before the date-picker is built.

**Warning signs:**
- No leap year test case in your date utility functions
- Using `date.setFullYear(date.getFullYear() - 1)` without checking for Feb 29
- Uncaught "Invalid Date" errors visible in console

**Phase to address:**
Date picker implementation. Add a leap year test before considering date selection "done."

---

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Fetch all data client-side, no caching | Simpler to implement, no server needed | Hammers API on every page load; can exhaust daily rate limit within hours | Never — add localStorage cache from day one |
| Hard-code Brooklyn coordinates as magic numbers | Fast to start | Brittle; breaks if you ever add location support; confusing in code | Only for initial prototype, replace with named constant in first PR |
| Use `new Date()` without timezone handling | Works most of the time | Fails for ~5 hours/day in winter, ~4 hours/day in summer (post-7pm local) | Never — cost of correct timezone handling is trivially low |
| Skip loading/error states and render empty charts | Faster to build the happy path | Users see broken-looking UI on slow connections or API errors | Never — skeleton loading is a few lines of CSS |
| Fetch hourly data and aggregate in the frontend | More granular data available | Hourly data multiplies API rate limit consumption by 24x; increases payload 24x | Never — use daily aggregation from the API |

---

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| Open-Meteo historical API | Requesting one year at a time in a loop (20 API calls for 20 years) | Request the full date range in a single call using `start_date` and `end_date` parameters |
| Open-Meteo historical API | Using the `Historical Forecast API` instead of the `Historical Weather API` — it only goes back 2-5 years | Use the `Historical Weather API` (ERA5 model) which goes back to 1940 |
| Open-Meteo timezone | Not passing `timezone=America%2FNew_York` in the query | Always explicitly set timezone; the API defaults to UTC which shifts the date boundary |
| Open-Meteo variables | Requesting all available variables "just in case" | Request only what you display — each additional variable increases weighted call cost |
| Any weather API | Exposing the API key in client-side JavaScript | For APIs requiring keys: proxy through a serverless function (Vercel/Netlify edge function) to keep keys server-side. Open-Meteo's free tier needs no key, which eliminates this risk entirely. |

---

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Re-fetching 20 years of data on every page load | Slow initial load; 429 errors if user refreshes multiple times | Cache full historical dataset in localStorage with a 24-hour TTL; only re-fetch if cache is stale or date changes | Immediately — even at 1 user, 3 refreshes will consume a significant chunk of the daily rate limit |
| Rendering all 7,300 daily data points to a chart simultaneously | Chart renders slowly; janky interactions | Aggregate to yearly min/max/avg before passing to chart library; chart should render 10-20 data points, not thousands | At 20 years of daily data |
| Using SVG-based chart library (Recharts default) without memoization | Re-renders chart on every keystroke or hover in the date picker | Wrap chart in `React.memo`, memoize data transformations with `useMemo` | Medium scale: noticeable on mobile devices |

---

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Embedding weather API key in client-side JavaScript bundle | Key scraped by anyone who views source; unauthorized use hits your quota or billing | Open-Meteo (recommended) requires no key for non-commercial use, eliminating this risk. If using a keyed API, use a serverless function as a proxy. |
| No rate limit on a server-side proxy you build | Malicious user hammers your proxy and exhausts the upstream API quota | For a personal tool with no auth, this is lower risk — but add a simple IP-based rate limit if you expose any proxy endpoint publicly |

---

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Showing empty charts while data loads (no loading state) | App appears broken; user refreshes, triggering another API call | Show skeleton loading cards in the chart and list areas during fetch; reveal real data when complete |
| Displaying raw API values without units ("23" instead of "23°F") | Confusing — is that Celsius? Fahrenheit? | Always render temperature units explicitly; store unit preference (even if only "F" for now) as a named constant |
| No "data not available" state for years with missing data | Chart has unexplained gaps or shows 0 where data is absent | Differentiate between "0 precipitation" and "no data" — show a distinct visual marker (dashed line, "N/A" label) |
| Date picker defaults to today's UTC date, not local date | Selecting "today" shows wrong day after 7pm local time | Always initialize the date picker with local time in `America/New_York` |
| Showing 20 individual years of data in a dense list with no visual hierarchy | Users struggle to identify which years were unusual | Add visual highlighting for years that are statistical outliers (e.g., 2 standard deviations from mean); let the data story emerge from the layout |

---

## "Looks Done But Isn't" Checklist

- [ ] **Historical data fetch:** Verify that data from 10+ years ago actually returns — not just the last 7 days
- [ ] **Timezone handling:** Test the app at 8pm Eastern time — does "today" still show the correct date?
- [ ] **Leap year:** Navigate to February 29, 2024 — does the app handle past years that don't have Feb 29 without crashing?
- [ ] **Missing data years:** Confirm years with sparse or missing API data show a clear "no data" indicator, not a misleading zero
- [ ] **Rate limit check:** Load the app 5 times in quick succession — do you hit a 429? Is caching working?
- [ ] **Units displayed:** Confirm every temperature value shows "°F" or "°C" — not a bare number
- [ ] **Cache invalidation:** Verify that tomorrow's date correctly loads new data rather than serving yesterday's cache

---

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Wrong API choice (OpenWeatherMap paid wall) | LOW if caught in phase 1 | Swap to Open-Meteo; API structure is similar; most of the fetch logic ports directly |
| No caching, hammered rate limits | LOW | Add localStorage cache with TTL; one day of refactor |
| Timezone bug in production | MEDIUM | Fix the date derivation logic; harder to notice without user reports |
| Leap year crash discovered late | LOW | Isolated fix to date utility function; add test cases |
| All years fetched hourly, not daily | MEDIUM | Refactor API query parameters; cached data format changes, invalidating existing caches |

---

## Pitfall-to-Phase Mapping

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| OpenWeatherMap paid wall | Phase 1: API selection | Confirm free historical data returns for a date 5+ years ago before writing any UI code |
| Open-Meteo weighted rate limits | Phase 1: Data fetching architecture | Confirm a single request fetches all 20 years; confirm cache persists across page reloads |
| Timezone/UTC confusion | Phase 2: "Today" data integration | Test at 8pm Eastern — "today" row shows the correct local date |
| Leap year edge case | Phase 3: Date picker implementation | Navigate to Feb 29, 2024; verify no crash and non-leap years show graceful fallback |
| Missing data display | Phase 3: Chart/list rendering | Find a year with known sparse data; verify it shows "N/A" not zero |
| API key exposure | Phase 1 (if keyed API chosen) | Run `git grep API_KEY` on the frontend bundle; key should not appear |
| Loading state absent | Phase 2: First fetch integration | Throttle network to Slow 3G in DevTools; verify skeleton screens appear |

---

## Sources

- Open-Meteo Historical Weather API docs: https://open-meteo.com/en/docs/historical-weather-api
- Open-Meteo rate limit issue (weighted calculation): https://github.com/open-meteo/open-meteo/issues/438
- Open-Meteo pricing and terms: https://open-meteo.com/en/pricing
- OpenWeatherMap Historical API: https://openweathermap.org/history
- OpenWeatherMap FAQ (historical data requires non-free tier): https://openweathermap.org/faq
- Visual Crossing API comparison for 2025: https://www.visualcrossing.com/resources/blog/best-weather-api-for-2025/
- OpenWeather timezone integration: https://openweather.co.uk/blog/post/we-have-integrated-time-zones-our-weather-api-products
- Visual Crossing date/time documentation: https://www.visualcrossing.com/resources/documentation/weather-api/date-and-times-in-the-weather-api/
- Open-Meteo rate limit discussion: https://github.com/open-meteo/open-meteo/discussions/853
- Weather API caching best practices: https://medium.com/@carolaguirre490/optimizing-weather-data-retrieval-tips-for-efficient-weather-api-usage-9a9afdc0e9e0
- Skeleton loading UX: https://blog.logrocket.com/ux-design/skeleton-loading-screen-design/

---
*Pitfalls research for: historical weather comparison web app (Weather Timehop)*
*Researched: 2026-02-23*
