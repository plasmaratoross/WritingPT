import type { Rubric } from '../domain/models';
import { db, type WritingLabDatabase } from './db';
import { newId } from './ids';

export type NewRubric = Omit<Rubric, 'id'> & { id?: string };
export type RubricPatch = Partial<Omit<Rubric, 'id'>>;

export async function listRubrics(
  database: WritingLabDatabase = db,
): Promise<Rubric[]> {
  return database.rubrics.orderBy('name').toArray();
}

export async function getRubric(
  id: string,
  database: WritingLabDatabase = db,
): Promise<Rubric | undefined> {
  return database.rubrics.get(id);
}

export async function addRubric(
  input: NewRubric,
  database: WritingLabDatabase = db,
): Promise<Rubric> {
  const rubric: Rubric = { ...input, id: input.id ?? newId() };
  await database.rubrics.add(rubric);
  return rubric;
}

export async function updateRubric(
  id: string,
  patch: RubricPatch,
  database: WritingLabDatabase = db,
): Promise<Rubric> {
  const existing = await database.rubrics.get(id);
  if (!existing) {
    throw new Error(`Rubric "${id}" was not found.`);
  }
  const updated: Rubric = { ...existing, ...patch, id };
  await database.rubrics.put(updated);
  return updated;
}

/** Refuses to delete a rubric that a writing type still uses. */
export async function deleteRubric(
  id: string,
  database: WritingLabDatabase = db,
): Promise<void> {
  const typesUsingRubric = await database.writingTypes
    .where('rubricId')
    .equals(id)
    .count();
  if (typesUsingRubric > 0) {
    throw new Error(
      `Rubric "${id}" is still used by ${typesUsingRubric} writing type(s).`,
    );
  }
  await database.rubrics.delete(id);
}
