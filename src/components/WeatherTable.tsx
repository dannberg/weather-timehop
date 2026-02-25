import type { WeatherDataset } from '../types/weather';

interface WeatherTableProps {
  dataset: WeatherDataset;
}

/**
 * Formats a temperature value for display.
 * Returns whole-number degrees Fahrenheit, or an em dash for null.
 * Math.round() applied even though Phase 1 already rounds — defensive display safety.
 */
function formatTemp(val: number | null): string {
  if (val === null) return '\u2014';
  return `${Math.round(val)}\u00B0F`;
}

/**
 * Formats a precipitation value for display.
 * Returns 1-decimal inches, or an em dash for null.
 * Zero shows as "0.0 in" per locked decision (zero precip is meaningful data).
 */
function formatPrecip(val: number | null): string {
  if (val === null) return '\u2014';
  return `${val.toFixed(1)} in`;
}

/**
 * Renders a table of weather data: today's row (pinned, bold, accented)
 * followed by a divider, then historical rows sorted year descending.
 *
 * When currentWeather is null (viewing a non-today date), the today row
 * and divider are hidden — they only make sense as a comparison anchor
 * when actual current-day data is available.
 */
export function WeatherTable({ dataset }: WeatherTableProps) {
  const { currentWeather, historicalData } = dataset;

  return (
    <table className="weather-table">
      <thead>
        <tr>
          <th>Year</th>
          <th>High</th>
          <th>Low</th>
          <th>Precip</th>
        </tr>
      </thead>
      <tbody>
        {currentWeather !== null && (
          <>
            <tr className="today-row">
              <td>Today</td>
              <td>{formatTemp(currentWeather.tempHighF)}</td>
              <td>{formatTemp(currentWeather.tempLowF)}</td>
              <td>{formatPrecip(currentWeather.precipIn)}</td>
            </tr>
            <tr className="divider-row" aria-hidden="true">
              <td colSpan={4}></td>
            </tr>
          </>
        )}
        {historicalData.map(day => (
          <tr key={day.year}>
            <td>{day.year}</td>
            <td>{formatTemp(day.tempHighF)}</td>
            <td>{formatTemp(day.tempLowF)}</td>
            <td>{formatPrecip(day.precipIn)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
