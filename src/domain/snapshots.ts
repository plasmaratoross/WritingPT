import type {
  Question,
  QuestionSnapshot,
  Rubric,
  TypeSnapshot,
  WritingType,
} from './models';

/** Copies a question so edits to the original cannot change an attempt. */
export function snapshotQuestion(question: Question): QuestionSnapshot {
  const snapshot: QuestionSnapshot = {
    title: question.title,
    prompt: question.prompt,
    tags: [...question.tags],
  };
  if (question.imageBlob !== undefined) {
    snapshot.imageBlob = question.imageBlob;
  }
  return snapshot;
}

export function snapshotType(type: WritingType): TypeSnapshot {
  return { ...type };
}

/** Deep copies a rubric so edits to the original cannot change an old score. */
export function snapshotRubric(rubric: Rubric): Rubric {
  return {
    ...rubric,
    criteria: rubric.criteria.map((criterion) => ({
      ...criterion,
      hints: [...criterion.hints],
    })),
    rounding: { ...rubric.rounding },
  };
}
