import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { usePageTitle } from '../../app/usePageTitle';
import { createAttempt, listAllScores, listAttempts } from '../../data';
import { buildRewriteStart } from '../../domain/attempts';
import {
  compareAttempts,
  filterAttemptSummaries,
  historyTypeOptions,
  summarizeAttempts,
  type AttemptScoreSummary,
  type ScoreStatusFilter,
} from '../../domain/history';
import type { Score, Attempt } from '../../domain/models';
import { APP_ESTIMATE_LABEL, formatBand } from '../../domain/scoring';
import { formatDateTime } from '../../ui/format';
import { useAsyncData } from '../../ui/useAsyncData';
import {
  AttemptOptionsForm,
  type AttemptOptions,
} from '../writing/AttemptOptionsForm';

interface HistoryData {
  attempts: Attempt[];
  scores: Score[];
}

export function HistoryPage() {
  usePageTitle('History');
  const navigate = useNavigate();

  const loader = useCallback(async (): Promise<HistoryData> => {
    const [attempts, scores] = await Promise.all([
      listAttempts(),
      listAllScores(),
    ]);
    return { attempts, scores };
  }, []);
  const { state, reload } = useAsyncData(loader);

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [scoreFilter, setScoreFilter] = useState<ScoreStatusFilter>('all');
  const [rewriteTarget, setRewriteTarget] = useState<AttemptScoreSummary | null>(
    null,
  );
  const [compareIds, setCompareIds] = useState<string[]>([]);

  const allSummaries = useMemo(() => {
    if (state.status !== 'ready') {
      return [];
    }
    return summarizeAttempts(state.data.attempts, state.data.scores).sort(
      (a, b) =>
        (b.attempt.submittedAt ?? b.attempt.startedAt) -
        (a.attempt.submittedAt ?? a.attempt.startedAt),
    );
  }, [state]);

  const typeOptions = useMemo(
    () => historyTypeOptions(allSummaries),
    [allSummaries],
  );
  const filtered = useMemo(
    () =>
      filterAttemptSummaries(allSummaries, {
        query,
        typeId: typeFilter === '' ? null : typeFilter,
        scoreStatus: scoreFilter,
      }),
    [allSummaries, query, typeFilter, scoreFilter],
  );
  const submittedCount = useMemo(
    () =>
      filterAttemptSummaries(allSummaries, {}).length,
    [allSummaries],
  );
  const isFiltering =
    query.trim() !== '' || typeFilter !== '' || scoreFilter !== 'all';

  const clearFilters = () => {
    setQuery('');
    setTypeFilter('');
    setScoreFilter('all');
  };

  const firstSelected = useMemo(
    () => allSummaries.find((item) => item.attempt.id === compareIds[0]),
    [allSummaries, compareIds],
  );

  const toggleCompare = (summary: AttemptScoreSummary) => {
    const id = summary.attempt.id;
    setCompareIds((current) => {
      if (current.includes(id)) {
        return current.filter((item) => item !== id);
      }
      if (current.length >= 2) {
        return current;
      }
      const first = allSummaries.find((item) => item.attempt.id === current[0]);
      if (first && first.attempt.questionId !== summary.attempt.questionId) {
        return current;
      }
      return [...current, id];
    });
  };

  const comparison = useMemo(() => {
    if (compareIds.length !== 2) {
      return null;
    }
    const a = allSummaries.find((item) => item.attempt.id === compareIds[0]);
    const b = allSummaries.find((item) => item.attempt.id === compareIds[1]);
    return a && b ? compareAttempts(a, b) : null;
  }, [allSummaries, compareIds]);

  const handleStartRewrite = async (options: AttemptOptions) => {
    if (!rewriteTarget) {
      return;
    }
    const start = buildRewriteStart(rewriteTarget.attempt, {
      mode: options.mode,
      timer: options.timer,
      minutes: options.minutes,
      now: Date.now(),
    });
    const created = await createAttempt(start);
    navigate(`/write/${created.id}`);
  };

  const headingId = 'rewrite-heading';

  return (
    <div className="page-stack">
      <section className="page-header">
        <div className="page-header__text">
          <p className="eyebrow">History</p>
          <h1>History</h1>
          <p className="lead">
            Every submitted attempt, with all of its scores. Re-score an old
            attempt, compare two drafts of the same question, or start a rewrite.
          </p>
        </div>
        <Link className="button button--secondary" to="/questions">
          Go to question bank
        </Link>
      </section>

      {rewriteTarget !== null && (
        <section className="card panel start-panel" aria-labelledby={headingId}>
          <div className="panel__header">
            <p className="eyebrow">Rewrite</p>
            <h2 id={headingId}>Start a rewrite</h2>
            <p className="muted-text">{rewriteTarget.attempt.questionSnapshot.title}</p>
            <p className="muted-text">
              The new attempt is linked to this one and keeps the same question
              and writing type, even if they were edited since.
            </p>
          </div>
          <AttemptOptionsForm
            key={rewriteTarget.attempt.id}
            meta={{
              typeId: rewriteTarget.attempt.typeSnapshot.id,
              typeName: rewriteTarget.attempt.typeSnapshot.name,
              defaultMinutes: rewriteTarget.attempt.typeSnapshot.defaultMinutes,
            }}
            submitLabel="Start rewrite"
            submittingLabel="Starting…"
            onSubmit={handleStartRewrite}
            onCancel={() => setRewriteTarget(null)}
          />
        </section>
      )}

      {state.status === 'loading' && (
        <p className="empty-state" role="status">
          Loading attempts…
        </p>
      )}

      {state.status === 'error' && (
        <section className="error-panel" role="alert">
          <h2>Could not load your history</h2>
          <p>{state.message}</p>
          <div>
            <button type="button" className="button button--primary" onClick={reload}>
              Try again
            </button>
          </div>
        </section>
      )}

      {state.status === 'ready' && submittedCount === 0 && (
        <section className="empty-state card" aria-labelledby="history-empty-heading">
          <h2 id="history-empty-heading">No submitted attempts yet</h2>
          <p>
            Write and submit an attempt to see it here. Drafts stay on the Home
            screen until you submit them.
          </p>
          <div>
            <Link className="button button--primary" to="/questions">
              Start an attempt
            </Link>
          </div>
        </section>
      )}

      {state.status === 'ready' && submittedCount > 0 && (
        <>
          <div className="toolbar" role="search" aria-label="Filter history">
            <div className="field field--inline">
              <label htmlFor="history-search">Search attempts</label>
              <input
                id="history-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Question title, prompt or tag"
              />
            </div>
            <div className="field field--inline">
              <label htmlFor="history-type">Writing type</label>
              <select
                id="history-type"
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value)}
              >
                <option value="">All types</option>
                {typeOptions.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field field--inline field--narrow">
              <label htmlFor="history-score-status">Score status</label>
              <select
                id="history-score-status"
                value={scoreFilter}
                onChange={(event) =>
                  setScoreFilter(event.target.value as ScoreStatusFilter)
                }
              >
                <option value="all">All attempts</option>
                <option value="scored">Scored</option>
                <option value="unscored">Not scored</option>
              </select>
            </div>
            {isFiltering && (
              <button
                type="button"
                className="button button--ghost"
                onClick={clearFilters}
              >
                Clear filters
              </button>
            )}
            <p className="toolbar__count" aria-live="polite">
              {isFiltering
                ? `${filtered.length} of ${submittedCount} shown`
                : `${submittedCount} ${submittedCount === 1 ? 'attempt' : 'attempts'}`}
            </p>
          </div>

          {compareIds.length === 1 && (
            <p className="muted-text" role="status">
              Select one more attempt of the same question to compare them side
              by side.
            </p>
          )}

          {comparison !== null && (
            <section
              className="card compare-panel"
              aria-labelledby="compare-heading"
            >
              <div className="compare-panel__header">
                <div>
                  <p className="eyebrow">Comparison</p>
                  <h2 id="compare-heading">Side-by-side comparison</h2>
                  <p className="muted-text">
                    Latest score of each attempt, matched by criterion name.
                  </p>
                </div>
                <button
                  type="button"
                  className="button button--secondary button--small"
                  onClick={() => setCompareIds([])}
                >
                  Clear comparison
                </button>
              </div>

              <div className="table-scroll">
                <table className="compare-table">
                  <caption className="visually-hidden">
                    Comparison of two attempts of the same question
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Criterion</th>
                      <th scope="col">
                        {comparison.a.attempt.submittedAt !== undefined
                          ? formatDateTime(comparison.a.attempt.submittedAt)
                          : 'Attempt A'}
                        <span className="compare-panel__overall">
                          {comparison.a.latestScore
                            ? `${formatBand(comparison.a.latestScore.overall)} ${APP_ESTIMATE_LABEL}`
                            : 'Not scored'}
                        </span>
                      </th>
                      <th scope="col">
                        {comparison.b.attempt.submittedAt !== undefined
                          ? formatDateTime(comparison.b.attempt.submittedAt)
                          : 'Attempt B'}
                        <span className="compare-panel__overall">
                          {comparison.b.latestScore
                            ? `${formatBand(comparison.b.latestScore.overall)} ${APP_ESTIMATE_LABEL}`
                            : 'Not scored'}
                        </span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {comparison.rows.length === 0 ? (
                      <tr>
                        <td colSpan={3}>
                          Score at least one of these attempts to compare bands.
                        </td>
                      </tr>
                    ) : (
                      comparison.rows.map((row) => (
                        <tr key={row.criterion}>
                          <th scope="row">{row.criterion}</th>
                          <td>
                            {row.bandA !== null ? formatBand(row.bandA) : '—'}
                          </td>
                          <td>
                            {row.bandB !== null ? formatBand(row.bandB) : '—'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {filtered.length === 0 ? (
            <section className="empty-state card" aria-labelledby="history-no-match-heading">
              <h2 id="history-no-match-heading">No attempts match your filters</h2>
              <p>Try a different search or clear the filters to see everything.</p>
              <div>
                <button
                  type="button"
                  className="button button--secondary"
                  onClick={clearFilters}
                >
                  Clear search and filters
                </button>
              </div>
            </section>
          ) : (
            <ul className="history-list">
              {filtered.map((summary) => {
                const { attempt, scores, latestScore } = summary;
                const checked = compareIds.includes(attempt.id);
                const differentQuestion =
                  firstSelected !== undefined &&
                  firstSelected.attempt.questionId !== attempt.questionId;
                const compareDisabled =
                  !checked && (compareIds.length >= 2 || differentQuestion);
                const submittedLabel = formatDateTime(
                  attempt.submittedAt ?? attempt.startedAt,
                );
                const unitLabel =
                  attempt.typeSnapshot.countUnit === 'words'
                    ? 'words'
                    : 'characters';
                return (
                  <li key={attempt.id} className="card history-card">
                    <div className="history-card__main">
                      <div className="history-card__meta">
                        <span className="badge">{attempt.typeSnapshot.name}</span>
                        <span
                          className={
                            attempt.mode === 'exam'
                              ? 'badge badge--exam'
                              : 'badge badge--muted'
                          }
                        >
                          {attempt.mode === 'exam' ? 'Exam' : 'Practice'}
                        </span>
                        {attempt.parentAttemptId !== undefined && (
                          <span className="badge badge--muted">Rewrite</span>
                        )}
                        <span className="muted-text">Submitted {submittedLabel}</span>
                        <span className="muted-text">
                          {attempt.count} {unitLabel}
                        </span>
                      </div>
                      <h3 className="history-card__title">
                        {attempt.questionSnapshot.title}
                      </h3>
                      <div className="history-card__scores">
                        {latestScore ? (
                          <span className="history-card__latest">
                            <strong>{formatBand(latestScore.overall)}</strong>{' '}
                            <span className="muted-text">{APP_ESTIMATE_LABEL}</span>
                          </span>
                        ) : (
                          <span className="muted-text">Not scored yet</span>
                        )}
                        <span className="muted-text">
                          {scores.length}{' '}
                          {scores.length === 1 ? 'score' : 'scores'}
                        </span>
                        {attempt.parentAttemptId !== undefined && (
                          <span className="muted-text">Rewrite of an earlier attempt</span>
                        )}
                      </div>
                    </div>

                    <div className="history-card__actions">
                      <Link
                        className="button button--primary button--small"
                        to={`/score/${attempt.id}`}
                      >
                        {latestScore ? 'Score again' : 'Score attempt'}
                      </Link>
                      <Link
                        className="button button--secondary button--small"
                        to={`/write/${attempt.id}`}
                      >
                        View text
                      </Link>
                      <button
                        type="button"
                        className="button button--secondary button--small"
                        onClick={() => setRewriteTarget(summary)}
                      >
                        Rewrite
                      </button>
                      <label
                        className={
                          compareDisabled
                            ? 'compare-check compare-check--disabled'
                            : 'compare-check'
                        }
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={compareDisabled}
                          onChange={() => toggleCompare(summary)}
                          aria-label={`Compare ${attempt.questionSnapshot.title} from ${submittedLabel}`}
                        />
                        <span>Compare</span>
                      </label>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
