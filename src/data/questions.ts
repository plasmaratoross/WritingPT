import type { Question, Timestamp } from '../domain/models';
import { db, type WritingLabDatabase } from './db';
import { newId } from './ids';

export interface NewQuestion {
  id?: string;
  typeId: string;
  title: string;
  prompt: string;
  imageBlob?: Blob;
  tags?: string[];
}

export interface QuestionPatch {
  typeId?: string;
  title?: string;
  prompt?: string;
  /** `null` removes the stored image; `undefined` keeps it. */
  imageBlob?: Blob | null;
  tags?: string[];
}

export async function listQuestions(
  database: WritingLabDatabase = db,
): Promise<Question[]> {
  return database.questions.orderBy('updatedAt').reverse().toArray();
}

export async function getQuestion(
  id: string,
  database: WritingLabDatabase = db,
): Promise<Question | undefined> {
  return database.questions.get(id);
}

export async function addQuestion(
  input: NewQuestion,
  now: Timestamp = Date.now(),
  database: WritingLabDatabase = db,
): Promise<Question> {
  const question: Question = {
    id: input.id ?? newId(),
    typeId: input.typeId,
    title: input.title,
    prompt: input.prompt,
    tags: input.tags ?? [],
    createdAt: now,
    updatedAt: now,
  };
  if (input.imageBlob !== undefined) {
    question.imageBlob = input.imageBlob;
  }
  await database.questions.add(question);
  return question;
}

export async function updateQuestion(
  id: string,
  patch: QuestionPatch,
  now: Timestamp = Date.now(),
  database: WritingLabDatabase = db,
): Promise<Question> {
  const existing = await database.questions.get(id);
  if (!existing) {
    throw new Error(`Question "${id}" was not found.`);
  }

  const updated: Question = {
    ...existing,
    id,
    typeId: patch.typeId ?? existing.typeId,
    title: patch.title ?? existing.title,
    prompt: patch.prompt ?? existing.prompt,
    tags: patch.tags ?? existing.tags,
    updatedAt: now,
  };

  if (patch.imageBlob === null) {
    delete updated.imageBlob;
  } else if (patch.imageBlob !== undefined) {
    updated.imageBlob = patch.imageBlob;
  }

  await database.questions.put(updated);
  return updated;
}

export async function deleteQuestion(
  id: string,
  database: WritingLabDatabase = db,
): Promise<void> {
  await database.questions.delete(id);
}
