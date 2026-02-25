import type { WeatherDay } from '../types/weather';

/**
 * Returns today's date as 'YYYY-MM-DD' in the specified timezone.
 *
 * WHY: `new Date().toISOString()` returns UTC, which is wrong after 7pm EST
 * (e.g., at 8pm EST on Dec 31, toISOString() returns Jan 1 of next year).
 * We use Intl.DateTimeFormat with 'en-CA' locale because Canada uses
 * YYYY-MM-DD format natively, making formatToParts() trivial to parse.
 *
 * @param tz - IANA timezone string (default: 'America/New_York')
 * @returns Today's date as 'YYYY-MM-DD' in the given timezone
 */
export function getTodayLocal(tz: string = 'America/New_York'): string {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });

  const parts = formatter.formatToParts(new Date());
  const year = parts.find(p => p.type === 'year')?.value ?? '';
  const month = parts.find(p => p.type === 'month')?.value ?? '';
  const day = parts.find(p => p.type === 'day')?.value ?? '';

  return `${year}-${month}-${day}`;
}

/**
 * Determines if a given year is a leap year using pure arithmetic.
 *
 * WHY: NEVER use the Date constructor to check leap years. JavaScript
 * silently rolls `new Date('2023-02-29')` to March 1, 2023 — which
 * evaluates as truthy and gives a false positive. The arithmetic rule
 * is unambiguous: divisible by 4, except centuries, except 400-year marks.
 *
 * Examples: 2024=true, 2023=false, 1900=false, 2000=true
 *
 * @param year - Four-digit year
 * @returns true if the year is a leap year
 */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/**
 * Parses a 'YYYY-MM-DD' string into year/month/day components without
 * using the Date constructor (which shifts dates by timezone offset).
 *
 * @param dateStr - Date string in 'YYYY-MM-DD' format
 * @returns Object with year, month, day as numbers
 */
export function parseDate(dateStr: string): { year: number; month: number; day: number } {
  const parts = dateStr.split('-');
  return {
    year: parseInt(parts[0], 10),
    month: parseInt(parts[1], 10),
    day: parseInt(parts[2], 10),
  };
}

/**
 * Builds the start and end date strings for the 15-year archive request.
 *
 * Strategy: Request full years (Jan 1 of 15 years ago through the selected
 * date) and filter client-side. This is one API call vs 15. The Open-Meteo
 * archive API has a ~2-day lag — we request through the selected date and
 * let the transform handle any missing tail data gracefully.
 *
 * @param selectedDate - The selected date as 'YYYY-MM-DD'
 * @returns { startDate, endDate } both as 'YYYY-MM-DD'
 */
export function buildDateRange(selectedDate: string): { startDate: string; endDate: string } {
  const { year } = parseDate(selectedDate);
  const startYear = year - 15;
  const startDate = `${startYear}-01-01`;
  const endDate = selectedDate;

  return { startDate, endDate };
}

/**
 * Filters a multi-year dataset to only entries matching a given month and day.
 *
 * Feb 29 handling (DATA-05): When month=2 and day=29, only leap years can
 * have that date. We filter to leap years only to avoid showing placeholder
 * or null data for non-leap years in the historical series.
 *
 * @param data - Array of WeatherDay entries spanning multiple years
 * @param month - Target month (1-12)
 * @param day - Target day (1-31)
 * @returns Filtered array of WeatherDay entries matching month and day
 */
export function filterForDate(data: WeatherDay[], month: number, day: number): WeatherDay[] {
  return data.filter(entry => {
    if (entry.month !== month || entry.day !== day) return false;

    // For Feb 29, only include entries from leap years
    if (month === 2 && day === 29) {
      return isLeapYear(entry.year);
    }

    return true;
  });
}
