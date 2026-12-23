// Keep this key in sync with the pre-paint bootstrap in index.html.
export const THEME_STORAGE_KEY = 'writing-lab:theme';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_PREFERENCES: readonly ThemePreference[] = [
  'system',
  'light',
  'dark',
];

export const THEME_COLORS: Record<ResolvedTheme, string> = {
  light: '#f4f7fb',
  dark: '#0d1421',
};

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

/** Invalid or missing stored values fall back to following the system theme. */
export function parseThemePreference(raw: string | null): ThemePreference {
  return isThemePreference(raw) ? raw : 'system';
}

/** Pure decision of which concrete theme a preference resolves to. */
export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === 'system') {
    return systemPrefersDark ? 'dark' : 'light';
  }
  return preference;
}

export function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function loadThemePreference(): ThemePreference {
  if (typeof window === 'undefined') {
    return 'system';
  }
  try {
    return parseThemePreference(
      window.localStorage.getItem(THEME_STORAGE_KEY),
    );
  } catch {
    return 'system';
  }
}

export function saveThemePreference(preference: ThemePreference): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Storage can be blocked (for example in private mode); the choice still
    // applies for the current session.
  }
}

/** Applies the theme to the document and returns the concrete theme used. */
export function applyTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean = getSystemPrefersDark(),
): ResolvedTheme {
  const resolved = resolveTheme(preference, systemPrefersDark);
  if (typeof document !== 'undefined') {
    document.documentElement.dataset['theme'] = resolved;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta instanceof HTMLMetaElement) {
      meta.content = THEME_COLORS[resolved];
    }
  }
  return resolved;
}
