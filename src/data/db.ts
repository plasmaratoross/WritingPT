import Dexie, { type Table } from 'dexie';
import type {
  Attempt,
  Question,
  Rubric,
  Score,
  WritingType,
} from '../domain/models';
import { BUILT_IN_RUBRICS, BUILT_IN_WRITING_TYPES } from '../domain/presets';

export const DATABASE_NAME = 'writing-lab';

/**
 * Dexie schema. Every schema change must add a new `version(n)` upgrade that
 * keeps existing user data.
 */
export class WritingLabDatabase extends Dexie {
  writingTypes!: Table<WritingType, string>;
  rubrics!: Table<Rubric, string>;
  questions!: Table<Question, string>;
  attempts!: Table<Attempt, string>;
  scores!: Table<Score, string>;

  constructor(name: string = DATABASE_NAME) {
    super(name);

    this.version(1).stores({
      writingTypes: 'id, name, rubricId',
      rubrics: 'id, name',
      questions: 'id, typeId, createdAt, updatedAt, *tags',
      attempts: 'id, questionId, parentAttemptId, status, startedAt, submittedAt',
      scores: 'id, attemptId, createdAt',
    });

    // Runs once when the database is first created: seed built-in presets.
    this.on('populate', (transaction) => {
      transaction
        .table('rubrics')
        .bulkAdd(BUILT_IN_RUBRICS.map((rubric) => ({ ...rubric })));
      transaction
        .table('writingTypes')
        .bulkAdd(BUILT_IN_WRITING_TYPES.map((type) => ({ ...type })));
    });
  }
}

export const db = new WritingLabDatabase();

/** Opens (and on first run seeds) the database. */
export async function openDatabase(
  database: WritingLabDatabase = db,
): Promise<void> {
  await database.open();
}
