/** A single day's weather data — used for both historical and current */
export interface WeatherDay {
  date: string;         // 'YYYY-MM-DD'
  year: number;
  month: number;
  day: number;
  tempHighF: number | null;   // Fahrenheit, rounded to whole number
  tempLowF: number | null;    // Fahrenheit, rounded to whole number
  precipIn: number | null;    // Inches (keep decimal precision from API)
}

/** The complete dataset returned by the orchestrator */
export interface WeatherDataset {
  selectedDate: string;            // 'MM-DD' format
  currentWeather: WeatherDay | null;  // null if forecast API failed
  historicalData: WeatherDay[];       // 15 years, filtered to matching month-day
  fetchedAt: number;                  // Unix ms timestamp
}

/** Cache entry wrapper with TTL support */
export interface CacheEntry<T> {
  data: T;
  cachedAt: number;     // Unix ms
  permanent: boolean;   // true = never expires; false = 1-hour TTL
}

/** Error state returned when API calls fail */
export interface WeatherError {
  type: 'network' | 'api' | 'partial';
  message: string;
  historicalAvailable: boolean;   // true if historical loaded despite current failing
  currentAvailable: boolean;      // true if current loaded despite historical failing
}
