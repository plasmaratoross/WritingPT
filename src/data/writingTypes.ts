import type { WritingType } from '../domain/models';
import { db, type WritingLabDatabase } from './db';
import { newId } from './ids';

export type NewWritingType = Omit<WritingType, 'id'> & { id?: string };
export type WritingTypePatch = Partial<Omit<WritingType, 'id'>>;

export async function listWritingTypes(
  database: WritingLabDatabase = db,
): Promise<WritingType[]> {
  return database.writingTypes.orderBy('name').toArray();
}

export async function getWritingType(
  id: string,
  database: WritingLabDatabase = db,
): Promise<WritingType | undefined> {
  return database.writingTypes.get(id);
}

export async function addWritingType(
  input: NewWritingType,
  database: WritingLabDatabase = db,
): Promise<WritingType> {
  const type: WritingType = { ...input, id: input.id ?? newId() };
  await database.writingTypes.add(type);
  return type;
}

export async function updateWritingType(
  id: string,
  patch: WritingTypePatch,
  database: WritingLabDatabase = db,
): Promise<WritingType> {
  const existing = await database.writingTypes.get(id);
  if (!existing) {
    throw new Error(`Writing type "${id}" was not found.`);
  }
  const updated: WritingType = { ...existing, ...patch, id };
  await database.writingTypes.put(updated);
  return updated;
}

/** Refuses to delete a type while questions still refer to it. */
export async function deleteWritingType(
  id: string,
  database: WritingLabDatabase = db,
): Promise<void> {
  const questionsUsingType = await database.questions
    .where('typeId')
    .equals(id)
    .count();
  if (questionsUsingType > 0) {
    throw new Error(
      `Writing type "${id}" is still used by ${questionsUsingType} question(s).`,
    );
  }
  await database.writingTypes.delete(id);
}
