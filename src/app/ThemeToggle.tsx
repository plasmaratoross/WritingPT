import { useId } from 'react';
import {
  THEME_PREFERENCES,
  isThemePreference,
  type ThemePreference,
} from './theme';
import { useTheme } from './useTheme';

const THEME_LABELS: Record<ThemePreference, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};

export function ThemeToggle() {
  const selectId = useId();
  const { preference, setPreference } = useTheme();

  return (
    <div className="theme-toggle">
      <label htmlFor={selectId}>Theme</label>
      <select
        id={selectId}
        name="theme"
        value={preference}
        onChange={(event) => {
          const next = event.target.value;
          if (isThemePreference(next)) {
            setPreference(next);
          }
        }}
      >
        {THEME_PREFERENCES.map((option) => (
          <option key={option} value={option}>
            {THEME_LABELS[option]}
          </option>
        ))}
      </select>
    </div>
  );
}
