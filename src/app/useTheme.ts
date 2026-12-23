import { useContext } from 'react';
import { ThemeContext, type ThemeControls } from './ThemeContext';

export type { ThemeControls };

export function useTheme(): ThemeControls {
  const context = useContext(ThemeContext);
  if (context === null) {
    throw new Error('useTheme must be used inside a ThemeProvider.');
  }
  return context;
}
