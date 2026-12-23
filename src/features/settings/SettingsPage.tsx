import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { usePageTitle } from '../../app/usePageTitle';
import { ThemeToggle } from '../../app/ThemeToggle';
import { listRubrics, listWritingTypes } from '../../data';
import type { Rubric, WritingType } from '../../domain/models';
import { RubricsSection } from './RubricsSection';
import { WritingTypesSection } from './WritingTypesSection';

// Backup pulls in the JSON validation library, so it loads only on Settings.
const BackupSection = lazy(async () => {
  const module = await import('./BackupSection');
  return { default: module.BackupSection };
});

interface SettingsMeta {
  writingTypes: WritingType[];
  rubrics: Rubric[];
}

export function SettingsPage() {
  usePageTitle('Settings');

  const [meta, setMeta] = useState<SettingsMeta | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [settingsKey, setSettingsKey] = useState(0);

  const fetchMeta = useCallback(async (): Promise<SettingsMeta> => {
    const [writingTypes, rubrics] = await Promise.all([
      listWritingTypes(),
      listRubrics(),
    ]);
    return { writingTypes, rubrics };
  }, []);

  const refreshMeta = useCallback(async () => {
    try {
      const fresh = await fetchMeta();
      setMeta(fresh);
      setLoadError(null);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Could not refresh settings data.',
      );
    }
  }, [fetchMeta]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const fresh = await fetchMeta();
        if (!cancelled) {
          setMeta(fresh);
          setLoadError(null);
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Could not load settings data.',
          );
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [fetchMeta]);

  const handleDataReplaced = useCallback(async () => {
    const fresh = await fetchMeta();
    setMeta(fresh);
    setLoadError(null);
    setSettingsKey((key) => key + 1);
  }, [fetchMeta]);

  return (
    <div className="page-stack">
      <section className="page-header">
        <div className="page-header__text">
          <p className="eyebrow">Settings</p>
          <h1>Settings</h1>
          <p className="lead">
            Writing types, rubrics, appearance and backups. Everything is kept
            in this browser.
          </p>
        </div>
      </section>

      <section className="card panel settings-section" aria-labelledby="appearance-heading">
        <div className="section-heading">
          <div>
            <h2 id="appearance-heading">Appearance</h2>
            <p className="muted-text">
              Light, Dark or follow your system. The header has the same
              selector.
            </p>
          </div>
        </div>
        <div className="settings-theme">
          <ThemeToggle />
        </div>
      </section>

      {meta === null && loadError === null && (
        <p className="empty-state" role="status">
          Loading settings…
        </p>
      )}

      {meta === null && loadError !== null && (
        <section className="error-panel" role="alert">
          <h2>Could not load settings</h2>
          <p>{loadError}</p>
          <div>
            <button
              type="button"
              className="button button--primary"
              onClick={() => void refreshMeta()}
            >
              Try again
            </button>
          </div>
        </section>
      )}

      {meta !== null && (
        <>
          {loadError !== null && (
            <p className="form-error" role="alert">
              {loadError}
            </p>
          )}
          <WritingTypesSection
            key={`types-${settingsKey}`}
            initialTypes={meta.writingTypes}
            rubrics={meta.rubrics}
            onChanged={refreshMeta}
          />
          <RubricsSection
            key={`rubrics-${settingsKey}`}
            initialRubrics={meta.rubrics}
            writingTypes={meta.writingTypes}
            onChanged={refreshMeta}
          />
          <Suspense
            fallback={
              <p className="empty-state" role="status">
                Loading backup options…
              </p>
            }
          >
            <BackupSection onDataReplaced={handleDataReplaced} />
          </Suspense>
        </>
      )}
    </div>
  );
}
