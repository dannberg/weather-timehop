import { getTodayLocal } from '../utils/dateUtils';

interface DatePickerProps {
  value: string;
  onChange: (date: string) => void;
}

/**
 * Native date input with a Today button.
 *
 * The max attribute prevents future date selection.
 * The Today button snaps back to the current local date.
 */
export function DatePicker({ value, onChange }: DatePickerProps) {
  const today = getTodayLocal();

  return (
    <div className="date-picker-row">
      <input
        type="date"
        value={value}
        onChange={e => onChange(e.target.value)}
        max={today}
      />
      <button className="today-btn" onClick={() => onChange(today)}>
        Today
      </button>
    </div>
  );
}
