# Stack Research

**Domain:** Historical weather comparison web app (single-page, personal tool)
**Researched:** 2026-02-23
**Confidence:** HIGH (all major choices verified via official docs and multiple sources)

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| React | 19.2.4 | UI framework | Current stable release; component model fits weather dashboard well; massive ecosystem for charting and date handling |
| Vite | 7.3.1 | Build tool & dev server | Standard React scaffolding tool in 2025/2026; instant HMR, fast builds, first-party Tailwind v4 plugin compatibility |
| TypeScript | 5.x (bundled with Vite) | Type safety | Catches API response shape errors early; weather API responses have complex nested structures worth typing |
| Tailwind CSS | 4.2.0 | Styling | Current stable; v4 ships a first-party Vite plugin that eliminates PostCSS config; zero-config content detection; 5x faster builds than v3 |
| Recharts | 3.7.0 | Data visualization | React-native charting (SVG, no canvas); v3 resolves React 19 compatibility; BarChart + ComposedChart fit year-over-year comparison perfectly |
| Open-Meteo Historical API | v1 (REST) | Weather data source | Free for non-commercial use, no API key required, data from 1940 to present, 10,000 calls/day — zero cost, zero signup friction |

### Supporting Libraries

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| shadcn/ui | current (CLI-based) | Pre-built accessible components | Date picker, dropdowns, cards — saves design time on UI chrome while keeping full customization |
| date-fns | ^4.x | Date manipulation | Computing "same date, past N years" ranges; format display dates; lighter than dayjs for tree-shaking |
| @tanstack/react-query | ^5.x | Server state / API caching | Cache Open-Meteo responses so re-selecting a date doesn't re-fetch; manages loading/error states cleanly |

### Development Tools

| Tool | Purpose | Notes |
|------|---------|-------|
| `npm create vite@latest` | Project scaffolding | Use `--template react-ts` flag |
| ESLint + @eslint/js | Linting | Ships preconfigured with Vite template |
| Prettier | Code formatting | Add separately; no opinion conflicts with Tailwind v4 |
| Vercel CLI | Deployment | `vercel` command deploys directly from local or GitHub |

## Installation

```bash
# Scaffold project
npm create vite@latest weather-timehop -- --template react-ts
cd weather-timehop

# Core dependencies
npm install recharts date-fns @tanstack/react-query

# Tailwind v4 with Vite plugin (no PostCSS config needed)
npm install tailwindcss @tailwindcss/vite

# shadcn/ui (CLI-based, installs components on demand)
npx shadcn@latest init

# Dev dependencies
npm install -D prettier
```

**Tailwind v4 Vite config addition** (in `vite.config.ts`):
```typescript
import tailwindcss from '@tailwindcss/vite'

export default {
  plugins: [react(), tailwindcss()],
}
```

**Tailwind v4 CSS entry** (in `src/index.css`):
```css
@import "tailwindcss";
```

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| Open-Meteo | Visual Crossing | If you need a guaranteed SLA, commercial license, or 50+ years with dedicated support (1,000 calls/day free) |
| Open-Meteo | OpenWeatherMap | Only if you already have a paid subscription — historical data is locked behind Professional tier ($$$) |
| Recharts | Chart.js + react-chartjs-2 | If you need canvas rendering for very large datasets (>10,000 points) or need polar/radar charts |
| Recharts | Victory | If you need native mobile (React Native) cross-compatibility in the future |
| Tailwind v4 | Tailwind v3 | Only if using a component library that hasn't updated to v4 yet (shadcn/ui now supports v4) |
| React | Svelte/SvelteKit | If bundle size were critical — for a personal tool bookmarked by one person, React's ecosystem wins |
| @tanstack/react-query | SWR | Both work; react-query has better devtools and richer cache invalidation — marginal difference for this scale |
| Vercel | Netlify | Either works; Vercel's DX is slightly better for Vite deploys and git-push deployments |

## What NOT to Use

| Avoid | Why | Use Instead |
|-------|-----|-------------|
| OpenWeatherMap free tier | Historical data requires Professional tier (~$40/mo minimum); no historical access on free plan | Open-Meteo (free, no key, 1940-present) |
| Next.js | Server-side rendering adds complexity with no benefit for a static personal tool with client-side API calls; no SEO needed | Vite + React (SPA) |
| D3.js directly | Steep learning curve; imperative approach fights React's declarative model; Recharts wraps D3 correctly | Recharts |
| Moment.js | 290KB, deprecated by maintainers; date-fns is tree-shakeable and actively maintained | date-fns |
| Create React App (CRA) | Unmaintained since 2022; Vite is the community replacement | Vite |
| Tailwind v3 config pattern | v4 eliminates `tailwind.config.js` and `@tailwind` directives — new projects should use v4 from the start | Tailwind v4 with `@import "tailwindcss"` |
| Weather API with hourly data fetching | For this use case, daily aggregates (temp high/low, precipitation sum) are all you need — hourly data multiplies API call volume 24x | Open-Meteo daily variables: `temperature_2m_max`, `temperature_2m_min`, `precipitation_sum` |

## Stack Patterns by Variant

**For fetching historical data per year:**
- Make one Open-Meteo request per year (e.g., 10-20 individual calls) OR batch into a single call with `start_date=YYYY-01-01&end_date=YYYY-12-31` and filter client-side
- Use react-query to cache each year's result independently so date changes only fetch uncached years
- Because the free tier allows 10,000 calls/day, batching is optional — individual-year requests are fine

**For chart display:**
- Use Recharts `ComposedChart` to layer bars (precipitation) and lines (temperature) on the same axis
- Year-over-year list view: custom table component, no chart library needed
- Highlight current year distinctly (color accent) vs. past years (muted palette)

**For responsive layout:**
- Tailwind v4 responsive prefixes work identically to v3 (`md:`, `lg:`)
- Recharts `ResponsiveContainer` handles chart width/height automatically

## Version Compatibility

| Package | Compatible With | Notes |
|---------|-----------------|-------|
| recharts@3.7.0 | react@19.x | v3 added react-is as peerDep, resolving React 19 issues from v2.x |
| @tailwindcss/vite (v4) | vite@7.x | First-party Vite plugin; no PostCSS required |
| shadcn/ui | tailwindcss@4.x + react@19.x | Full support added February 2025 |
| date-fns@4.x | react@19.x | No React dependency; always compatible |
| @tanstack/react-query@5.x | react@19.x | Officially supports React 19 |

## Open-Meteo API Quick Reference

```
Base URL: https://archive-api.open-meteo.com/v1/archive

Required params:
  latitude=40.6943    (Brooklyn, NY)
  longitude=-73.9249
  start_date=2015-02-23
  end_date=2015-02-23
  daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max
  temperature_unit=fahrenheit
  wind_speed_unit=mph
  precipitation_unit=inch
  timezone=America/New_York

No API key required. Free for non-commercial use.
Limits: 10,000 calls/day, 5,000/hour, 600/minute
```

## Sources

- Open-Meteo Historical Weather API docs — https://open-meteo.com/en/docs/historical-weather-api (data from 1940, daily variables confirmed)
- Open-Meteo pricing — https://open-meteo.com/en/pricing (10,000 calls/day free, non-commercial)
- OpenWeatherMap pricing — https://openweathermap.org/price (historical requires Professional tier, verified)
- Visual Crossing pricing — https://www.visualcrossing.com/weather-data-editions/ (1,000 records/day free, 50 years history)
- Vite 7.3.1 release — https://vite.dev/releases (current stable confirmed)
- React 19.2.4 on npm — https://react.dev/versions (current stable confirmed)
- Tailwind CSS v4.2.0 on npm — https://github.com/tailwindlabs/tailwindcss/releases (current stable)
- Tailwind v4 Vite plugin docs — https://tailwindcss.com/docs (first-party plugin confirmed)
- Recharts v3.7.0 release — https://github.com/recharts/recharts/releases (January 2025)
- Recharts React 19 issue #4558 — https://github.com/recharts/recharts/issues/4558 (resolved in v3.x)
- shadcn/ui Tailwind v4 changelog — https://ui.shadcn.com/docs/changelog/2025-02-tailwind-v4 (React 19 + Tailwind v4 support)
- Vercel Hobby plan — https://vercel.com/pricing (free, personal use, 100GB bandwidth)

---
*Stack research for: historical weather comparison web app (Weather Timehop)*
*Researched: 2026-02-23*
