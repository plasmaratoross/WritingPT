import { describe, expect, it } from 'vitest';
import {
  BACKUP_REMINDER_DAYS,
  DAY_MS,
  backupFileName,
  needsBackupReminder,
} from './backup';

describe('needsBackupReminder', () => {
  const now = 1_000_000_000_000;

  it('does not nag when there is no local data', () => {
    expect(needsBackupReminder(null, now, false)).toBe(false);
    expect(needsBackupReminder(now - 30 * DAY_MS, now, false)).toBe(false);
  });

  it('reminds when there is data and no backup has ever been made', () => {
    expect(needsBackupReminder(null, now, true)).toBe(true);
  });

  it('stays quiet for a backup younger than the reminder window', () => {
    expect(needsBackupReminder(now - DAY_MS, now, true)).toBe(false);
    expect(
      needsBackupReminder(now - (BACKUP_REMINDER_DAYS * DAY_MS - 1), now, true),
    ).toBe(false);
  });

  it('reminds when the backup is at least a week old', () => {
    expect(
      needsBackupReminder(now - BACKUP_REMINDER_DAYS * DAY_MS, now, true),
    ).toBe(true);
    expect(needsBackupReminder(now - 30 * DAY_MS, now, true)).toBe(true);
  });

  it('does not treat a future timestamp as stale', () => {
    expect(needsBackupReminder(now + DAY_MS, now, true)).toBe(false);
  });
});

describe('backupFileName', () => {
  it('builds a local-date JSON file name', () => {
    expect(backupFileName(new Date(2026, 0, 5, 12, 0).getTime())).toBe(
      'writing-lab-backup-2026-01-05.json',
    );
    expect(backupFileName(new Date(2026, 11, 31, 23, 59).getTime())).toBe(
      'writing-lab-backup-2026-12-31.json',
    );
  });
});
