import { useState, useEffect, useCallback } from 'react';
import { getWeatherData, BROOKLYN_LAT, BROOKLYN_LNG } from '../data/weatherData';
import type { WeatherDataset, WeatherError } from '../types/weather';

/** Discriminated union representing all async states of the weather data fetch */
export type WeatherState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; dataset: WeatherDataset }
  | { status: 'error'; error: WeatherError };

/**
 * Custom hook that manages weather data fetching with loading, success, and error states.
 *
 * Uses an isCancelled flag to prevent stale state updates on rapid date changes
 * and to handle React StrictMode double-fire correctly.
 *
 * The retryCount state forces a re-fetch when incremented, enabling the
 * "Try again" button in the error state to trigger a new fetch without
 * changing the selected date.
 *
 * @param selectedDate - The calendar date to look up, as 'YYYY-MM-DD'
 * @returns { state, refetch } — current async state and stable refetch callback
 */
export function useWeatherData(selectedDate: string): {
  state: WeatherState;
  refetch: () => void;
} {
  const [state, setState] = useState<WeatherState>({ status: 'idle' });
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let isCancelled = false;

    // Immediately transition to loading — clears stale data per locked decision
    setState({ status: 'loading' });

    getWeatherData(selectedDate, BROOKLYN_LAT, BROOKLYN_LNG)
      .then(result => {
        if (isCancelled) return;

        // Discriminate: WeatherError has a 'type' field, WeatherDataset does not
        if ('type' in result) {
          setState({ status: 'error', error: result as WeatherError });
        } else {
          setState({ status: 'success', dataset: result as WeatherDataset });
        }
      })
      .catch(() => {
        if (isCancelled) return;
        setState({
          status: 'error',
          error: {
            type: 'network',
            message: 'Weather data is currently unavailable. Please try again.',
            historicalAvailable: false,
            currentAvailable: false,
          },
        });
      });

    return () => {
      isCancelled = true;
    };
  }, [selectedDate, retryCount]);

  const refetch = useCallback(() => {
    setRetryCount(c => c + 1);
  }, []);

  return { state, refetch };
}
