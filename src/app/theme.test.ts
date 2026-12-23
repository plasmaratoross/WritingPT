import { describe, expect, it } from 'vitest';
import {
  isThemePreference,
  parseThemePreference,
  resolveTheme,
} from './theme';
import { formatDocumentTitle } from './documentTitle';

describe('theme preference parsing', () => {
  it('accepts the three supported preferences', () => {
    expect(isThemePreference('system')).toBe(true);
    expect(isThemePreference('light')).toBe(true);
    expect(isThemePreference('dark')).toBe(true);
  });

  it('rejects anything else', () => {
    expect(isThemePreference('blue')).toBe(false);
    expect(isThemePreference(null)).toBe(false);
    expect(isThemePreference(undefined)).toBe(false);
    expect(isThemePreference('')).toBe(false);
  });

  it('parses stored values and falls back to system', () => {
    expect(parseThemePreference('light')).toBe('light');
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference('system')).toBe('system');
    expect(parseThemePreference(null)).toBe('system');
    expect(parseThemePreference('')).toBe('system');
    expect(parseThemePreference('sepia')).toBe('system');
  });
});

describe('resolveTheme', () => {
  it('follows the system when the preference is system', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });

  it('lets an explicit preference override the system', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('light', false)).toBe('light');
    expect(resolveTheme('dark', true)).toBe('dark');
  });
});

describe('formatDocumentTitle', () => {
  it('uses the app name alone for the home screen', () => {
    expect(formatDocumentTitle(null)).toBe('Writing Lab');
  });

  it('prefixes other screens', () => {
    expect(formatDocumentTitle('Questions')).toBe('Questions · Writing Lab');
  });
});
