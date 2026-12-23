import type { Timestamp } from '../domain/models';

export const LAST_BACKUP_KEY = 'writing-lab:last-backup-at';

export function loadLastBackupAt(): Timestamp | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(LAST_BACKUP_KEY);
    if (raw === null || raw === '') {
      return null;
    }
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

export function saveLastBackupAt(timestamp: Timestamp): void {
  try {
    window.localStorage.setItem(LAST_BACKUP_KEY, String(timestamp));
  } catch {
    // Storage can be unavailable; the backup file itself is still valid.
  }
}
