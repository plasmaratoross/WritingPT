import type {
  Attempt,
  AttemptMode,
  QuestionSnapshot,
  Timestamp,
  TypeSnapshot,
} from '../domain/models';
import { db, type WritingLabDatabase } from './db';
import { newId } from './ids';

export interface NewAttempt {
  id?: string;
  questionId: string;
  questionSnapshot: QuestionSnapshot;
  typeSnapshot: TypeSnapshot;
  parentAttemptId?: string;
  mode: AttemptMode;
  startedAt: Timestamp;
  deadlineAt?: Timestamp;
  text?: string;
  notes?: string;
  count?: number;
}

/**
 * Fields that may change while an attempt is still a draft. Snapshots, mode,
 * questionId, status and submittedAt are deliberately not part of this patch.
 */
export interface DraftPatch {
  text?: string;
  notes?: string;
  count?: number;
  startedAt?: Timestamp;
  /** `null` removes the deadline (for example when switching to count-up). */
  deadlineAt?: Timestamp | null;
  /** `null` clears the pause (resume). */
  pausedAt?: Timestamp | null;
}

export async function listAttempts(
  database: WritingLabDatabase = db,
): Promise<Attempt[]> {
  return database.attempts.orderBy('startedAt').reverse().toArray();
}

export async function listAttemptsByQuestion(
  questionId: string,
  database: WritingLabDatabase = db,
): Promise<Attempt[]> {
  const attempts = await database.attempts
    .where('questionId')
    .equals(questionId)
    .sortBy('startedAt');
  return attempts.reverse();
}

export async function getAttempt(
  id: string,
  database: WritingLabDatabase = db,
): Promise<Attempt | undefined> {
  return database.attempts.get(id);
}

export async function createAttempt(
  input: NewAttempt,
  database: WritingLabDatabase = db,
): Promise<Attempt> {
  const attempt: Attempt = {
    id: input.id ?? newId(),
    questionId: input.questionId,
    questionSnapshot: input.questionSnapshot,
    typeSnapshot: input.typeSnapshot,
    mode: input.mode,
    status: 'draft',
    text: input.text ?? '',
    notes: input.notes ?? '',
    count: input.count ?? 0,
    startedAt: input.startedAt,
  };
  if (input.parentAttemptId !== undefined) {
    attempt.parentAttemptId = input.parentAttemptId;
  }
  if (input.deadlineAt !== undefined) {
    attempt.deadlineAt = input.deadlineAt;
  }
  await database.attempts.add(attempt);
  return attempt;
}

/**
 * Saves a draft (used by autosave and timer pause/resume). Submitted attempts
 * are immutable: their text and notes can never change again.
 */
export async function updateDraft(
  attemptId: string,
  patch: DraftPatch,
  database: WritingLabDatabase = db,
): Promise<Attempt> {
  // Read and write in one transaction so simultaneous patches (for example
  // autosave of the text and a timer pause) cannot overwrite each other.
  return database.transaction('rw', database.attempts, async () => {
    const existing = await database.attempts.get(attemptId);
    if (!existing) {
      throw new Error(`Attempt "${attemptId}" was not found.`);
    }
    if (existing.status === 'submitted') {
      throw new Error('Submitted attempts are locked and cannot be edited.');
    }

    const updated: Attempt = {
      ...existing,
      id: existing.id,
      status: 'draft',
    };
    if (patch.text !== undefined) updated.text = patch.text;
    if (patch.notes !== undefined) updated.notes = patch.notes;
    if (patch.count !== undefined) updated.count = patch.count;
    if (patch.startedAt !== undefined) updated.startedAt = patch.startedAt;

    if (patch.deadlineAt === null) {
      delete updated.deadlineAt;
    } else if (patch.deadlineAt !== undefined) {
      updated.deadlineAt = patch.deadlineAt;
    }

    if (patch.pausedAt === null) {
      delete updated.pausedAt;
    } else if (patch.pausedAt !== undefined) {
      updated.pausedAt = patch.pausedAt;
    }

    await database.attempts.put(updated);
    return updated;
  });
}

/**
 * Locks a draft as submitted. It never checks the minimum length: a short
 * text can always be submitted. Submitting twice is rejected so the original
 * submitted text and time stay intact.
 */
export async function submitAttempt(
  attemptId: string,
  submittedAt: Timestamp,
  database: WritingLabDatabase = db,
): Promise<Attempt> {
  return database.transaction('rw', database.attempts, async () => {
    const existing = await database.attempts.get(attemptId);
    if (!existing) {
      throw new Error(`Attempt "${attemptId}" was not found.`);
    }
    if (existing.status === 'submitted') {
      throw new Error('Attempt is already submitted.');
    }

    const submitted: Attempt = {
      ...existing,
      status: 'submitted',
      submittedAt,
    };
    delete submitted.pausedAt;

    await database.attempts.put(submitted);
    return submitted;
  });
}
