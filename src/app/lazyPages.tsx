import { lazy } from 'react';

// Heavier screens load on demand so the first visit stays light.
export const HistoryPage = lazy(async () => {
  const module = await import('../features/history/HistoryPage');
  return { default: module.HistoryPage };
});

export const ScorePage = lazy(async () => {
  const module = await import('../features/scoring/ScorePage');
  return { default: module.ScorePage };
});

export const ProgressPage = lazy(async () => {
  const module = await import('../features/progress/ProgressPage');
  return { default: module.ProgressPage };
});

export const SettingsPage = lazy(async () => {
  const module = await import('../features/settings/SettingsPage');
  return { default: module.SettingsPage };
});
