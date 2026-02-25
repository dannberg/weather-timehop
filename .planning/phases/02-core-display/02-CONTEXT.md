# Phase 2: Core Display - Context

**Gathered:** 2026-02-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Year-by-year weather comparison list with today's weather anchored at the top. Includes date picker defaulting to today, loading and error states. Location defaults to Brooklyn, NY. Charts, verdict, color-coding, and responsive polish are separate phases.

</domain>

<decisions>
## Implementation Decisions

### Row design and today's anchor
- Compact single-line rows — table-style, dense and scannable
- Columns in order: Year | High | Low | Precip
- Today's row: bold text + accent background color, visually distinct at the top
- Subtle divider line separating today's row from the historical year rows below

### Loading and error states
- Skeleton rows with shimmer animation while data fetches — gray placeholders mimicking final row layout
- On date change, clear old data and show skeleton immediately (don't keep stale data visible)
- API errors: inline error message replaces the list area, with a "Try again" retry button

### Date picker placement and behavior
- App title ("Weather Timehop" or similar) at the very top of the page
- Date picker below the title, above the list — primary control, always visible
- Native HTML date input (no custom calendar component)
- "Today" button next to the date picker for quick navigation back to current date
- Date picker defaults to today on load

### Data formatting
- Temperatures as whole numbers, rounded to nearest integer (e.g., 72°F)
- Precipitation with one decimal place (e.g., 0.3 in)
- Zero-precipitation days show "0.0 in" (consistent formatting, no dashes)
- Historical years sorted most recent first (2025 at top, older years below)

### Claude's Discretion
- Exact accent color for today's row
- Skeleton row count and shimmer timing
- Error message copy
- Spacing and typography details
- App title exact wording

</decisions>

<specifics>
## Specific Ideas

No specific requirements — open to standard approaches

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 02-core-display*
*Context gathered: 2026-02-25*
