import type { Score } from '../domain/models';
import { rubricOverall } from '../domain/scoring';
import { db, type WritingLabDatabase } from './db';
import { newId } from './ids';

export type NewScore = Omit<Score, 'id'> & { id?: string };

/** Oldest first, so the newest score for an attempt is the last one. */
export async function listScores(
  attemptId: string,
  database: WritingLabDatabase = db,
): Promise<Score[]> {
  return database.scores.where('attemptId').equals(attemptId).sortBy('createdAt');
}

/** All scores oldest first; used by history and progress screens. */
export async function listAllScores(
  database: WritingLabDatabase = db,
): Promise<Score[]> {
  return database.scores.orderBy('createdAt').toArray();
}

/**
 * Re-scoring always adds a new Score. There is no update function: existing
 * scores are never overwritten.
 */
export async function addScore(
  input: NewScore,
  database: WritingLabDatabase = db,
): Promise<Score> {
  const expectedOverall = rubricOverall(input.rubricSnapshot, input.values);
  if (Math.abs(expectedOverall - input.overall) > 1e-9) {
    throw new Error(
      `Overall score ${input.overall} does not match the rubric result ${expectedOverall}.`,
    );
  }

  const score: Score = { ...input, id: input.id ?? newId() };
  await database.scores.add(score);
  return score;
}
