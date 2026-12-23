import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePageTitle } from '../../app/usePageTitle';
import { listAllScores, listAttempts } from '../../data';
import { summarizeAttempts } from '../../domain/history';
import type { Attempt, Score } from '../../domain/models';
import {
  buildCriterionTrends,
  buildErrorTagCounts,
  buildWeeklyAttemptCounts,
  DEFAULT_PROGRESS_WEEKS,
  type CriterionTrends,
  type WeeklyAttemptCount,
} from '../../domain/progress';
import { APP_ESTIMATE_LABEL, formatBand } from '../../domain/scoring';
import { formatDateTime, formatShortDate } from '../../ui/format';
import { useAsyncData } from '../../ui/useAsyncData';

interface ProgressData {
  attempts: Attempt[];
  scores: Score[];
}

export function ProgressPage() {
  usePageTitle('Progress');

  const loader = useCallback(async (): Promise<ProgressData> => {
    const [attempts, scores] = await Promise.all([
      listAttempts(),
      listAllScores(),
    ]);
    return { attempts, scores };
  }, []);
  const { state, reload } = useAsyncData(loader);

  return (
    <div className="page-stack">
      <section className="page-header">
        <div className="page-header__text">
          <p className="eyebrow">Progress</p>
          <h1>Progress</h1>
          <p className="lead">
            See how often you write and how your self-assessed bands move over
            time. Overall bands are an app estimate, not an official IELTS score.
          </p>
        </div>
        <Link className="button button--secondary" to="/history">
          Go to history
        </Link>
      </section>

      {state.status === 'loading' && (
        <p className="empty-state" role="status">
          Loading progress…
        </p>
      )}

      {state.status === 'error' && (
        <section className="error-panel" role="alert">
          <h2>Could not load your progress</h2>
          <p>{state.message}</p>
          <div>
            <button type="button" className="button button--primary" onClick={reload}>
              Try again
            </button>
          </div>
        </section>
      )}

      {state.status === 'ready' && (
        <ProgressContent
          attempts={state.data.attempts}
          scores={state.data.scores}
        />
      )}
    </div>
  );
}

interface ProgressContentProps {
  attempts: Attempt[];
  scores: Score[];
}

function ProgressContent({ attempts, scores }: ProgressContentProps) {
  const [now] = useState(() => Date.now());

  const submittedAttempts = useMemo(
    () => attempts.filter((attempt) => attempt.status === 'submitted'),
    [attempts],
  );
  const weekly = useMemo(
    () => buildWeeklyAttemptCounts(attempts, now, DEFAULT_PROGRESS_WEEKS),
    [attempts, now],
  );
  const trends = useMemo(
    () => buildCriterionTrends(attempts, scores),
    [attempts, scores],
  );
  const tagCounts = useMemo(() => {
    const latestScores = summarizeAttempts(attempts, scores)
      .filter(
        (summary) =>
          summary.attempt.status === 'submitted' &&
          summary.latestScore !== undefined,
      )
      .flatMap((summary) =>
        summary.latestScore ? [summary.latestScore] : [],
      );
    return buildErrorTagCounts(latestScores);
  }, [attempts, scores]);

  if (submittedAttempts.length === 0) {
    return (
      <section className="empty-state card" aria-labelledby="progress-empty-heading">
        <h2 id="progress-empty-heading">No progress yet</h2>
        <p>
          Submit your first timed attempt and score it against a rubric. Weekly
          activity and band trends will appear here.
        </p>
        <div>
          <Link className="button button--primary" to="/questions">
            Start an attempt
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="progress-sections">
      <section className="card progress-section" aria-labelledby="weekly-heading">
        <div className="progress-section__header">
          <h2 id="weekly-heading">Attempts per week</h2>
          <p className="muted-text">
            Submitted attempts over the last {DEFAULT_PROGRESS_WEEKS} weeks,
            grouped by the week starting on Monday.
          </p>
        </div>
        <WeeklyChart weeks={weekly} />
      </section>

      <section className="card progress-section" aria-labelledby="trends-heading">
        <div className="progress-section__header">
          <h2 id="trends-heading">Band trend per criterion</h2>
          <p className="muted-text">
            The latest score of each submitted attempt, by criterion. Hover a
            point or read the table for exact values.
          </p>
        </div>
        {trends.series.length === 0 ? (
          <div className="empty-state progress-empty">
            <h3>No scores yet</h3>
            <p>
              Score a submitted attempt to see band trends for each criterion.
            </p>
            <div>
              <Link className="button button--secondary" to="/history">
                Go to history
              </Link>
            </div>
          </div>
        ) : (
          <CriterionChart trends={trends} />
        )}
      </section>

      <section className="card progress-section" aria-labelledby="tags-heading">
        <div className="progress-section__header">
          <h2 id="tags-heading">Most frequent error tags</h2>
          <p className="muted-text">
            From the latest score of each submitted attempt.
          </p>
        </div>
        {tagCounts.length === 0 ? (
          <div className="empty-state progress-empty">
            <h3>No error tags yet</h3>
            <p>
              Add error tags such as “article” or “cohesion” when you score an
              attempt to see which problems come up most.
            </p>
          </div>
        ) : (
          <ul className="tag-stats">
            {tagCounts.map((item) => {
              const maxCount = tagCounts[0]?.count ?? 1;
              const width = Math.max(8, Math.round((item.count / maxCount) * 100));
              return (
                <li key={item.tag} className="tag-stat">
                  <span className="tag-stat__label">{item.tag}</span>
                  <span className="tag-stat__track" aria-hidden="true">
                    <span
                      className="tag-stat__bar"
                      style={{ width: `${width}%` }}
                    />
                  </span>
                  <span className="tag-stat__count">
                    {item.count} {item.count === 1 ? 'time' : 'times'}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function WeeklyChart({ weeks }: { weeks: WeeklyAttemptCount[] }) {
  const maxCount = Math.max(1, ...weeks.map((week) => week.count));

  return (
    <ol className="week-chart" aria-label="Submitted attempts per week">
      {weeks.map((week) => {
        const heightPercent =
          week.count === 0 ? 0 : Math.max(6, (week.count / maxCount) * 100);
        const label = `Week of ${formatShortDate(week.weekStart)}: ${week.count} ${
          week.count === 1 ? 'attempt' : 'attempts'
        }`;
        return (
          <li key={week.weekStart} className="week-column" aria-label={label}>
            <span className="week-column__count" aria-hidden="true">
              {week.count}
            </span>
            <span className="week-column__track" aria-hidden="true">
              <span
                className="week-column__bar"
                style={{ height: `${heightPercent}%` }}
              />
            </span>
            <span className="week-column__label" aria-hidden="true">
              {formatShortDate(week.weekStart)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const CHART_WIDTH = 680;
const CHART_HEIGHT = 260;
const CHART_PADDING = { left: 42, right: 18, top: 18, bottom: 38 };

function CriterionChart({ trends }: { trends: CriterionTrends }) {
  const plotWidth = CHART_WIDTH - CHART_PADDING.left - CHART_PADDING.right;
  const plotHeight = CHART_HEIGHT - CHART_PADDING.top - CHART_PADDING.bottom;
  const scaleMax = Math.max(1, trends.scaleMax);

  const attemptOrder = useMemo(() => {
    const seen = new Map<string, { attemptId: string; timestamp: number }>();
    for (const series of trends.series) {
      for (const point of series.points) {
        if (!seen.has(point.attemptId)) {
          seen.set(point.attemptId, {
            attemptId: point.attemptId,
            timestamp: point.timestamp,
          });
        }
      }
    }
    return [...seen.values()].sort((a, b) => a.timestamp - b.timestamp);
  }, [trends.series]);

  const xForAttempt = (attemptId: string): number => {
    const index = attemptOrder.findIndex((item) => item.attemptId === attemptId);
    if (attemptOrder.length <= 1 || index < 0) {
      return CHART_PADDING.left + plotWidth / 2;
    }
    return CHART_PADDING.left + (index / (attemptOrder.length - 1)) * plotWidth;
  };
  const yForBand = (band: number): number => {
    const clamped = Math.min(scaleMax, Math.max(0, band));
    return CHART_PADDING.top + (1 - clamped / scaleMax) * plotHeight;
  };

  const yTicks = [0, scaleMax / 2, scaleMax];
  const bandByAttemptAndSeries = new Map<string, Map<string, number>>();
  for (const series of trends.series) {
    const map = new Map<string, number>();
    for (const point of series.points) {
      map.set(point.attemptId, point.band);
    }
    bandByAttemptAndSeries.set(series.criterionName, map);
  }

  return (
    <div className="trend-chart-wrap">
      <div className="table-scroll">
        <svg
          className="trend-chart"
          viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
          role="img"
          aria-label={`Band trend per criterion across ${trends.scoredAttempts} scored ${
            trends.scoredAttempts === 1 ? 'attempt' : 'attempts'
          }, on a scale from 0 to ${scaleMax}.`}
        >
          {yTicks.map((tick) => {
            const y = yForBand(tick);
            return (
              <g key={tick}>
                <line
                  x1={CHART_PADDING.left}
                  y1={y}
                  x2={CHART_WIDTH - CHART_PADDING.right}
                  y2={y}
                  className="trend-chart__grid"
                />
                <text
                  x={CHART_PADDING.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="trend-chart__axis-label"
                >
                  {formatBand(tick)}
                </text>
              </g>
            );
          })}

          {attemptOrder.map((item, index) => (
            <text
              key={item.attemptId}
              x={xForAttempt(item.attemptId)}
              y={CHART_HEIGHT - 12}
              textAnchor="middle"
              className="trend-chart__axis-label"
            >
              #{index + 1}
            </text>
          ))}

          {trends.series.map((series, seriesIndex) => {
            const colourIndex = seriesIndex % 6;
            const points = series.points.map((point) => ({
              x: xForAttempt(point.attemptId),
              y: yForBand(point.band),
              point,
            }));
            return (
              <g key={series.criterionName} className={`trend-series trend-series--${colourIndex}`}>
                {points.length > 1 && (
                  <polyline
                    fill="none"
                    points={points.map((item) => `${item.x},${item.y}`).join(' ')}
                    className="trend-series__line"
                  />
                )}
                {points.map((item) => (
                  <circle
                    key={item.point.attemptId}
                    cx={item.x}
                    cy={item.y}
                    r={4.5}
                    className="trend-series__point"
                  >
                    <title>
                      {`${series.criterionName}: ${formatBand(item.point.band)} (${formatDateTime(
                        item.point.timestamp,
                      )})`}
                    </title>
                  </circle>
                ))}
              </g>
            );
          })}
        </svg>
      </div>

      <ul className="chart-legend" aria-label="Criteria legend">
        {trends.series.map((series, index) => (
          <li key={series.criterionName} className="chart-legend__item">
            <span
              className={`legend-swatch trend-series--${index % 6}`}
              aria-hidden="true"
            />
            <span>
              {series.criterionName}{' '}
              <span className="muted-text">
                — latest {formatBand(series.latestBand)}
              </span>
            </span>
          </li>
        ))}
      </ul>

      <div className="table-scroll">
        <table className="progress-table">
          <caption>
            Latest band per criterion from each scored attempt (scale 0.0 to{' '}
            {formatBand(scaleMax)}; {APP_ESTIMATE_LABEL})
          </caption>
          <thead>
            <tr>
              <th scope="col">Attempt</th>
              <th scope="col">Submitted</th>
              {trends.series.map((series) => (
                <th key={series.criterionName} scope="col">
                  {series.criterionName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {attemptOrder.map((item, index) => (
              <tr key={item.attemptId}>
                <th scope="row">#{index + 1}</th>
                <td>{formatShortDate(item.timestamp)}</td>
                {trends.series.map((series) => {
                  const band = bandByAttemptAndSeries
                    .get(series.criterionName)
                    ?.get(item.attemptId);
                  return (
                    <td key={series.criterionName}>
                      {band !== undefined ? formatBand(band) : '—'}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
