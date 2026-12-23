import { summarizeAttempts } from './history';
import type { Attempt, Score, Timestamp } from './models';

export const DEFAULT_PROGRESS_WEEKS = 8;

/** Local Monday 00:00:00.000 of the week that contains `timestamp`. */
export function weekStart(timestamp: Timestamp): Timestamp {
  const date = new Date(timestamp);
  date.setHours(0, 0, 0, 0);
  const daysSinceMonday = (date.getDay() + 6) % 7;
  date.setDate(date.getDate() - daysSinceMonday);
  return date.getTime();
}

export interface WeeklyAttemptCount {
  /** Local Monday 00:00 of that week. */
  weekStart: Timestamp;
  count: number;
}

/**
 * Counts submitted attempts per week for the last `weeks` weeks, oldest first
 * and ending with the week that contains `now`. Weeks with no attempts are
 * included with count 0. Attempts without submittedAt fall back to startedAt.
 */
export function buildWeeklyAttemptCounts(
  attempts: readonly Attempt[],
  now: Timestamp,
  weeks: number = DEFAULT_PROGRESS_WEEKS,
): WeeklyAttemptCount[] {
  const totalWeeks = Number.isFinite(weeks) ? Math.max(1, Math.floor(weeks)) : 1;
  const currentStart = new Date(weekStart(now));
  const buckets: WeeklyAttemptCount[] = [];

  for (let index = totalWeeks - 1; index >= 0; index -= 1) {
    const day = new Date(currentStart);
    day.setDate(currentStart.getDate() - 7 * index);
    day.setHours(0, 0, 0, 0);
    buckets.push({ weekStart: day.getTime(), count: 0 });
  }

  const firstWeekStart = buckets[0]?.weekStart ?? weekStart(now);
  const currentWeekStart = buckets[buckets.length - 1]?.weekStart ?? weekStart(now);

  for (const attempt of attempts) {
    if (attempt.status !== 'submitted') {
      continue;
    }
    const at = attempt.submittedAt ?? attempt.startedAt;
    const start = weekStart(at);
    if (start < firstWeekStart || start > currentWeekStart) {
      continue;
    }
    const bucket = buckets.find((item) => item.weekStart === start);
    if (bucket) {
      bucket.count += 1;
    }
  }

  return buckets;
}

export interface CriterionTrendPoint {
  attemptId: string;
  /** Attempt submission time (or start time when submittedAt is missing). */
  timestamp: Timestamp;
  band: number;
}

export interface CriterionTrend {
  criterionName: string;
  /** Oldest attempt first. */
  points: CriterionTrendPoint[];
  latestBand: number;
}

export interface CriterionTrends {
  series: CriterionTrend[];
  /** Highest rubric scale maximum among the scores used, at least 1. */
  scaleMax: number;
  /** Number of submitted attempts that have at least one score. */
  scoredAttempts: number;
}

/**
 * Band trend per criterion from the latest score of each submitted attempt.
 * Old scores of the same attempt are kept in the database but superseded by
 * the newest score for trend purposes. Criteria are matched by name so rubric
 * edits and different task criteria can coexist.
 */
export function buildCriterionTrends(
  attempts: readonly Attempt[],
  scores: readonly Score[],
): CriterionTrends {
  const withScores = summarizeAttempts(attempts, scores)
    .filter(
      (summary) =>
        summary.attempt.status === 'submitted' &&
        summary.latestScore !== undefined,
    )
    .sort(
      (a, b) =>
        (a.attempt.submittedAt ?? a.attempt.startedAt) -
        (b.attempt.submittedAt ?? b.attempt.startedAt),
    );

  const pointsByName = new Map<string, CriterionTrendPoint[]>();
  let scaleMax = 1;

  for (const summary of withScores) {
    const score = summary.latestScore;
    if (!score) {
      continue;
    }
    scaleMax = Math.max(scaleMax, score.rubricSnapshot.scaleMax);
    const timestamp =
      summary.attempt.submittedAt ?? summary.attempt.startedAt;
    for (const criterion of score.rubricSnapshot.criteria) {
      const band = score.values[criterion.id];
      if (band === undefined) {
        continue;
      }
      const point: CriterionTrendPoint = {
        attemptId: summary.attempt.id,
        timestamp,
        band,
      };
      const points = pointsByName.get(criterion.name);
      if (points) {
        points.push(point);
      } else {
        pointsByName.set(criterion.name, [point]);
      }
    }
  }

  // Order the series like the newest score's rubric, then append any criteria
  // that only appear in older scores.
  const orderedNames: string[] = [];
  const newestScore =
    withScores.length > 0
      ? withScores[withScores.length - 1]?.latestScore
      : undefined;
  if (newestScore) {
    for (const criterion of newestScore.rubricSnapshot.criteria) {
      if (pointsByName.has(criterion.name) && !orderedNames.includes(criterion.name)) {
        orderedNames.push(criterion.name);
      }
    }
  }
  for (const name of pointsByName.keys()) {
    if (!orderedNames.includes(name)) {
      orderedNames.push(name);
    }
  }

  const series: CriterionTrend[] = orderedNames.flatMap((criterionName) => {
    const points = pointsByName.get(criterionName);
    if (!points || points.length === 0) {
      return [];
    }
    const last = points[points.length - 1];
    return [
      {
        criterionName,
        points,
        latestBand: last ? last.band : 0,
      },
    ];
  });

  return { series, scaleMax, scoredAttempts: withScores.length };
}

export interface ErrorTagCount {
  tag: string;
  count: number;
}

/** Most frequent error tags, highest count first, then alphabetically. */
export function buildErrorTagCounts(scores: readonly Score[]): ErrorTagCount[] {
  const counts = new Map<string, number>();
  for (const score of scores) {
    for (const tag of score.errorTags) {
      const normalized = tag.trim();
      if (normalized === '') {
        continue;
      }
      counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
}
