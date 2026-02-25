import { useState } from 'react';
import { getTodayLocal } from './utils/dateUtils';
import { useWeatherData } from './hooks/useWeatherData';
import { DatePicker } from './components/DatePicker';
import { WeatherTable } from './components/WeatherTable';
import { SkeletonTable } from './components/SkeletonTable';
import './App.css';

function App() {
  const [selectedDate, setSelectedDate] = useState(getTodayLocal());
  const { state, refetch } = useWeatherData(selectedDate);

  return (
    <div className="app">
      <h1 className="app-title">Weather Timehop</h1>
      <p className="app-subtitle">Brooklyn, NY</p>
      <DatePicker value={selectedDate} onChange={setSelectedDate} />

      {state.status === 'loading' && <SkeletonTable />}

      {state.status === 'success' && <WeatherTable dataset={state.dataset} />}

      {state.status === 'error' && (
        <div className="error-state" role="alert">
          <p className="error-message">{state.error.message}</p>
          <button className="retry-btn" onClick={refetch}>Try again</button>
        </div>
      )}
    </div>
  );
}

export default App;
