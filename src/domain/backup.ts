import type { Timestamp } from './models';

export const BACKUP_REMINDER_DAYS = 7;
export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * True when there is local data worth protecting and the last backup is
 * missing or at least a week old. No reminder is shown when there is no data.
 */
export function needsBackupReminder(
  lastBackupAt: Timestamp | null,
  now: Timestamp,
  hasData: boolean,
): boolean {
  if (!hasData) {
    return false;
  }
  if (lastBackupAt === null) {
    return true;
  }
  return now - lastBackupAt >= BACKUP_REMINDER_DAYS * DAY_MS;
}

/** Local-date file name for an exported backup, for example writing-lab-backup-2026-01-05.json. */
export function backupFileName(timestamp: Timestamp): string {
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `writing-lab-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}
