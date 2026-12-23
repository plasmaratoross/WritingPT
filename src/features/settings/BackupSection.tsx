import { useId, useState, type ChangeEvent } from 'react';
import {
  applyBackup,
  exportBackup,
  parseBackup,
  wipeDatabase,
  type BackupFile,
  type BackupSummary,
} from '../../data/backup';
import { loadLastBackupAt, saveLastBackupAt } from '../../data/backupMeta';
import { backupFileName, needsBackupReminder } from '../../domain/backup';
import { formatDateTime } from '../../ui/format';
import { InlineConfirm } from '../../ui/InlineConfirm';

interface BackupSectionProps {
  /** Reloads presets/types/rubrics in Settings and remounts the sections. */
  onDataReplaced: () => Promise<void>;
}

interface PendingImport {
  fileName: string;
  backup: BackupFile;
  summary: BackupSummary;
}

export function BackupSection({ onDataReplaced }: BackupSectionProps) {
  const importInputId = useId();
  const [now] = useState(() => Date.now());
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(() =>
    loadLastBackupAt(),
  );
  const [busy, setBusy] = useState<'export' | 'import' | 'wipe' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<PendingImport | null>(null);
  const [confirmingWipe, setConfirmingWipe] = useState(false);

  const reminderNeeded = needsBackupReminder(lastBackupAt, now, true);

  const handleExport = async () => {
    setBusy('export');
    setError(null);
    setNotice(null);
    try {
      const file = await exportBackup();
      const json = JSON.stringify(file, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = backupFileName(file.exportedAt);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      saveLastBackupAt(file.exportedAt);
      setLastBackupAt(file.exportedAt);
      setNotice(
        `Backup exported: ${file.data.questions.length} questions, ${file.data.attempts.length} attempts, ${file.data.scores.length} scores, ${file.data.writingTypes.length} writing types, ${file.data.rubrics.length} rubrics. Keep the file somewhere safe.`,
      );
    } catch (exportError) {
      setError(
        exportError instanceof Error
          ? exportError.message
          : 'Could not export a backup. Please try again.',
      );
    } finally {
      setBusy(null);
    }
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    setError(null);
    setNotice(null);
    try {
      const text = await file.text();
      let raw: unknown;
      try {
        raw = JSON.parse(text);
      } catch {
        throw new Error('That file is not valid JSON.');
      }
      const { backup, summary } = parseBackup(raw);
      setConfirmingWipe(false);
      setPendingImport({ fileName: file.name, backup, summary });
    } catch (importError) {
      setPendingImport(null);
      setError(
        importError instanceof Error
          ? importError.message
          : 'Could not read that backup file.',
      );
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingImport) {
      return;
    }
    setBusy('import');
    setError(null);
    setNotice(null);
    try {
      await applyBackup(pendingImport.backup);
      await onDataReplaced();
      const { summary, fileName } = pendingImport;
      setPendingImport(null);
      setNotice(
        `Imported “${fileName}”: ${summary.questions} questions, ${summary.attempts} attempts, ${summary.scores} scores, ${summary.writingTypes} writing types and ${summary.rubrics} rubrics restored.`,
      );
    } catch (importError) {
      setError(
        importError instanceof Error
          ? importError.message
          : 'Could not import the backup. Your current data is unchanged.',
      );
    } finally {
      setBusy(null);
    }
  };

  const handleWipe = async () => {
    setBusy('wipe');
    setError(null);
    setNotice(null);
    try {
      await wipeDatabase();
      await onDataReplaced();
      setConfirmingWipe(false);
      setNotice(
        'All data cleared. Built-in writing types and rubrics are back.',
      );
    } catch (wipeError) {
      setError(
        wipeError instanceof Error
          ? wipeError.message
          : 'Could not clear your data. Please try again.',
      );
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="card panel settings-section" aria-labelledby="backup-heading">
      <div className="section-heading">
        <div>
          <h2 id="backup-heading">Backup</h2>
          <p className="muted-text">
            Your questions, images, writing types, rubrics, attempts and scores
            are stored only in this browser. Export a JSON backup regularly and
            before clearing browser data.
          </p>
        </div>
      </div>

      <div
        className={
          reminderNeeded
            ? 'backup-status backup-status--warning'
            : 'backup-status'
        }
      >
        <p>
          <strong>
            {lastBackupAt === null
              ? 'Last backup: never.'
              : `Last backup: ${formatDateTime(lastBackupAt)}.`}
          </strong>
        </p>
        <p className="muted-text">
          {reminderNeeded
            ? 'Clearing browser data would delete your questions, attempts and scores. Export a backup soon.'
            : 'Your backup is recent. Export again after adding new questions or attempts.'}
        </p>
      </div>

      {notice !== null && (
        <p className="status-message" role="status">
          {notice}
        </p>
      )}
      {error !== null && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {pendingImport !== null && (
        <InlineConfirm
          label="Confirm import backup"
          tone="danger"
          initialFocus="cancel"
          message={
            <>
              Import “{pendingImport.fileName}” from{' '}
              {formatDateTime(pendingImport.summary.exportedAt)}? It contains{' '}
              {pendingImport.summary.questions} questions,{' '}
              {pendingImport.summary.attempts} attempts,{' '}
              {pendingImport.summary.scores} scores,{' '}
              {pendingImport.summary.writingTypes} writing types and{' '}
              {pendingImport.summary.rubrics} rubrics. This replaces everything
              currently in this browser.
            </>
          }
          confirmLabel="Replace my data"
          busyLabel="Importing…"
          busy={busy === 'import'}
          onConfirm={() => void handleConfirmImport()}
          onCancel={() => setPendingImport(null)}
        />
      )}

      {confirmingWipe && (
        <InlineConfirm
          label="Confirm clear all data"
          tone="danger"
          initialFocus="cancel"
          message="Delete all questions, attempts, scores, writing types and rubrics from this browser? Built-in writing types and rubrics are restored. This cannot be undone — export a backup first."
          confirmLabel="Delete everything"
          busyLabel="Deleting…"
          busy={busy === 'wipe'}
          onConfirm={() => void handleWipe()}
          onCancel={() => setConfirmingWipe(false)}
        />
      )}

      <div className="backup-actions">
        <button
          type="button"
          className="button button--primary"
          onClick={() => void handleExport()}
          disabled={busy !== null}
        >
          {busy === 'export' ? 'Exporting…' : 'Export backup (.json)'}
        </button>

        <div className="field backup-import">
          <label htmlFor={importInputId}>Import a backup file</label>
          <input
            id={importInputId}
            className="file-input"
            type="file"
            accept="application/json,.json"
            onChange={(event) => void handleImportFile(event)}
            disabled={busy !== null}
          />
        </div>

        <button
          type="button"
          className="button button--ghost button--ghost-danger"
          onClick={() => {
            setError(null);
            setNotice(null);
            setPendingImport(null);
            setConfirmingWipe(true);
          }}
          disabled={busy !== null}
        >
          Clear all data
        </button>
      </div>
    </section>
  );
}
