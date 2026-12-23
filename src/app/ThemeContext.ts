import { createContext } from 'react';
import type { ThemePreference } from './theme';

export interface ThemeControls {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => void;
}

export const ThemeContext = createContext<ThemeControls | null>(null);
