import type { Question, WritingType } from './models';

export const MAX_QUESTION_IMAGE_BYTES = 5 * 1024 * 1024;

export interface QuestionFormValues {
  title: string;
  prompt: string;
  typeId: string;
  tags: string;
}

export interface QuestionFormErrors {
  title?: string;
  prompt?: string;
  typeId?: string;
}

export interface QuestionDraft {
  title: string;
  prompt: string;
  typeId: string;
  tags: string[];
}

/** Splits comma-separated tags, trims them and drops empty or duplicate tags. */
export function parseTags(input: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];

  for (const raw of input.split(',')) {
    const tag = raw.trim().replace(/\s+/gu, ' ');
    if (tag === '') {
      continue;
    }
    const key = tag.toLocaleLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    tags.push(tag);
  }

  return tags;
}

export function formatTags(tags: readonly string[]): string {
  return tags.join(', ');
}

/** Lowercases and strips combining marks so search ignores accents. */
export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLocaleLowerCase()
    .trim();
}

export interface QuestionFilters {
  query?: string;
  /** Empty or null means every writing type. */
  typeId?: string | null;
}

/**
 * Filters questions by writing type and by search tokens. Every token must
 * appear in the title, prompt or one of the tags (accent-insensitive).
 */
export function filterQuestions(
  questions: readonly Question[],
  filters: QuestionFilters = {},
): Question[] {
  const tokens = normalizeSearchText(filters.query ?? '')
    .split(/\s+/u)
    .filter(Boolean);
  const typeId = filters.typeId ?? null;

  return questions.filter((question) => {
    if (typeId !== null && typeId !== '' && question.typeId !== typeId) {
      return false;
    }
    if (tokens.length === 0) {
      return true;
    }
    const haystack = normalizeSearchText(
      [question.title, question.prompt, ...question.tags].join(' '),
    );
    return tokens.every((token) => haystack.includes(token));
  });
}

export function validateQuestionForm(
  values: QuestionFormValues,
  writingTypes: readonly Pick<WritingType, 'id'>[],
): QuestionFormErrors {
  const errors: QuestionFormErrors = {};
  if (values.title.trim() === '') {
    errors.title = 'Enter a title.';
  }
  if (values.prompt.trim() === '') {
    errors.prompt = 'Enter the question prompt.';
  }
  if (!writingTypes.some((type) => type.id === values.typeId)) {
    errors.typeId = 'Choose a writing type.';
  }
  return errors;
}

export function hasFormErrors(errors: QuestionFormErrors): boolean {
  return Object.values(errors).some((message) => message !== undefined);
}

/** Turns validated form values into the data that gets saved. */
export function draftFromForm(values: QuestionFormValues): QuestionDraft {
  return {
    title: values.title.trim(),
    prompt: values.prompt.trim(),
    typeId: values.typeId,
    tags: parseTags(values.tags),
  };
}

export function validateQuestionImage(
  file: Pick<Blob, 'type' | 'size'>,
): string | null {
  if (!file.type.startsWith('image/')) {
    return 'Choose an image file.';
  }
  if (file.size === 0) {
    return 'That image file is empty.';
  }
  if (file.size > MAX_QUESTION_IMAGE_BYTES) {
    return 'Choose an image of 5 MB or smaller.';
  }
  return null;
}
