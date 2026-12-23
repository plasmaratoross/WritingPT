import { useCallback, useEffect, useState } from 'react';
import {
  THEME_STORAGE_KEY,
  applyTheme,
  loadThemePreference,
  parseThemePreference,
  saveThemePreference,
  type ThemePreference,
} from './theme';

export interface ThemeControls {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
}

export function useTheme(): ThemeControls {
  const [preference, setPreferenceState] =
    useState<ThemePreference>(loadThemePreference);

  useEffect(() => {
    applyTheme(preference);
    if (preference !== 'system') {
      return;
    }

    const query = window.matchMedia('(prefers-color-scheme: dark)');
    const handleSystemChange = () => {
      applyTheme('system', query.matches);
    };
    query.addEventListener('change', handleSystemChange);
    return () => query.removeEventListener('change', handleSystemChange);
  }, [preference]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY) {
        setPreferenceState(parseThemePreference(event.newValue));
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const setPreference = useCallback((next: ThemePreference) => {
    saveThemePreference(next);
    setPreferenceState(next);
  }, []);

  return { preference, setPreference };
}
