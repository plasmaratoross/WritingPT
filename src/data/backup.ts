import { z } from 'zod';
import type {
  Attempt,
  Question,
  Rubric,
  Score,
  Timestamp,
  WritingType,
} from '../domain/models';
import { BUILT_IN_RUBRICS, BUILT_IN_WRITING_TYPES } from '../domain/presets';
import { rubricOverall } from '../domain/scoring';
import { db, type WritingLabDatabase } from './db';

export const BACKUP_APP = 'writing-lab';
export const BACKUP_VERSION = 1;

const encodedImageSchema = z
  .object({
    type: z.string(),
    base64: z.string(),
  })
  .strict();

const roundingRuleSchema = z
  .object({
    mode: z.enum(['down', 'nearest']),
    step: z.number().positive(),
  })
  .strict();

const criterionSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    hints: z.array(z.string()),
  })
  .strict();

const rubricSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    criteria: z.array(criterionSchema).min(1),
    scaleMin: z.number(),
    scaleMax: z.number(),
    step: z.number().positive(),
    rounding: roundingRuleSchema,
  })
  .strict()
  .refine((rubric) => rubric.scaleMax > rubric.scaleMin, {
    message: 'Maximum band must be greater than minimum band.',
    path: ['scaleMax'],
  });

const writingTypeSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    defaultMinutes: z.number().positive(),
    minCount: z.number().int().nonnegative(),
    countUnit: z.enum(['words', 'characters']),
    rubricId: z.string().min(1),
  })
  .strict();

const questionSchema = z
  .object({
    id: z.string().min(1),
    typeId: z.string().min(1),
    title: z.string(),
    prompt: z.string(),
    image: encodedImageSchema.optional(),
    tags: z.array(z.string()),
    createdAt: z.number(),
    updatedAt: z.number(),
  })
  .strict();

const questionSnapshotSchema = z
  .object({
    title: z.string(),
    prompt: z.string(),
    image: encodedImageSchema.optional(),
    tags: z.array(z.string()),
  })
  .strict();

const attemptSchema = z
  .object({
    id: z.string().min(1),
    questionId: z.string().min(1),
    questionSnapshot: questionSnapshotSchema,
    typeSnapshot: writingTypeSchema,
    parentAttemptId: z.string().min(1).optional(),
    mode: z.enum(['practice', 'exam']),
    status: z.enum(['draft', 'submitted']),
    text: z.string(),
    notes: z.string(),
    count: z.number().nonnegative(),
    startedAt: z.number(),
    deadlineAt: z.number().optional(),
    pausedAt: z.number().optional(),
    submittedAt: z.number().optional(),
  })
  .strict();

const scoreSchema = z
  .object({
    id: z.string().min(1),
    attemptId: z.string().min(1),
    rubricSnapshot: rubricSchema,
    values: z.record(z.string(), z.number()),
    overall: z.number(),
    comments: z.record(z.string(), z.string()),
    errorTags: z.array(z.string()),
    createdAt: z.number(),
  })
  .strict();

export const backupFileSchema = z
  .object({
    app: z.literal(BACKUP_APP),
    version: z.literal(BACKUP_VERSION),
    exportedAt: z.number(),
    data: z
      .object({
        writingTypes: z.array(writingTypeSchema),
        rubrics: z.array(rubricSchema),
        questions: z.array(questionSchema),
        attempts: z.array(attemptSchema),
        scores: z.array(scoreSchema),
      })
      .strict(),
  })
  .strict();

export type BackupFile = z.infer<typeof backupFileSchema>;
type BackupQuestion = BackupFile['data']['questions'][number];
type BackupAttempt = BackupFile['data']['attempts'][number];
type BackupRubric = BackupFile['data']['rubrics'][number];
type BackupScore = BackupFile['data']['scores'][number];

export interface BackupSummary {
  exportedAt: Timestamp;
  writingTypes: number;
  rubrics: number;
  questions: number;
  attempts: number;
  scores: number;
}

interface EncodedImage {
  type: string;
  base64: string;
}

async function encodeImage(blob: Blob): Promise<EncodedImage> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const chunkSize = 0x8000;
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(offset, offset + chunkSize),
    );
  }
  return { type: blob.type, base64: btoa(binary) };
}

function decodeImage(image: EncodedImage): Blob {
  const binary = atob(image.base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: image.type });
}

function cloneRubric(rubric: BackupRubric): Rubric {
  return {
    id: rubric.id,
    name: rubric.name,
    criteria: rubric.criteria.map((criterion) => ({
      id: criterion.id,
      name: criterion.name,
      hints: [...criterion.hints],
    })),
    scaleMin: rubric.scaleMin,
    scaleMax: rubric.scaleMax,
    step: rubric.step,
    rounding: { mode: rubric.rounding.mode, step: rubric.rounding.step },
  };
}

/** Exports every table, encoding image Blobs as base64 inside the JSON. */
export async function exportBackup(
  database: WritingLabDatabase = db,
): Promise<BackupFile> {
  // Read everything in one transaction, then encode images after it closes:
  // Blob.arrayBuffer() is not a Dexie request and would let the transaction
  // commit early if awaited inside it.
  const snapshot = await database.transaction(
    'r',
    [
      database.writingTypes,
      database.rubrics,
      database.questions,
      database.attempts,
      database.scores,
    ],
    async () => {
      const [writingTypes, rubrics, questions, attempts, scores] =
        await Promise.all([
          database.writingTypes.toArray(),
          database.rubrics.toArray(),
          database.questions.toArray(),
          database.attempts.toArray(),
          database.scores.toArray(),
        ]);
      return { writingTypes, rubrics, questions, attempts, scores };
    },
  );

  const questionRecords: BackupQuestion[] = [];
  for (const question of snapshot.questions) {
    const { imageBlob, ...rest } = question;
    const record: BackupQuestion = { ...rest };
    if (imageBlob !== undefined) {
      record.image = await encodeImage(imageBlob);
    }
    questionRecords.push(record);
  }

  const attemptRecords: BackupAttempt[] = [];
  for (const attempt of snapshot.attempts) {
    const { questionSnapshot, ...rest } = attempt;
    const { imageBlob, ...snapshotRest } = questionSnapshot;
    const record: BackupAttempt = {
      ...rest,
      questionSnapshot: { ...snapshotRest },
    };
    if (imageBlob !== undefined) {
      record.questionSnapshot.image = await encodeImage(imageBlob);
    }
    attemptRecords.push(record);
  }

  const rubricRecords: BackupRubric[] = snapshot.rubrics.map((rubric) =>
    cloneRubric(rubric),
  );

  const writingTypeRecords: BackupFile['data']['writingTypes'] =
    snapshot.writingTypes.map((type) => ({
      id: type.id,
      name: type.name,
      defaultMinutes: type.defaultMinutes,
      minCount: type.minCount,
      countUnit: type.countUnit,
      rubricId: type.rubricId,
    }));

  const scoreRecords: BackupScore[] = snapshot.scores.map((score) => ({
    id: score.id,
    attemptId: score.attemptId,
    rubricSnapshot: cloneRubric(score.rubricSnapshot),
    values: { ...score.values },
    overall: score.overall,
    comments: { ...score.comments },
    errorTags: [...score.errorTags],
    createdAt: score.createdAt,
  }));

  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: Date.now(),
    data: {
      writingTypes: writingTypeRecords,
      rubrics: rubricRecords,
      questions: questionRecords,
      attempts: attemptRecords,
      scores: scoreRecords,
    },
  };
}

function hasDuplicateIds(items: ReadonlyArray<{ id: string }>): boolean {
  return new Set(items.map((item) => item.id)).size !== items.length;
}

/**
 * Validates raw parsed JSON (shape, references, score consistency) without
 * touching the database. Throws an Error with a readable message on failure.
 */
export function parseBackup(raw: unknown): {
  backup: BackupFile;
  summary: BackupSummary;
} {
  const result = backupFileSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues
      .slice(0, 3)
      .map(
        (issue) =>
          `${issue.path.length > 0 ? issue.path.join('.') : 'file'}: ${issue.message}`,
      )
      .join('; ');
    throw new Error(`That file is not a valid Writing Lab backup (${details}).`);
  }

  const backup = result.data;
  const problems: string[] = [];

  if (hasDuplicateIds(backup.data.rubrics)) {
    problems.push('duplicate rubric ids');
  }
  if (hasDuplicateIds(backup.data.writingTypes)) {
    problems.push('duplicate writing type ids');
  }
  if (hasDuplicateIds(backup.data.questions)) {
    problems.push('duplicate question ids');
  }
  if (hasDuplicateIds(backup.data.attempts)) {
    problems.push('duplicate attempt ids');
  }
  if (hasDuplicateIds(backup.data.scores)) {
    problems.push('duplicate score ids');
  }

  const rubricIds = new Set(backup.data.rubrics.map((rubric) => rubric.id));
  const typeIds = new Set(
    backup.data.writingTypes.map((type) => type.id),
  );
  const attemptIds = new Set(
    backup.data.attempts.map((attempt) => attempt.id),
  );

  for (const type of backup.data.writingTypes) {
    if (!rubricIds.has(type.rubricId)) {
      problems.push(
        `writing type "${type.name}" uses missing rubric "${type.rubricId}"`,
      );
    }
  }
  for (const question of backup.data.questions) {
    if (!typeIds.has(question.typeId)) {
      problems.push(
        `question "${question.title}" uses missing writing type "${question.typeId}"`,
      );
    }
  }
  for (const score of backup.data.scores) {
    if (!attemptIds.has(score.attemptId)) {
      problems.push(`score "${score.id}" refers to a missing attempt`);
      continue;
    }
    try {
      const expected = rubricOverall(score.rubricSnapshot, score.values);
      if (Math.abs(expected - score.overall) > 1e-9) {
        problems.push(`score "${score.id}" has an overall that does not match its rubric`);
      }
    } catch {
      problems.push(`score "${score.id}" does not fit its rubric snapshot`);
    }
  }

  if (problems.length > 0) {
    throw new Error(`This backup is inconsistent: ${problems.slice(0, 3).join('; ')}.`);
  }

  return {
    backup,
    summary: {
      exportedAt: backup.exportedAt,
      writingTypes: backup.data.writingTypes.length,
      rubrics: backup.data.rubrics.length,
      questions: backup.data.questions.length,
      attempts: backup.data.attempts.length,
      scores: backup.data.scores.length,
    },
  };
}

function toQuestion(record: BackupQuestion): Question {
  const { image, ...rest } = record;
  const question: Question = { ...rest };
  if (image !== undefined) {
    question.imageBlob = decodeImage(image);
  }
  return question;
}

function toAttempt(record: BackupAttempt): Attempt {
  const { questionSnapshot, ...rest } = record;
  const { image, ...snapshotRest } = questionSnapshot;
  const attempt: Attempt = {
    ...rest,
    typeSnapshot: { ...record.typeSnapshot },
    questionSnapshot: { ...snapshotRest },
  };
  if (image !== undefined) {
    attempt.questionSnapshot.imageBlob = decodeImage(image);
  }
  return attempt;
}

/**
 * Replaces everything in the database with a backup that came from
 * parseBackup. Runs in one transaction, so a failure leaves old data intact.
 */
export async function applyBackup(
  backup: BackupFile,
  database: WritingLabDatabase = db,
): Promise<void> {
  const rubrics = backup.data.rubrics.map(cloneRubric);
  const writingTypes: WritingType[] = backup.data.writingTypes.map((type) => ({
    ...type,
  }));
  const questions = backup.data.questions.map(toQuestion);
  const attempts = backup.data.attempts.map(toAttempt);
  const scores: Score[] = backup.data.scores.map((score) => ({
    ...score,
    rubricSnapshot: cloneRubric(score.rubricSnapshot),
    values: { ...score.values },
    comments: { ...score.comments },
    errorTags: [...score.errorTags],
  }));

  await database.transaction(
    'rw',
    [
      database.writingTypes,
      database.rubrics,
      database.questions,
      database.attempts,
      database.scores,
    ],
    async () => {
      await database.scores.clear();
      await database.attempts.clear();
      await database.questions.clear();
      await database.writingTypes.clear();
      await database.rubrics.clear();

      if (rubrics.length > 0) await database.rubrics.bulkAdd(rubrics);
      if (writingTypes.length > 0) await database.writingTypes.bulkAdd(writingTypes);
      if (questions.length > 0) await database.questions.bulkAdd(questions);
      if (attempts.length > 0) await database.attempts.bulkAdd(attempts);
      if (scores.length > 0) await database.scores.bulkAdd(scores);
    },
  );
}

/** Validates and then imports a backup, replacing all current data. */
export async function importBackup(
  raw: unknown,
  database: WritingLabDatabase = db,
): Promise<BackupSummary> {
  const { backup, summary } = parseBackup(raw);
  await applyBackup(backup, database);
  return summary;
}

/**
 * Deletes all questions, attempts, scores, writing types and rubrics, then
 * restores the built-in presets so the app is ready to use again.
 */
export async function wipeDatabase(
  database: WritingLabDatabase = db,
): Promise<void> {
  await database.transaction(
    'rw',
    [
      database.writingTypes,
      database.rubrics,
      database.questions,
      database.attempts,
      database.scores,
    ],
    async () => {
      await database.scores.clear();
      await database.attempts.clear();
      await database.questions.clear();
      await database.writingTypes.clear();
      await database.rubrics.clear();
      await database.rubrics.bulkAdd(
        BUILT_IN_RUBRICS.map((rubric) => cloneRubric(rubric)),
      );
      await database.writingTypes.bulkAdd(
        BUILT_IN_WRITING_TYPES.map((type) => ({ ...type })),
      );
    },
  );
}
