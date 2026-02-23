# Weather Timehop

## What This Is

A personal weather comparison web app that shows today's weather alongside the weather on the same date in past years (10-20 years back). Opens to Brooklyn (11201) by default and lets you pick any date to explore. The goal is to answer the question: "Is today's weather actually unusual, or does it just feel that way?"

## Core Value

When you open it, you immediately see today's weather contextualized against the same date in past years — answering "is this normal?" at a glance.

## Requirements

### Validated

<!-- Shipped and confirmed valuable. -->

(None yet — ship to validate)

### Active

<!-- Current scope. Building toward these. -->

- [ ] Show today's weather (temperature high/low, precipitation) for default location (Brooklyn 11201)
- [ ] Show historical weather for the same date going back 10-20 years
- [ ] Year-by-year comparison list (today vs each past year)
- [ ] Visual chart (bar or line graph) alongside the numbers
- [ ] Date picker to explore any date's history, defaulting to today
- [ ] Clean, polished visual design — not just functional
- [ ] Temperature and precipitation as core data points
- [ ] Additional weather stats (wind, humidity, conditions) as secondary data

### Out of Scope

- Mobile native app — web-only, can bookmark or add to home screen
- Multi-user accounts/auth — personal tool, no login needed
- Real-time updates/push notifications — you open it when you're curious
- Social sharing features — personal use, not for public audience
- Location switching (v1) — start with hardcoded Brooklyn, add later

## Context

- **Motivation:** "Weird weather day" moments — wanting to know if today is genuinely unusual or if it just feels that way
- **Experience model:** Quick glance summary at the top (today vs each past year), with deeper explorable detail below (charts, additional stats)
- **Data source consideration:** OpenWeatherMap API is the starting point, but open to alternatives that provide better historical data coverage
- **Historical depth:** 10-20 years of history provides enough context to spot genuine anomalies without overwhelming the display
- **Audience:** Just the builder — doesn't need to be designed for strangers, but should look visually clean and polished

## Constraints

- **Data Source**: Needs a free or cheap API with historical weather data going back 10-20 years — OpenWeatherMap or similar
- **Location**: Default to Brooklyn, NY (zip 11201) — no geolocation or location search needed for v1
- **Platform**: Web page — needs to work well in desktop and mobile browsers
- **Cost**: Personal project — prefer free tier APIs and minimal hosting costs

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Web app over CLI or native | Visual charts are important, browser is universal, easy to bookmark | — Pending |
| Brooklyn-only for v1 | Keeps scope tight, location switching deferred | — Pending |
| OpenWeatherMap as starting API | User familiarity, well-documented, but research may surface better options for historical data | — Pending |
| Charts + numbers display | Visual comparison tells the story faster, numbers provide precision | — Pending |

---
*Last updated: 2026-02-23 after initialization*
