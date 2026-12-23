import type { Attempt, Score } from './models';
import { normalizeSearchText } from './questions';

export type ScoreStatusFilter = 'all' | 'scored' | 'unscored';

export interface AttemptFilters {
  query?: string;
  /** Writing type id captured in the attempt snapshot; null means every type. */
  typeId?: string | null;
  scoreStatus?: ScoreStatusFilter;
}

export interface AttemptScoreSummary {
  attempt: Attempt;
  /** Oldest first, matching the append-only score order. */
  scores: Score[];
  latestScore: Score | undefined;
}

export interface HistoryTypeOption {
  id: string;
  name: string;
}

/** Pairs every attempt with its scores, oldest first, and finds the latest. */
export function summarizeAttempts(
  attempts: readonly Attempt[],
  scores: readonly Score[],
): AttemptScoreSummary[] {
  const scoresByAttempt = new Map<string, Score[]>();
  for (const score of scores) {
    const list = scoresByAttempt.get(score.attemptId);
    if (list) {
      list.push(score);
    } else {
      scoresByAttempt.set(score.attemptId, [score]);
    }
  }

  return attempts.map((attempt) => {
    const attemptScores = [...(scoresByAttempt.get(attempt.id) ?? [])].sort(
      (a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id),
    );
    return {
      attempt,
      scores: attemptScores,
      latestScore: attemptScores[attemptScores.length - 1],
    };
  });
}

/**
 * History lists submitted attempts only. Search tokens must all appear in the
 * frozen question title, prompt or tags; results combine with the writing-type
 * and scored/unscored filters.
 */
export function filterAttemptSummaries(
  summaries: readonly AttemptScoreSummary[],
  filters: AttemptFilters = {},
): AttemptScoreSummary[] {
  const tokens = normalizeSearchText(filters.query ?? '')
    .split(/\s+/u)
    .filter(Boolean);
  const typeId = filters.typeId ?? null;
  const scoreStatus = filters.scoreStatus ?? 'all';

  return summaries.filter(({ attempt, latestScore }) => {
    if (attempt.status !== 'submitted') {
      return false;
    }
    if (typeId !== null && typeId !== '' && attempt.typeSnapshot.id !== typeId) {
      return false;
    }
    if (scoreStatus === 'scored' && latestScore === undefined) {
      return false;
    }
    if (scoreStatus === 'unscored' && latestScore !== undefined) {
      return false;
    }
    if (tokens.length === 0) {
      return true;
    }
    const haystack = normalizeSearchText(
      [
        attempt.questionSnapshot.title,
        attempt.questionSnapshot.prompt,
        ...attempt.questionSnapshot.tags,
      ].join(' '),
    );
    return tokens.every((token) => haystack.includes(token));
  });
}

/** Unique writing types present in submitted attempts, sorted by name. */
export function historyTypeOptions(
  summaries: readonly AttemptScoreSummary[],
): HistoryTypeOption[] {
  const options = new Map<string, string>();
  for (const { attempt } of summaries) {
    if (attempt.status !== 'submitted') {
      continue;
    }
    const id = attempt.typeSnapshot.id;
    if (!options.has(id)) {
      options.set(id, attempt.typeSnapshot.name);
    }
  }
  return [...options.entries()]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export interface ComparisonRow {
  criterion: string;
  bandA: number | null;
  bandB: number | null;
}

export interface AttemptComparison {
  a: AttemptScoreSummary;
  b: AttemptScoreSummary;
  rows: ComparisonRow[];
}

/**
 * Side-by-side rubric comparison of the latest score of two attempts, matched
 * by criterion name so attempts scored with different rubric versions can be
 * compared.
 */
export function compareAttempts(
  a: AttemptScoreSummary,
  b: AttemptScoreSummary,
): AttemptComparison {
  const rows: ComparisonRow[] = [];

  const addScore = (score: Score | undefined, side: 'a' | 'b') => {
    if (!score) {
      return;
    }
    for (const criterion of score.rubricSnapshot.criteria) {
      let row = rows.find((item) => item.criterion === criterion.name);
      if (!row) {
        row = { criterion: criterion.name, bandA: null, bandB: null };
        rows.push(row);
      }
      const band = score.values[criterion.id] ?? null;
      if (side === 'a') {
        row.bandA = band;
      } else {
        row.bandB = band;
      }
    }
  };

  addScore(a.latestScore, 'a');
  addScore(b.latestScore, 'b');
  return { a, b, rows };
}
