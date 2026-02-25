/**
 * Shimmer skeleton placeholder table shown while weather data is loading.
 *
 * Renders 16 placeholder rows (1 for today + 15 for historical years)
 * with the same table structure as WeatherTable so layout doesn't shift
 * when real data arrives.
 *
 * The shimmer animation is defined in App.css and respects
 * prefers-reduced-motion.
 */
export function SkeletonTable() {
  return (
    <table
      className="weather-table skeleton-table"
      aria-busy="true"
      aria-label="Loading weather data"
    >
      <thead>
        <tr>
          <th>Year</th>
          <th>High</th>
          <th>Low</th>
          <th>Precip</th>
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: 16 }).map((_, i) => (
          <tr key={i}>
            <td><span className="skeleton-cell" /></td>
            <td><span className="skeleton-cell" /></td>
            <td><span className="skeleton-cell" /></td>
            <td><span className="skeleton-cell" /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
